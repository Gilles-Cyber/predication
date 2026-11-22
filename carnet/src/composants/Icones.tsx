/** Le jeu d'icônes, défini une fois puis référencé par <Ico nom="..." />. */

export const NOMS_ICONES = [
  'accueil', 'journal', 'personnes', 'rapport', 'reglages', 'plus', 'play',
  'stop', 'crayon', 'poubelle', 'copie', 'imprimer', 'fleche-g', 'fleche-d',
  'check', 'cloche', 'retour', 'livre', 'soleil', 'nuage', 'sortie',
  'flamme', 'partager', 'pdf', 'compagnon', 'pause', 'installer', 'oeil', 'oeil-barre',
  'telephone', 'message',
] as const

export type NomIcone = (typeof NOMS_ICONES)[number]

export function Ico({ nom, plein = false }: { nom: NomIcone; plein?: boolean }) {
  return (
    <svg className={plein ? 'ico plein' : 'ico'} aria-hidden="true">
      <use href={`#i-${nom}`} />
    </svg>
  )
}

export function SpriteIcones() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" style={{ display: 'none' }} aria-hidden="true">
      <symbol id="i-accueil" viewBox="0 0 24 24">
        <path d="M3.5 10.8 12 4l8.5 6.8V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-6h-5.6v6H5A1.5 1.5 0 0 1 3.5 19z" />
      </symbol>
      <symbol id="i-journal" viewBox="0 0 24 24">
        <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
        <path d="M8 3v4M16 3v4M3.5 10h17" />
      </symbol>
      <symbol id="i-personnes" viewBox="0 0 24 24">
        <path d="M15.5 20.5v-1.7a3.8 3.8 0 0 0-3.8-3.8H6.3a3.8 3.8 0 0 0-3.8 3.8v1.7" />
        <circle cx="9" cy="7.5" r="3.6" />
        <path d="M21.5 20.5v-1.7a3.8 3.8 0 0 0-2.9-3.7M16 4a3.8 3.8 0 0 1 0 7.3" />
      </symbol>
      <symbol id="i-rapport" viewBox="0 0 24 24">
        <path d="M6 2.5h7.5L18.5 7.5V21a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" />
        <path d="M13.5 2.5v5h5M8.5 13h7M8.5 17h5" />
      </symbol>
      <symbol id="i-reglages" viewBox="0 0 24 24">
        <path d="M4 7h16M4 12h16M4 17h16" />
        <circle cx="9" cy="7" r="2" />
        <circle cx="15.5" cy="12" r="2" />
        <circle cx="7.5" cy="17" r="2" />
      </symbol>
      <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
      <symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4.5 19 12 7 19.5z" /></symbol>
      <symbol id="i-stop" viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" /></symbol>
      <symbol id="i-crayon" viewBox="0 0 24 24">
        <path d="M4 20.5h4L20.5 8 16.5 4 4 16.5z" /><path d="M14.5 6 18.5 10" />
      </symbol>
      <symbol id="i-poubelle" viewBox="0 0 24 24">
        <path d="M4 6.5h16M9.5 6.5V3.5h5v3M6.5 6.5l1 14h9l1-14" />
      </symbol>
      <symbol id="i-copie" viewBox="0 0 24 24">
        <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
        <path d="M15.5 5.5H5.5a2 2 0 0 0-2 2v10" />
      </symbol>
      <symbol id="i-imprimer" viewBox="0 0 24 24">
        <path d="M7 8.5V3.5h10v5" />
        <path d="M5 8.5h14a1.5 1.5 0 0 1 1.5 1.5v6H17v4.5H7V16H3.5v-6A1.5 1.5 0 0 1 5 8.5z" />
      </symbol>
      <symbol id="i-fleche-g" viewBox="0 0 24 24"><path d="M15 5.5 8.5 12l6.5 6.5" /></symbol>
      <symbol id="i-fleche-d" viewBox="0 0 24 24"><path d="M9 5.5 15.5 12 9 18.5" /></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></symbol>
      <symbol id="i-cloche" viewBox="0 0 24 24">
        <path d="M18 8.5a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16s-2-1.5-2-6.5z" />
        <path d="M13.7 19a2 2 0 0 1-3.4 0" />
      </symbol>
      <symbol id="i-retour" viewBox="0 0 24 24"><path d="M20 12H4.5M10.5 6 4.5 12l6 6" /></symbol>
      <symbol id="i-livre" viewBox="0 0 24 24">
        <path d="M12 7.5C10.5 5.8 8.3 5 5.5 5H3v13h2.5c2.8 0 5 .8 6.5 2.5 1.5-1.7 3.7-2.5 6.5-2.5H21V5h-2.5C15.7 5 13.5 5.8 12 7.5z" />
        <path d="M12 7.5v13" />
      </symbol>
      <symbol id="i-soleil" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </symbol>
      <symbol id="i-nuage" viewBox="0 0 24 24">
        <path d="M17.5 19H7a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a4.25 4.25 0 0 1-.5 8.5z" />
      </symbol>
      <symbol id="i-sortie" viewBox="0 0 24 24">
        <path d="M15 4.5h3.5a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H15" />
        <path d="M10 8.5 13.5 12 10 15.5M13.5 12H4" />
      </symbol>
      <symbol id="i-flamme" viewBox="0 0 24 24">
        <path d="M12 21c-3.5 0-6-2.4-6-5.8 0-3 1.8-5 3-7.2.3 1.6 1 2.6 2 3.2-.4-2.5.2-5.2 3-8.2.8 3 3 4.8 3 8.4 0 .9-.1 1.7-.4 2.4.7-.4 1.2-1 1.6-1.8.5 1 .8 2.1.8 3.2 0 3.4-2.5 5.8-7 5.8z" />
      </symbol>
      <symbol id="i-partager" viewBox="0 0 24 24">
        <path d="M12 3v12M8 7l4-4 4 4" />
        <path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" />
      </symbol>
      <symbol id="i-pdf" viewBox="0 0 24 24">
        <path d="M6 2.5h7.5L18.5 7.5V21a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5z" />
        <path d="M13.5 2.5v5h5" />
        <path d="M12 10.5v6M9 14l3 3 3-3" />
      </symbol>
      <symbol id="i-installer" viewBox="0 0 24 24">
        <rect x="6.5" y="2.5" width="11" height="19" rx="2.2" />
        <path d="M12 7.5v6M9.3 11l2.7 2.7 2.7-2.7M10 18h4" />
      </symbol>
      <symbol id="i-oeil" viewBox="0 0 24 24">
        <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </symbol>
      <symbol id="i-oeil-barre" viewBox="0 0 24 24">
        <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        <path d="M4 4l16 16" />
      </symbol>
      <symbol id="i-pause" viewBox="0 0 24 24">
        <rect x="6.5" y="5" width="4" height="14" rx="1" />
        <rect x="13.5" y="5" width="4" height="14" rx="1" />
      </symbol>
      <symbol id="i-compagnon" viewBox="0 0 24 24">
        <circle cx="9.5" cy="12" r="6" />
        <circle cx="14.5" cy="12" r="6" />
      </symbol>
      <symbol id="i-telephone" viewBox="0 0 24 24">
        <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
      </symbol>
      <symbol id="i-message" viewBox="0 0 24 24">
        <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
      </symbol>
    </svg>
  )
}
