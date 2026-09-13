-- =====================================================================
--  Carnet de prédication — schéma Supabase
--  À coller tel quel dans : Supabase → SQL Editor → New query → Run.
--  Le script est ré-exécutable sans dommage (idempotent).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------------
do $$ begin
  create type public.type_service as enum ('proclamateur', 'auxiliaire', 'permanent', 'special');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.statut_personne as enum ('rencontre', 'visite', 'cours', 'pause');
exception when duplicate_object then null; end $$;


-- ---------------------------------------------------------------------
-- 2. Fonctions utilitaires
-- ---------------------------------------------------------------------

-- Horodate chaque modification.
create or replace function public.touch_maj_le()
returns trigger
language plpgsql
as $$
begin
  new.maj_le = now();
  return new;
end;
$$;

-- Crée la fiche de profil dès l'inscription, pour que l'application
-- trouve toujours une ligne à lire.
create or replace function public.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profils (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;


-- ---------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------

-- 3.1 Profil : une ligne par personne, la clé EST l'identifiant du compte.
create table if not exists public.profils (
  id              uuid primary key references auth.users (id) on delete cascade,
  nom             text not null default '',
  service         public.type_service not null default 'proclamateur',
  objectif_heures integer check (objectif_heures is null or objectif_heures >= 0),
  theme           text not null default 'auto' check (theme in ('auto', 'clair', 'sombre')),
  -- Chronomètre en cours : rempli au départ, vidé au retour.
  -- Stocké côté serveur pour qu'une sortie commencée sur le téléphone
  -- reste visible sur l'ordinateur.
  chrono_debut    timestamptz,
  cree_le         timestamptz not null default now(),
  maj_le          timestamptz not null default now()
);
comment on column public.profils.objectif_heures is
  'Objectif mensuel personnel. NULL = objectif habituel du type de service.';

-- 3.2 Sorties de prédication : une ligne par sortie.
create table if not exists public.sorties (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date          date not null,
  heure_debut   time not null,
  heure_fin     time not null,
  pause_minutes integer not null default 0 check (pause_minutes >= 0 and pause_minutes <= 600),
  formes        text[] not null default '{}',
  note          text not null default '',
  cree_le       timestamptz not null default now(),
  maj_le        timestamptz not null default now(),
  constraint formes_connues check (
    formes <@ array['porte', 'public', 'informel', 'nouvelle',
                    'cours', 'lettres', 'telephone', 'campagne']::text[]
  )
);
comment on table public.sorties is
  'Le temps se déduit de heure_debut/heure_fin moins pause_minutes ; il n''est pas stocké.';

-- 3.3 Personnes rencontrées.
create table if not exists public.personnes (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nom       text not null check (length(trim(nom)) > 0),
  adresse   text not null default '',
  telephone text not null default '',
  statut    public.statut_personne not null default 'rencontre',
  notes     text not null default '',
  cree_le   timestamptz not null default now(),
  maj_le    timestamptz not null default now()
);

-- 3.4 Visites : l'historique de ce qui a été dit, personne par personne.
create table if not exists public.visites (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  personne_id      uuid not null references public.personnes (id) on delete cascade,
  date             date not null,
  minutes          integer not null default 0 check (minutes >= 0),
  sujet            text not null default '',
  publication      text not null default '',
  question         text not null default '',
  prochaine_visite date,
  prochaine_heure  time,
  notes            text not null default '',
  cree_le          timestamptz not null default now(),
  maj_le           timestamptz not null default now()
);

-- 3.5 Rapports mensuels remis à la congrégation.
create table if not exists public.rapports (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mois      text not null check (mois ~ '^[0-9]{4}-[0-9]{2}$'),
  heures    integer check (heures is null or heures >= 0),
  cours     integer check (cours is null or cours >= 0),
  remarques text not null default '',
  envoye    boolean not null default false,
  envoye_le date,
  cree_le   timestamptz not null default now(),
  maj_le    timestamptz not null default now(),
  unique (user_id, mois)
);
comment on table public.rapports is
  'Ne contient que les corrections manuelles ; sans ligne, les chiffres du mois sont calculés depuis les sorties.';


-- ---------------------------------------------------------------------
-- 4. Index
-- ---------------------------------------------------------------------
create index if not exists sorties_user_date_idx   on public.sorties (user_id, date desc);
create index if not exists personnes_user_idx      on public.personnes (user_id);
create index if not exists visites_user_date_idx   on public.visites (user_id, date desc);
create index if not exists visites_personne_idx    on public.visites (personne_id);
create index if not exists visites_prochaine_idx   on public.visites (user_id, prochaine_visite)
  where prochaine_visite is not null;
create index if not exists rapports_user_mois_idx  on public.rapports (user_id, mois);


-- ---------------------------------------------------------------------
-- 5. Déclencheurs
-- ---------------------------------------------------------------------
drop trigger if exists profils_maj   on public.profils;
drop trigger if exists sorties_maj   on public.sorties;
drop trigger if exists personnes_maj on public.personnes;
drop trigger if exists visites_maj   on public.visites;
drop trigger if exists rapports_maj  on public.rapports;

create trigger profils_maj   before update on public.profils   for each row execute function public.touch_maj_le();
create trigger sorties_maj   before update on public.sorties   for each row execute function public.touch_maj_le();
create trigger personnes_maj before update on public.personnes for each row execute function public.touch_maj_le();
create trigger visites_maj   before update on public.visites   for each row execute function public.touch_maj_le();
create trigger rapports_maj  before update on public.rapports  for each row execute function public.touch_maj_le();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.creer_profil();


-- ---------------------------------------------------------------------
-- 6. Sécurité au niveau des lignes
--    Chacun ne voit et ne modifie QUE ses propres données.
--    Personne d'autre — pas même le propriétaire du projet depuis
--    l'application — ne peut lire le carnet de quelqu'un d'autre.
-- ---------------------------------------------------------------------
alter table public.profils   enable row level security;
alter table public.sorties   enable row level security;
alter table public.personnes enable row level security;
alter table public.visites   enable row level security;
alter table public.rapports  enable row level security;

-- Profil : la clé primaire est l'identifiant du compte.
drop policy if exists "profil lisible par son propriétaire"   on public.profils;
drop policy if exists "profil modifiable par son propriétaire" on public.profils;
drop policy if exists "profil créable par son propriétaire"    on public.profils;

create policy "profil lisible par son propriétaire"
  on public.profils for select using ((select auth.uid()) = id);
create policy "profil créable par son propriétaire"
  on public.profils for insert with check ((select auth.uid()) = id);
create policy "profil modifiable par son propriétaire"
  on public.profils for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Les quatre autres tables suivent toutes la même règle sur user_id.
do $$
declare t text;
begin
  foreach t in array array['sorties', 'personnes', 'visites', 'rapports'] loop
    execute format('drop policy if exists "lecture de ses propres lignes" on public.%I', t);
    execute format('drop policy if exists "ajout de ses propres lignes" on public.%I', t);
    execute format('drop policy if exists "modification de ses propres lignes" on public.%I', t);
    execute format('drop policy if exists "suppression de ses propres lignes" on public.%I', t);

    execute format(
      'create policy "lecture de ses propres lignes" on public.%I
         for select using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "ajout de ses propres lignes" on public.%I
         for insert with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "modification de ses propres lignes" on public.%I
         for update using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "suppression de ses propres lignes" on public.%I
         for delete using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Une visite ne peut pointer que vers une personne du même carnet.
-- (La politique RLS empêche déjà de LIRE la personne d'un autre, ce
--  contrôle empêche en plus d'y RATTACHER une visite.)
create or replace function public.visite_personne_coherente()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.personnes p
    where p.id = new.personne_id and p.user_id = new.user_id
  ) then
    raise exception 'La personne visée n''appartient pas à ce carnet.';
  end if;
  return new;
end;
$$;

drop trigger if exists visites_personne_coherente on public.visites;
create trigger visites_personne_coherente
  before insert or update on public.visites
  for each row execute function public.visite_personne_coherente();
