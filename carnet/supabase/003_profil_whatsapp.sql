-- =====================================================================
--  Carnet de prédication — nom et WhatsApp à l'inscription
--  À exécuter après schema.sql (et après 002 si déjà fait, sans ordre
--  imposé entre les deux). SQL Editor → New query → Run.
--  Idempotent : peut être relancé sans dommage.
-- =====================================================================

alter table public.profils add column if not exists whatsapp text not null default '';
comment on column public.profils.whatsapp is
  'Numéro WhatsApp, au format libre (ex. +33 6 12 34 56 78). Facultatif.';

-- Le formulaire d'inscription passe le nom et le WhatsApp dans les
-- métadonnées du compte (auth.signUp({ options: { data: {...} } })) :
-- on les récupère ici pour préremplir le profil dès sa création — donc
-- même si la confirmation par e-mail est encore active et qu'aucune
-- session n'existe tout de suite pour écrire dans la table via l'appli.
create or replace function public.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profils (id, nom, whatsapp)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nom', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Le WhatsApp rejoint la liste des comptes vue par un admin (voir
-- « 1. Rôle admin » dans 002_admin_et_rappels.sql) : utile pour qu'un
-- surveillant de territoire puisse joindre quelqu'un — toujours rien
-- du contenu de son carnet. Sans effet tant que 002 n'a pas créé
-- compte_est_admin() ; sans risque si 002 n'est pas encore passé, cette
-- fonction n'est simplement pas encore appelable.
--
-- Postgres refuse de changer les colonnes de retour d'une fonction avec
-- un simple « create or replace » (ERROR 42P13) : il faut d'abord la
-- supprimer. « if exists » rend ça sans danger même si 002 n'a jamais
-- créé cette fonction.
drop function if exists public.lister_comptes();

create function public.lister_comptes()
returns table (id uuid, email text, nom text, whatsapp text, cree_le timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.compte_est_admin() then
    raise exception 'Réservé aux comptes administrateurs.' using errcode = '42501';
  end if;

  return query
    select u.id, u.email::text, coalesce(p.nom, ''), coalesce(p.whatsapp, ''), u.created_at
    from auth.users u
    left join public.profils p on p.id = u.id
    order by u.created_at desc;
end;
$$;
