-- =====================================================================
--  Carnet de prédication — rôle admin et rappels de visite
--  À exécuter APRÈS schema.sql. SQL Editor → New query → Run.
--  Idempotent : peut être relancé sans dommage.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Rôle admin
--    Une étiquette sur le profil, sans aucun accès élargi aux données
--    d'un autre compte : un admin voit la liste des comptes inscrits
--    (adresse e-mail, date d'inscription), jamais leur carnet.
-- ---------------------------------------------------------------------
alter table public.profils add column if not exists is_admin boolean not null default false;

-- Renvoie vrai si le compte connecté est marqué admin. « stable » et non
-- « security definer » : elle ne fait que lire le profil de l'appelant,
-- protégé par la même politique RLS que le reste de la table.
create or replace function public.compte_est_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select p.is_admin from public.profils p where p.id = auth.uid()),
    false
  );
$$;

-- Liste des comptes inscrits, réservée aux admins. « security definer »
-- car elle doit lire auth.users, normalement inaccessible aux clients ;
-- la vérification is_admin à l'intérieur est ce qui rend ça sûr.
create or replace function public.lister_comptes()
returns table (id uuid, email text, nom text, cree_le timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.compte_est_admin() then
    raise exception 'Réservé aux comptes administrateurs.' using errcode = '42501';
  end if;

  return query
    select u.id, u.email::text, coalesce(p.nom, ''), u.created_at
    from auth.users u
    left join public.profils p on p.id = u.id
    order by u.created_at desc;
end;
$$;

comment on function public.lister_comptes() is
  'Adresses e-mail et dates d''inscription uniquement : jamais le contenu du carnet de quelqu''un d''autre.';

-- Pour vous nommer vous-même administrateur, une fois connecté au moins
-- une fois dans l'application (le profil est créé automatiquement à
-- l'inscription) :
--
--   update public.profils set is_admin = true
--   where id = (select id from auth.users where email = 'votre@adresse.com');


-- ---------------------------------------------------------------------
-- 2. Abonnements aux notifications (Web Push)
--    Un même compte peut être abonné depuis plusieurs appareils.
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint  text not null unique,
  p256dh    text not null,
  auth_cle  text not null,
  cree_le   timestamptz not null default now()
);
comment on table public.push_subscriptions is
  'Un abonnement Web Push par appareil. « endpoint » identifie l''appareil de façon unique.';

alter table public.push_subscriptions enable row level security;

drop policy if exists "lecture de ses propres abonnements"      on public.push_subscriptions;
drop policy if exists "ajout de ses propres abonnements"        on public.push_subscriptions;
drop policy if exists "mise a jour de ses propres abonnements"  on public.push_subscriptions;
drop policy if exists "suppression de ses propres abonnements"  on public.push_subscriptions;

create policy "lecture de ses propres abonnements"
  on public.push_subscriptions for select using ((select auth.uid()) = user_id);
create policy "ajout de ses propres abonnements"
  on public.push_subscriptions for insert with check ((select auth.uid()) = user_id);
-- Nécessaire même si l'application ne modifie jamais un abonnement existant :
-- un ré-abonnement avec le même « endpoint » (le navigateur les réutilise)
-- passe par upsert(..., { onConflict: 'endpoint' }), qui emprunte le chemin
-- UPDATE dès qu'une ligne du même endpoint existe déjà — sans cette
-- politique, la base refuserait ce cas très ordinaire.
create policy "mise a jour de ses propres abonnements"
  on public.push_subscriptions for update
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "suppression de ses propres abonnements"
  on public.push_subscriptions for delete using ((select auth.uid()) = user_id);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);


-- ---------------------------------------------------------------------
-- 3. Suivi de l'envoi du rappel, sur chaque visite
-- ---------------------------------------------------------------------
alter table public.visites add column if not exists rappel_envoye_le timestamptz;

-- Si la date ou l'heure de la prochaine visite change, un nouveau
-- rappel redevient dû : on efface la marque d'envoi précédente.
create or replace function public.rearmer_rappel_visite()
returns trigger
language plpgsql
as $$
begin
  if new.prochaine_visite is distinct from old.prochaine_visite
     or new.prochaine_heure is distinct from old.prochaine_heure then
    new.rappel_envoye_le = null;
  end if;
  return new;
end;
$$;

drop trigger if exists visites_rearmer_rappel on public.visites;
create trigger visites_rearmer_rappel
  before update on public.visites
  for each row execute function public.rearmer_rappel_visite();

create index if not exists visites_rappels_dus_idx
  on public.visites (prochaine_visite, prochaine_heure)
  where prochaine_visite is not null and rappel_envoye_le is null;


-- Les visites dont le rappel doit partir maintenant, tous comptes
-- confondus : réservée à la fonction Supabase (clé de service), jamais
-- aux comptes normaux — elle traverserait sinon la cloison entre carnets.
create or replace function public.rappels_dus(p_fuseau text default 'UTC', p_minutes_avant int default 60)
returns table (
  visite_id      uuid,
  user_id        uuid,
  personne_nom   text,
  date_visite    date,
  heure_visite   time,
  a_une_heure    boolean,
  instant_prevu  timestamptz,
  deja_passe     boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    v.id,
    v.user_id,
    p.nom,
    v.prochaine_visite,
    v.prochaine_heure,
    (v.prochaine_heure is not null),
    instant,
    instant < (now() - interval '30 minutes')
  from public.visites v
  join public.personnes p on p.id = v.personne_id
  cross join lateral (
    select
      ((v.prochaine_visite::text || ' ' || coalesce(v.prochaine_heure::text, '08:00:00'))::timestamp
        at time zone p_fuseau) as instant
  ) calc
  where v.prochaine_visite is not null
    and v.rappel_envoye_le is null
    and instant <= now() + make_interval(mins => case when v.prochaine_heure is not null then p_minutes_avant else 0 end);
$$;

comment on function public.rappels_dus(text, int) is
  'Traverse volontairement la cloison entre carnets : réservée au rôle service_role (la fonction planifiée), jamais accessible depuis l''application.';

revoke all on function public.rappels_dus(text, int) from public, anon, authenticated;
grant execute on function public.rappels_dus(text, int) to service_role;


-- ---------------------------------------------------------------------
-- 4. Tâche planifiée : appelle la fonction Supabase toutes les 5 minutes.
--
--    À exécuter séparément, une fois la fonction « envoyer-rappels »
--    déployée (voir supabase/functions/envoyer-rappels) — ce bloc a
--    besoin de connaître l'URL de VOTRE projet et le secret que vous
--    avez choisi dans vapid-cles.local.txt. Remplacez les deux valeurs
--    marquées <...> puis exécutez ce bloc séparément dans SQL Editor.
-- ---------------------------------------------------------------------
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
--
-- select cron.schedule(
--   'rappels-de-visite',
--   '*/5 * * * *',
--   $$
--   select net.http_post(
--     url     := 'https://<VOTRE-PROJET>.supabase.co/functions/v1/envoyer-rappels',
--     headers := jsonb_build_object(
--                  'Content-Type', 'application/json',
--                  'x-rappels-secret', '<VOTRE-RAPPELS_SECRET>'
--                ),
--     body    := '{}'::jsonb
--   );
--   $$
-- );
--
-- Pour vérifier que la tâche existe :   select * from cron.job;
-- Pour l'arrêter :                      select cron.unschedule('rappels-de-visite');
