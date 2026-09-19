-- ---------------------------------------------------------------------
-- 005 — Pause du chronomètre
--
-- Deux colonnes sur le profil, à côté de chrono_debut :
--   · chrono_pause_depuis    : le moment où la pause en cours a commencé
--                              (vide quand le chrono tourne) ;
--   · chrono_pause_secondes  : le total des pauses déjà terminées.
-- Au moment de terminer la sortie, ce total devient « pause_minutes ».
--
-- Ré-exécutable sans dommage. À lancer AVANT de mettre en ligne la version
-- de l'application qui propose la pause.
-- ---------------------------------------------------------------------

alter table public.profils
  add column if not exists chrono_pause_depuis timestamptz,
  add column if not exists chrono_pause_secondes integer not null default 0
    check (chrono_pause_secondes >= 0);

comment on column public.profils.chrono_pause_depuis is
  'Début de la pause en cours du chronomètre. NULL = le chrono tourne (ou n''est pas lancé).';
comment on column public.profils.chrono_pause_secondes is
  'Total des pauses terminées de la sortie en cours ; remis à 0 quand elle se termine.';
