-- =====================================================================
--  Carnet de prédication — trouver un compagnon de sortie
--  À exécuter après schema.sql. SQL Editor → New query → Run.
--  Idempotent : peut être relancé sans dommage.
--
--  Différent de tout le reste du carnet : cette table est délibérément
--  PARTAGÉE. Ce que quelqu'un y met (son nom, son WhatsApp, « je suis
--  libre ») est vu par tous les comptes connectés — c'est le principe
--  même de la fonctionnalité, pas une fuite. Le contenu du carnet de
--  chacun (heures, personnes, visites) reste lui strictement privé,
--  inchangé par ce script.
-- =====================================================================

create table if not exists public.disponibilites (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nom       text not null default '',
  whatsapp  text not null default '',
  libre     boolean not null default false,
  creneau   text not null default '',
  maj_le    timestamptz not null default now()
);
comment on table public.disponibilites is
  'Tableau partagé et volontaire : qui se dit libre pour prêcher, et comment le joindre (WhatsApp). Le nom et le WhatsApp sont copiés depuis le profil au moment où la personne se marque disponible — pas de lecture croisée de la table profils.';

alter table public.disponibilites enable row level security;

drop policy if exists "lecture par tout compte connecte"      on public.disponibilites;
drop policy if exists "ajout de sa propre ligne"               on public.disponibilites;
drop policy if exists "mise a jour de sa propre ligne"          on public.disponibilites;
drop policy if exists "suppression de sa propre ligne"          on public.disponibilites;

-- Lecture ouverte à tout compte connecté (jamais à un visiteur anonyme) :
-- c'est le tableau partagé lui-même, pas une fuite entre carnets privés.
create policy "lecture par tout compte connecte"
  on public.disponibilites for select using ((select auth.uid()) is not null);
create policy "ajout de sa propre ligne"
  on public.disponibilites for insert with check ((select auth.uid()) = user_id);
-- Nécessaire pour upsert(..., { onConflict: 'user_id' }) dès la deuxième
-- fois que quelqu'un se marque disponible (même piège que pour
-- push_subscriptions dans 002 : sans cette politique, la mise à jour
-- échouerait silencieusement côté base).
create policy "mise a jour de sa propre ligne"
  on public.disponibilites for update
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "suppression de sa propre ligne"
  on public.disponibilites for delete using ((select auth.uid()) = user_id);

-- Pour que le tableau se mette à jour en direct chez tout le monde,
-- sans que personne n'ait besoin de rafraîchir la page.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'disponibilites'
  ) then
    alter publication supabase_realtime add table public.disponibilites;
  end if;
end $$;
