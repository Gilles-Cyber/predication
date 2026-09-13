/* =========================================================================
   Carnet de prédication
   Application entièrement locale : rien n'est envoyé sur Internet,
   tout est enregistré dans le navigateur de l'appareil (localStorage).
   ========================================================================= */
(function () {
  'use strict';

  /* =====================================================================
     1. Petits utilitaires
     ===================================================================== */
  var $ = function (sel, racine) { return (racine || document).querySelector(sel); };
  var $$ = function (sel, racine) {
    return Array.prototype.slice.call((racine || document).querySelectorAll(sel));
  };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var uid = function () {
    return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  };

  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin',
              'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var JOURS_COURTS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function aujourdhui() { return iso(new Date()); }
  function heureMaintenant() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  function e(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Minutes entre deux heures « HH:MM ». Gère le passage de minuit. */
  function minutesEntre(debut, fin) {
    if (!debut || !fin) return 0;
    var a = debut.split(':').map(Number), b = fin.split(':').map(Number);
    var d = (b[0] * 60 + b[1]) - (a[0] * 60 + a[1]);
    if (d < 0) d += 24 * 60;
    return d;
  }

  /* « 2 h 45 », « 45 min », « 3 h » */
  function duree(min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 0) return m + ' min';
    return m === 0 ? h + ' h' : h + ' h ' + pad(m);
  }
  function dureeCourte(min) {
    min = Math.max(0, Math.round(min));
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 0) return m + 'min';
    return m === 0 ? h + 'h' : h + 'h' + pad(m);
  }

  function dateLongue(s) {
    var d = new Date(s + 'T12:00:00');
    return JOURS_LONGS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function maj(t) { return String(t).charAt(0).toUpperCase() + String(t).slice(1); }
  function dateMoyenne(s) {
    var d = new Date(s + 'T12:00:00');
    return JOURS_LONGS[d.getDay()].slice(0, 3) + '. ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  }

  var moisCle = function (s) { return String(s).slice(0, 7); };
  function moisNom(cle) {
    var p = cle.split('-');
    return MOIS[Number(p[1]) - 1] + ' ' + p[0];
  }
  function moisDecale(cle, n) {
    var p = cle.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1 + n, 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }
  /* Année de service : du 1er septembre au 31 août. */
  function anneeService(cle) {
    var p = cle.split('-').map(Number);
    return p[1] >= 9 ? p[0] + 1 : p[0];
  }
  function moisDeLAnneeService(annee) {
    var l = [], m;
    for (m = 9; m <= 12; m++) l.push((annee - 1) + '-' + pad(m));
    for (m = 1; m <= 8; m++) l.push(annee + '-' + pad(m));
    return l;
  }

  var FORMES = [
    { id: 'porte',     nom: 'Porte-à-porte' },
    { id: 'public',    nom: 'Témoignage public' },
    { id: 'informel',  nom: 'Témoignage informel' },
    { id: 'nouvelle',  nom: 'Nouvelles visites' },
    { id: 'cours',     nom: 'Cours biblique' },
    { id: 'lettres',   nom: 'Lettres' },
    { id: 'telephone', nom: 'Téléphone' },
    { id: 'campagne',  nom: 'Campagne spéciale' }
  ];
  var nomForme = function (id) {
    var f = FORMES.filter(function (x) { return x.id === id; })[0];
    return f ? f.nom : id;
  };

  var STATUTS = {
    rencontre: { nom: 'Première rencontre', classe: 'etiq-or' },
    visite:    { nom: 'Nouvelle visite',    classe: 'etiq-accent' },
    cours:     { nom: 'Cours biblique',     classe: 'etiq-accent' },
    pause:     { nom: 'En pause',           classe: '' }
  };

  var TYPES = {
    proclamateur: { nom: 'Proclamateur',          objectif: 0 },
    auxiliaire:   { nom: 'Pionnier auxiliaire',   objectif: 30 },
    permanent:    { nom: 'Pionnier permanent',    objectif: 50 },
    special:      { nom: 'Pionnier spécial',      objectif: 100 }
  };

  /* =====================================================================
     2. Les données
     ===================================================================== */
  var CLE = 'carnet-predication-v1';
  var PAR_DEFAUT = {
    version: 1,
    profil: { nom: '', type: 'proclamateur', objectif: null, theme: 'auto' },
    sessions: [],   /* { id, date, debut, fin, pause, formes[], note } */
    contacts: [],   /* { id, nom, adresse, tel, statut, notes, creeLe } */
    visites: [],    /* { id, contactId, date, minutes, sujet, publication, question, prochaine, prochaineHeure, notes } */
    rapports: {},   /* "2026-09": { cours, heures, remarques, envoye, envoyeLe } */
    chrono: null    /* { debut: "2026-09-13T09:12" } */
  };

  var S = charger();

  function charger() {
    var vierge = JSON.parse(JSON.stringify(PAR_DEFAUT));
    try {
      var brut = localStorage.getItem(CLE);
      if (!brut) return vierge;
      var d = JSON.parse(brut);
      Object.keys(vierge).forEach(function (k) {
        if (d[k] === undefined) d[k] = vierge[k];
      });
      d.profil = Object.assign({}, vierge.profil, d.profil || {});
      return d;
    } catch (err) {
      console.warn('Lecture impossible, on repart à vide.', err);
      return vierge;
    }
  }

  function sauver() {
    try {
      localStorage.setItem(CLE, JSON.stringify(S));
    } catch (err) {
      toast("Enregistrement impossible (mémoire pleine ?)");
      console.error(err);
    }
  }

  /* ------- Calculs sur les données ------- */
  function minutesSession(s) {
    return Math.max(0, minutesEntre(s.debut, s.fin) - (Number(s.pause) || 0));
  }
  function sessionsDuMois(cle) {
    return S.sessions.filter(function (s) { return moisCle(s.date) === cle; })
                     .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.debut < b.debut ? -1 : 1); });
  }
  function totalMinutes(liste) {
    return liste.reduce(function (t, s) { return t + minutesSession(s); }, 0);
  }
  function joursDistincts(liste) {
    var v = {};
    liste.forEach(function (s) { v[s.date] = 1; });
    return Object.keys(v).length;
  }
  function visitesDuMois(cle) {
    return S.visites.filter(function (v) { return moisCle(v.date) === cle; });
  }
  /* Cours bibliques dirigés dans le mois : personnes marquées « cours »
     avec au moins une visite enregistrée ce mois-là. */
  function coursDuMois(cle) {
    var ids = {};
    visitesDuMois(cle).forEach(function (v) { ids[v.contactId] = 1; });
    return S.contacts.filter(function (c) { return c.statut === 'cours' && ids[c.id]; }).length;
  }
  function contactParId(id) {
    return S.contacts.filter(function (c) { return c.id === id; })[0] || null;
  }
  function visitesDuContact(id) {
    return S.visites.filter(function (v) { return v.contactId === id; })
                    .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  function derniereVisite(id) { return visitesDuContact(id)[0] || null; }

  /* Prochains rendez-vous, une entrée par personne, la plus proche d'abord. */
  function prochainsRendezVous() {
    var auj = aujourdhui(), parContact = {};
    S.visites.forEach(function (v) {
      if (!v.prochaine || v.prochaine < auj) return;
      var actuel = parContact[v.contactId];
      if (!actuel || v.prochaine < actuel.prochaine) parContact[v.contactId] = v;
    });
    return Object.keys(parContact).map(function (k) { return parContact[k]; })
      .filter(function (v) { return contactParId(v.contactId); })
      .sort(function (a, b) { return a.prochaine < b.prochaine ? -1 : 1; });
  }

  function objectifMensuel() {
    if (S.profil.objectif !== null && S.profil.objectif !== undefined && S.profil.objectif !== '') {
      return Number(S.profil.objectif);
    }
    return (TYPES[S.profil.type] || TYPES.proclamateur).objectif;
  }

  /* =====================================================================
     3. État de l'interface
     ===================================================================== */
  var ui = {
    vue: 'accueil',
    moisJournal: moisCle(aujourdhui()),
    moisRapport: moisCle(aujourdhui()),
    jourChoisi: null,
    contactOuvert: null,
    recherche: '',
    filtreStatut: 'tous',
    formesChoisies: []
  };

  var TITRES = {
    accueil:   ['Bienvenue', 'Accueil'],
    journal:   ['Mes sorties', 'Journal'],
    personnes: ['Mon territoire', 'Personnes'],
    rapport:   ['À remettre', 'Rapport'],
    reglages:  ['Mon carnet', 'Réglages']
  };

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('visible'); }, 2600);
  }

  function aller(vue) {
    ui.vue = vue;
    $$('.vue').forEach(function (s) { s.hidden = s.id !== 'vue-' + vue; });
    $$('.rail-lien').forEach(function (b) {
      if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    $('#topbar-sur').textContent = TITRES[vue][0];
    $('#topbar-titre').textContent = TITRES[vue][1];
    window.scrollTo({ top: 0 });
    rendre();
  }

  function rendre() {
    if (ui.vue === 'accueil') rendreAccueil();
    else if (ui.vue === 'journal') rendreJournal();
    else if (ui.vue === 'personnes') rendrePersonnes();
    else if (ui.vue === 'rapport') rendreRapport();
    else if (ui.vue === 'reglages') rendreReglages();
    majChronoPilule();
  }

  /* =====================================================================
     4. Vue « Accueil »
     ===================================================================== */
  function rendreAccueil() {
    var cle = moisCle(aujourdhui());
    var mois = sessionsDuMois(cle);
    var min = totalMinutes(mois);
    var jours = joursDistincts(mois);
    var cours = coursDuMois(cle);
    var objectif = objectifMensuel();
    var h = [];

    h.push(blocChrono());

    /* --- Objectif du mois --- */
    if (objectif > 0) {
      var pct = Math.min(100, Math.round((min / 60) / objectif * 100));
      var circo = 2 * Math.PI * 40;
      var restant = Math.max(0, objectif * 60 - min);
      h.push(
        '<div class="carte carte-pad objectif">' +
          '<div class="anneau">' +
            '<svg viewBox="0 0 92 92" aria-hidden="true">' +
              '<circle class="piste" cx="46" cy="46" r="40"></circle>' +
              '<circle class="jauge" cx="46" cy="46" r="40" stroke-dasharray="' +
                (circo * pct / 100).toFixed(1) + ' ' + circo.toFixed(1) + '"></circle>' +
            '</svg>' +
            '<div class="anneau-txt">' + pct + '%</div>' +
          '</div>' +
          '<div class="objectif-txt">' +
            '<h3>' + duree(min) + ' sur ' + objectif + ' h</h3>' +
            '<p>' + (restant === 0
              ? 'Objectif atteint pour ' + moisNom(cle) + '. Félicitations !'
              : 'Encore ' + duree(restant) + ' d’ici la fin de ' + MOIS[Number(cle.split('-')[1]) - 1] + '.') +
            '</p>' +
          '</div>' +
        '</div>'
      );
    }

    /* --- Chiffres du mois --- */
    h.push(
      '<div class="stats">' +
        stat(duree(min), 'ce mois-ci') +
        stat(jours, jours > 1 ? 'jours de service' : 'jour de service') +
        stat(visitesDuMois(cle).length, 'visites notées') +
        stat(cours, cours > 1 ? 'cours bibliques' : 'cours biblique') +
      '</div>'
    );

    /* --- À revoir --- */
    var rdv = prochainsRendezVous().slice(0, 5);
    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-cloche"/></svg><h2>À revoir</h2></div>');
    if (!rdv.length) {
      h.push(vide('i-cloche', 'Aucune visite prévue.',
        'Quand vous notez une visite, indiquez la date du prochain passage : elle apparaîtra ici.'));
    } else {
      h.push('<div class="liste">');
      rdv.forEach(function (v) {
        var c = contactParId(v.contactId);
        var d = new Date(v.prochaine + 'T12:00:00');
        var joursRestants = Math.round((d - new Date(aujourdhui() + 'T12:00:00')) / 86400000);
        var quand = joursRestants === 0 ? "aujourd'hui"
                  : joursRestants === 1 ? 'demain'
                  : 'dans ' + joursRestants + ' jours';
        h.push(
          '<button class="ligne" data-action="contact-ouvrir" data-id="' + c.id + '">' +
            '<span class="ligne-pastille">' + pad(d.getDate()) + '<br>' + MOIS[d.getMonth()].slice(0, 3) + '</span>' +
            '<span class="ligne-corps">' +
              '<span class="ligne-titre">' + e(c.nom) + '</span>' +
              '<span class="ligne-sous">' +
                (v.question ? 'Question en suspens : ' + e(v.question)
                            : (v.sujet ? 'Dernier sujet : ' + e(v.sujet) : 'À revoir')) +
              '</span>' +
            '</span>' +
            '<span class="ligne-fin"><strong>' + quand + '</strong>' +
              (v.prochaineHeure ? e(v.prochaineHeure) : '') + '</span>' +
          '</button>'
        );
      });
      h.push('</div>');
    }
    h.push('</div>');

    /* --- Dernières sorties --- */
    var dernieres = S.sessions.slice().sort(function (a, b) {
      return (b.date + b.debut) < (a.date + a.debut) ? -1 : 1;
    }).slice(0, 5);
    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-journal"/></svg><h2>Dernières sorties</h2>' +
      '<span class="espace"></span>' +
      '<button class="btn btn-fantome btn-sm" data-action="nav" data-vue="journal">Tout voir</button></div>');
    if (!dernieres.length) {
      h.push(vide('i-journal', 'Le carnet est encore vide.',
        'Appuyez sur « Commencer » ci-dessus, ou sur le bouton + pour noter une sortie déjà faite.'));
    } else {
      h.push('<div class="liste">' + dernieres.map(ligneSession).join('') + '</div>');
    }
    h.push('</div>');

    $('#vue-accueil').innerHTML = h.join('');
  }

  function stat(valeur, libelle, note) {
    return '<div class="stat"><div class="stat-val">' + e(valeur) + '</div>' +
           '<div class="stat-lib">' + e(libelle) + '</div>' +
           (note ? '<div class="stat-note">' + e(note) + '</div>' : '') + '</div>';
  }

  function vide(icone, titre, sous) {
    return '<div class="vide"><svg class="ico"><use href="#' + icone + '"/></svg>' +
           '<p>' + e(titre) + '</p>' + (sous ? '<p>' + e(sous) + '</p>' : '') + '</div>';
  }

  function blocChrono() {
    if (S.chrono && S.chrono.debut) {
      var debut = new Date(S.chrono.debut);
      return '<div class="chrono">' +
        '<div class="chrono-haut"><span class="point" style="width:8px;height:8px;border-radius:50%;background:#fff;display:inline-block"></span> Sortie en cours</div>' +
        '<div class="chrono-valeur" id="chrono-affichage">0 min</div>' +
        '<div class="chrono-depuis">Commencée à ' + pad(debut.getHours()) + ':' + pad(debut.getMinutes()) + '</div>' +
        '<div class="chrono-boutons">' +
          '<button class="btn btn-blanc" data-action="chrono-stop"><svg class="ico plein"><use href="#i-stop"/></svg> Terminer</button>' +
          '<button class="btn" data-action="chrono-annuler">Annuler</button>' +
        '</div>' +
      '</div>';
    }
    return '<div class="chrono">' +
      '<div class="chrono-haut">Prêt à partir</div>' +
      '<div class="chrono-valeur">' + maj(JOURS_LONGS[new Date().getDay()]) + '</div>' +
      '<div class="chrono-depuis">Il est ' + heureMaintenant() + '. Lancez le compteur en partant, arrêtez-le en rentrant.</div>' +
      '<div class="chrono-boutons">' +
        '<button class="btn btn-blanc" data-action="chrono-start"><svg class="ico plein"><use href="#i-play"/></svg> Commencer</button>' +
        '<button class="btn" data-action="session-nouvelle">Saisir à la main</button>' +
      '</div>' +
    '</div>';
  }

  function ligneSession(s) {
    var d = new Date(s.date + 'T12:00:00');
    var formes = (s.formes || []).map(nomForme).join(' · ');
    return '<button class="ligne" data-action="session-modifier" data-id="' + s.id + '">' +
      '<span class="ligne-pastille">' + pad(d.getDate()) + '<br>' + MOIS[d.getMonth()].slice(0, 3) + '</span>' +
      '<span class="ligne-corps">' +
        '<span class="ligne-titre">' + e(s.debut) + ' – ' + e(s.fin) +
          (Number(s.pause) ? ' <span class="etiq">−' + Number(s.pause) + ' min</span>' : '') + '</span>' +
        '<span class="ligne-sous">' + (formes || dateMoyenne(s.date)) +
          (s.note ? ' — ' + e(String(s.note).slice(0, 70)) + (String(s.note).length > 70 ? '…' : '') : '') +
        '</span>' +
      '</span>' +
      '<span class="ligne-fin"><strong>' + duree(minutesSession(s)) + '</strong></span>' +
    '</button>';
  }

  /* =====================================================================
     5. Vue « Journal » (calendrier + liste)
     ===================================================================== */
  function rendreJournal() {
    var cle = ui.moisJournal;
    var mois = sessionsDuMois(cle);
    var min = totalMinutes(mois);
    var h = [];

    /* --- Calendrier --- */
    var parJour = {};
    mois.forEach(function (s) { parJour[s.date] = (parJour[s.date] || 0) + minutesSession(s); });

    var an = Number(cle.split('-')[0]), m = Number(cle.split('-')[1]) - 1;
    var premier = new Date(an, m, 1);
    var decalage = (premier.getDay() + 6) % 7;          /* semaine commençant lundi */
    var nbJours = new Date(an, m + 1, 0).getDate();
    var auj = aujourdhui();

    h.push('<div class="carte">' +
      '<div class="cal-tete">' +
        '<span class="cal-mois">' + moisNom(cle) + '</span>' +
        '<span class="cal-nav">' +
          '<button class="btn btn-fantome btn-icone" data-action="mois-journal" data-pas="-1" aria-label="Mois précédent"><svg class="ico"><use href="#i-fleche-g"/></svg></button>' +
          '<button class="btn btn-fantome btn-icone" data-action="mois-journal" data-pas="1" aria-label="Mois suivant"><svg class="ico"><use href="#i-fleche-d"/></svg></button>' +
        '</span>' +
      '</div><div class="cal-grille">');

    JOURS_COURTS.forEach(function (j) { h.push('<div class="cal-jour-nom">' + j + '</div>'); });
    for (var i = 0; i < decalage; i++) h.push('<div></div>');
    for (var jour = 1; jour <= nbJours; jour++) {
      var dj = an + '-' + pad(m + 1) + '-' + pad(jour);
      var mn = parJour[dj] || 0;
      var classes = 'cal-case' + (mn ? ' actif' : '') + (dj === auj ? ' auj' : '');
      h.push('<button class="' + classes + '" data-action="jour" data-date="' + dj + '">' +
        '<span>' + jour + '</span>' +
        (mn ? '<span class="cal-min">' + dureeCourte(mn) + '</span>' : '') +
      '</button>');
    }
    h.push('</div>' +
      '<div class="cal-legende">' +
        '<span><span class="cal-swatch"></span> Jour de prédication</span>' +
        '<span>Appuyez sur un jour pour ajouter une sortie.</span>' +
      '</div></div>');

    /* --- Le total du mois, bien en évidence --- */
    var nbJoursServis = joursDistincts(mois);
    h.push('<div class="carte total-mois">' +
      '<div class="total-bloc">' +
        '<p class="total-lib">Total de ' + moisNom(cle) + '</p>' +
        '<p class="total-val">' + duree(min) + '</p>' +
        '<p class="total-sous">' + nbJoursServis + (nbJoursServis > 1 ? ' jours de service' : ' jour de service') +
          ' · ' + mois.length + (mois.length > 1 ? ' sorties' : ' sortie') +
          (nbJoursServis ? ' · ' + duree(min / nbJoursServis) + ' par jour' : '') + '</p>' +
      '</div>' +
      '<button class="total-arrondi" data-action="nav" data-vue="rapport">' +
        '<span>à déclarer</span><strong>' + Math.round(min / 60) + ' h</strong>' +
      '</button>' +
    '</div>');

    /* --- Liste détaillée --- */
    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-journal"/></svg><h2>Le détail</h2>' +
      '<span class="espace"></span>' +
      '<button class="btn btn-contour btn-sm" data-action="session-nouvelle"><svg class="ico"><use href="#i-plus"/></svg> Ajouter</button></div>');
    if (!mois.length) {
      h.push(vide('i-journal', 'Aucune sortie en ' + moisNom(cle) + '.', 'Appuyez sur « Ajouter » pour en noter une.'));
    } else {
      h.push('<div class="liste">' + mois.slice().reverse().map(ligneSession).join('') + '</div>');
    }
    h.push('</div>');

    $('#vue-journal').innerHTML = h.join('');
  }

  /* =====================================================================
     6. Vue « Personnes »
     ===================================================================== */
  function rendrePersonnes() {
    if (ui.contactOuvert) return rendreFiche(ui.contactOuvert);

    var h = [];
    h.push('<div class="recherche"><input type="search" id="champ-recherche" placeholder="Chercher un nom, une adresse, un sujet…" value="' + e(ui.recherche) + '" /></div>');

    var compte = { tous: S.contacts.length };
    Object.keys(STATUTS).forEach(function (k) {
      compte[k] = S.contacts.filter(function (c) { return c.statut === k; }).length;
    });
    h.push('<div class="filtres">' +
      puceFiltre('tous', 'Toutes', compte.tous) +
      Object.keys(STATUTS).map(function (k) {
        return puceFiltre(k, STATUTS[k].nom, compte[k]);
      }).join('') +
    '</div>');

    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-personnes"/></svg><h2>Personnes rencontrées</h2>' +
      '<span class="espace"></span>' +
      '<button class="btn btn-contour btn-sm" data-action="contact-nouveau"><svg class="ico"><use href="#i-plus"/></svg> Ajouter</button></div>' +
      '<div id="liste-personnes">' + htmlListePersonnes() + '</div></div>');

    $('#vue-personnes').innerHTML = h.join('');

    var champ = $('#champ-recherche');
    champ.addEventListener('input', function () {
      ui.recherche = champ.value;
      $('#liste-personnes').innerHTML = htmlListePersonnes();
    });
  }

  function puceFiltre(id, nom, n) {
    return '<button class="puce" data-action="filtre" data-statut="' + id + '" aria-pressed="' +
      (ui.filtreStatut === id) + '">' + e(nom) + (n ? ' · ' + n : '') + '</button>';
  }

  function htmlListePersonnes() {
    var q = ui.recherche.trim().toLowerCase();
    var liste = S.contacts.filter(function (c) {
      if (ui.filtreStatut !== 'tous' && c.statut !== ui.filtreStatut) return false;
      if (!q) return true;
      var sujets = visitesDuContact(c.id).map(function (v) {
        return [v.sujet, v.notes, v.publication, v.question].join(' ');
      }).join(' ');
      return (c.nom + ' ' + (c.adresse || '') + ' ' + (c.notes || '') + ' ' + (c.tel || '') + ' ' + sujets)
        .toLowerCase().indexOf(q) !== -1;
    });

    liste.sort(function (a, b) {
      var va = derniereVisite(a.id), vb = derniereVisite(b.id);
      var da = va ? va.date : (a.creeLe || ''), db = vb ? vb.date : (b.creeLe || '');
      return da < db ? 1 : da > db ? -1 : 0;
    });

    if (!liste.length) {
      return vide('i-personnes',
        S.contacts.length ? 'Personne ne correspond à cette recherche.' : 'Aucune personne notée pour l’instant.',
        S.contacts.length ? '' : 'Ajoutez la première personne rencontrée : son nom, où elle habite, ce dont vous avez parlé.');
    }

    return '<div class="liste">' + liste.map(function (c) {
      var v = derniereVisite(c.id);
      var st = STATUTS[c.statut] || STATUTS.rencontre;
      var nb = visitesDuContact(c.id).length;
      return '<button class="ligne" data-action="contact-ouvrir" data-id="' + c.id + '">' +
        '<span class="ligne-pastille' + (c.statut === 'cours' ? '' : ' or') + '">' +
          e(c.nom.trim().charAt(0).toUpperCase() || '?') + '</span>' +
        '<span class="ligne-corps">' +
          '<span class="ligne-titre">' + e(c.nom) + '</span>' +
          '<span class="ligne-sous">' +
            (v && v.sujet ? e(v.sujet) : (c.adresse ? e(c.adresse) : 'Pas encore de visite notée')) +
          '</span>' +
          '<span class="etiqs"><span class="etiq ' + st.classe + '">' + e(st.nom) + '</span>' +
            (nb ? '<span class="etiq">' + nb + (nb > 1 ? ' visites' : ' visite') + '</span>' : '') +
          '</span>' +
        '</span>' +
        '<span class="ligne-fin">' + (v ? '<strong>' + dateMoyenne(v.date) + '</strong>' : '') + '</span>' +
      '</button>';
    }).join('') + '</div>';
  }

  function rendreFiche(id) {
    var c = contactParId(id);
    if (!c) { ui.contactOuvert = null; return rendrePersonnes(); }
    var visites = visitesDuContact(id);
    var st = STATUTS[c.statut] || STATUTS.rencontre;
    var h = [];

    h.push('<div class="actions-rangee">' +
      '<button class="btn btn-fantome btn-sm" data-action="fiche-retour"><svg class="ico"><use href="#i-retour"/></svg> Toutes les personnes</button>' +
    '</div>');

    h.push('<div class="carte">' +
      '<div class="fiche-tete">' +
        '<div class="fiche-init">' + e(c.nom.trim().charAt(0).toUpperCase() || '?') + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<h2>' + e(c.nom) + '</h2>' +
          '<p class="fiche-meta">' + (c.adresse ? e(c.adresse) : 'Adresse non renseignée') +
            (c.tel ? ' · ' + e(c.tel) : '') + '</p>' +
          '<div class="etiqs"><span class="etiq ' + st.classe + '">' + e(st.nom) + '</span>' +
            '<span class="etiq">' + visites.length + (visites.length > 1 ? ' visites' : ' visite') + '</span></div>' +
        '</div>' +
        '<button class="btn btn-fantome btn-icone" data-action="contact-modifier" data-id="' + c.id + '" aria-label="Modifier"><svg class="ico"><use href="#i-crayon"/></svg></button>' +
      '</div>' +
      (c.notes ? '<div style="padding:0 18px 16px"><p class="note-aide">' + e(c.notes) + '</p></div>' : '') +
    '</div>');

    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-livre"/></svg><h2>Historique des visites</h2>' +
      '<span class="espace"></span>' +
      '<button class="btn btn-contour btn-sm" data-action="visite-nouvelle" data-contact="' + c.id + '"><svg class="ico"><use href="#i-plus"/></svg> Visite</button></div>');

    if (!visites.length) {
      h.push(vide('i-livre', 'Aucune visite notée.', 'Notez ce dont vous avez parlé pour pouvoir reprendre la conversation là où elle s’est arrêtée.'));
    } else {
      h.push('<div class="chrono-visites">');
      visites.forEach(function (v) {
        h.push('<div class="visite-bloc">' +
          '<div class="visite-date">' + maj(dateLongue(v.date)) + (v.minutes ? ' · ' + duree(v.minutes) : '') + '</div>' +
          '<div class="visite-sujet">' + (v.sujet ? e(v.sujet) : 'Visite') + '</div>' +
          (v.notes ? '<div class="visite-detail">' + e(v.notes) + '</div>' : '') +
          (v.publication ? '<div class="visite-detail">Laissé : ' + e(v.publication) + '</div>' : '') +
          (v.question ? '<div class="visite-detail">Question en suspens : ' + e(v.question) + '</div>' : '') +
          (v.prochaine ? '<div class="etiqs"><span class="etiq etiq-accent">Revenir le ' + dateMoyenne(v.prochaine) +
              (v.prochaineHeure ? ' à ' + e(v.prochaineHeure) : '') + '</span></div>' : '') +
          '<div class="visite-actions">' +
            '<button class="btn btn-fantome btn-sm" data-action="visite-modifier" data-id="' + v.id + '"><svg class="ico"><use href="#i-crayon"/></svg> Modifier</button>' +
          '</div>' +
        '</div>');
      });
      h.push('</div>');
    }
    h.push('</div>');

    h.push('<div class="actions-rangee no-print">' +
      '<button class="btn btn-danger-doux btn-sm" data-action="contact-supprimer" data-id="' + c.id + '"><svg class="ico"><use href="#i-poubelle"/></svg> Supprimer cette personne</button>' +
    '</div>');

    $('#vue-personnes').innerHTML = h.join('');
  }

  /* =====================================================================
     7. Vue « Rapport »
     ===================================================================== */
  function donneesRapport(cle) {
    var mois = sessionsDuMois(cle);
    var min = totalMinutes(mois);
    var r = S.rapports[cle] || {};
    return {
      cle: cle,
      minutes: min,
      heuresAuto: Math.round(min / 60),
      heures: (r.heures === undefined || r.heures === null || r.heures === '') ? Math.round(min / 60) : Number(r.heures),
      coursAuto: coursDuMois(cle),
      cours: (r.cours === undefined || r.cours === null || r.cours === '') ? coursDuMois(cle) : Number(r.cours),
      participe: mois.length > 0,
      remarques: r.remarques || '',
      envoye: !!r.envoye,
      envoyeLe: r.envoyeLe || '',
      jours: joursDistincts(mois)
    };
  }

  function rendreRapport() {
    var cle = ui.moisRapport;
    var d = donneesRapport(cle);
    var h = [];

    h.push('<div class="carte no-print"><div class="cal-tete">' +
      '<span class="cal-mois">' + moisNom(cle) + '</span>' +
      '<span class="cal-nav">' +
        '<button class="btn btn-fantome btn-icone" data-action="mois-rapport" data-pas="-1" aria-label="Mois précédent"><svg class="ico"><use href="#i-fleche-g"/></svg></button>' +
        '<button class="btn btn-fantome btn-icone" data-action="mois-rapport" data-pas="1" aria-label="Mois suivant"><svg class="ico"><use href="#i-fleche-d"/></svg></button>' +
      '</span></div>' +
      '<div style="padding:0 18px 18px;display:flex;flex-direction:column;gap:14px">' +
        '<div class="grille-2">' +
          '<label class="champ"><span>Heures à déclarer</span>' +
            '<input type="number" id="r-heures" min="0" step="1" value="' + d.heures + '" /></label>' +
          '<label class="champ"><span>Cours bibliques</span>' +
            '<input type="number" id="r-cours" min="0" step="1" value="' + d.cours + '" /></label>' +
        '</div>' +
        '<p class="note-aide">Calculé depuis le journal : <strong>' + duree(d.minutes) + '</strong> sur ' +
          d.jours + (d.jours > 1 ? ' jours' : ' jour') + ', soit ' + d.heuresAuto + ' h arrondies' +
          (d.coursAuto ? ', et ' + d.coursAuto + (d.coursAuto > 1 ? ' cours bibliques' : ' cours biblique') : '') +
          '. Vous pouvez corriger les deux cases ci-dessus si besoin.</p>' +
        '<label class="champ"><span>Remarques pour le secrétaire</span>' +
          '<textarea id="r-remarques" rows="2" placeholder="Facultatif">' + e(d.remarques) + '</textarea></label>' +
        '<label class="bascule"><input type="checkbox" id="r-envoye"' + (d.envoye ? ' checked' : '') + ' />' +
          '<span class="bascule-txt">Rapport remis' +
          '<small>' + (d.envoye && d.envoyeLe ? 'Coché le ' + dateLongue(d.envoyeLe) : 'Cochez une fois le rapport transmis.') + '</small></span></label>' +
      '</div></div>');

    /* --- La feuille imprimable --- */
    h.push(htmlFeuille(d));

    h.push('<div class="actions-rangee no-print">' +
      '<button class="btn btn-plein" data-action="rapport-copier"><svg class="ico"><use href="#i-copie"/></svg> Copier le texte</button>' +
      '<button class="btn btn-contour" data-action="rapport-imprimer"><svg class="ico"><use href="#i-imprimer"/></svg> Imprimer / PDF</button>' +
    '</div>');

    /* --- Bilan de l'année de service --- */
    var annee = anneeService(cle);
    var moisAnnee = moisDeLAnneeService(annee);
    var totaux = moisAnnee.map(function (m) { return totalMinutes(sessionsDuMois(m)); });
    var totalAnnee = totaux.reduce(function (a, b) { return a + b; }, 0);
    var maxi = Math.max.apply(null, totaux.concat([1]));
    var moisEcoules = moisAnnee.filter(function (m, i) { return totaux[i] > 0; }).length;

    h.push('<div class="carte no-print">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-rapport"/></svg>' +
      '<h2>Année de service ' + (annee - 1) + '–' + annee + '</h2></div>' +
      '<div style="padding:14px 18px 4px" class="stats">' +
        stat(duree(totalAnnee), 'depuis septembre') +
        stat(moisEcoules ? duree(totalAnnee / moisEcoules) : '—', 'par mois en moyenne') +
        stat(S.contacts.filter(function (c) { return c.statut === 'cours'; }).length, 'cours en cours') +
        stat(S.visites.filter(function (v) { return anneeService(moisCle(v.date)) === annee; }).length, 'visites notées') +
      '</div>' +
      '<div class="bilan-annee" style="padding:14px 0 8px">' +
        moisAnnee.map(function (m, i) {
          return '<div class="bilan-ligne">' +
            '<span class="bilan-mois">' + MOIS[Number(m.split('-')[1]) - 1] + '</span>' +
            '<span class="bilan-barre"><i style="width:' + Math.round(totaux[i] / maxi * 100) + '%"></i></span>' +
            '<span class="bilan-val">' + (totaux[i] ? duree(totaux[i]) : '—') + '</span>' +
          '</div>';
        }).join('') +
      '</div></div>');

    $('#vue-rapport').innerHTML = h.join('');

    /* Les champs modifiables mettent la feuille à jour au fil de la frappe. */
    ['r-heures', 'r-cours', 'r-remarques'].forEach(function (id) {
      $('#' + id).addEventListener('input', function () { majRapport(false); });
    });
    $('#r-envoye').addEventListener('change', function () { majRapport(true); });
  }

  function htmlFeuille(d) {
    return '<div class="feuille" id="feuille">' +
      '<div class="feuille-entete">' +
        '<h2>Rapport d’activité</h2>' +
        '<p>' + moisNom(d.cle) + (S.profil.nom ? ' — ' + e(S.profil.nom) : '') + '</p>' +
      '</div>' +
      '<dl class="feuille-lignes">' +
        '<div class="feuille-ligne"><dt>A participé au ministère</dt><dd class="txt" id="f-participe">' +
          (d.participe ? 'Oui' : 'Non') + '</dd></div>' +
        '<div class="feuille-ligne"><dt>Cours bibliques</dt><dd id="f-cours">' + d.cours + '</dd></div>' +
        '<div class="feuille-ligne"><dt>Heures</dt><dd id="f-heures">' + d.heures + '</dd></div>' +
        (S.profil.type !== 'proclamateur'
          ? '<div class="feuille-ligne"><dt>Service</dt><dd class="txt">' + e(TYPES[S.profil.type].nom) + '</dd></div>'
          : '') +
        '<div class="feuille-ligne"><dt>Remarques</dt><dd class="txt" id="f-remarques">' +
          (d.remarques ? e(d.remarques) : '—') + '</dd></div>' +
      '</dl>' +
      '<div class="feuille-pied">Relevé détaillé : ' + duree(d.minutes) + ' sur ' + d.jours +
        (d.jours > 1 ? ' jours' : ' jour') + ' de service.</div>' +
    '</div>';
  }

  function majRapport(redessiner) {
    var cle = ui.moisRapport;
    var r = S.rapports[cle] || {};
    r.heures = $('#r-heures').value;
    r.cours = $('#r-cours').value;
    r.remarques = $('#r-remarques').value;
    var coche = $('#r-envoye').checked;
    if (coche && !r.envoye) r.envoyeLe = aujourdhui();
    if (!coche) r.envoyeLe = '';
    r.envoye = coche;
    S.rapports[cle] = r;
    sauver();

    if (redessiner) { rendreRapport(); return; }
    var d = donneesRapport(cle);
    $('#f-cours').textContent = d.cours;
    $('#f-heures').textContent = d.heures;
    $('#f-remarques').textContent = d.remarques || '—';
  }

  function texteRapport(d) {
    var l = ['Rapport d’activité — ' + moisNom(d.cle)];
    if (S.profil.nom) l.push('Nom : ' + S.profil.nom);
    l.push('A participé au ministère : ' + (d.participe ? 'oui' : 'non'));
    l.push('Cours bibliques : ' + d.cours);
    l.push('Heures : ' + d.heures);
    if (S.profil.type !== 'proclamateur') l.push('Service : ' + TYPES[S.profil.type].nom);
    if (d.remarques) l.push('Remarques : ' + d.remarques);
    return l.join('\n');
  }

  /* =====================================================================
     8. Vue « Réglages »
     ===================================================================== */
  function rendreReglages() {
    var h = [];
    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-personnes"/></svg><h2>Mon profil</h2></div>' +
      '<div style="padding:16px 18px;display:flex;flex-direction:column;gap:14px">' +
        '<label class="champ"><span>Nom (apparaît sur le rapport)</span>' +
          '<input type="text" id="p-nom" value="' + e(S.profil.nom) + '" placeholder="Votre nom" /></label>' +
        '<label class="champ"><span>Situation dans le service</span>' +
          '<select id="p-type">' + Object.keys(TYPES).map(function (k) {
            return '<option value="' + k + '"' + (S.profil.type === k ? ' selected' : '') + '>' + TYPES[k].nom + '</option>';
          }).join('') + '</select></label>' +
        '<label class="champ"><span>Objectif d’heures par mois</span>' +
          '<input type="number" id="p-objectif" min="0" step="1" value="' +
            (S.profil.objectif === null || S.profil.objectif === undefined ? '' : S.profil.objectif) +
            '" placeholder="' + (TYPES[S.profil.type] || TYPES.proclamateur).objectif + ' (par défaut)" /></label>' +
        '<p class="note-aide">Laissez vide pour utiliser l’objectif habituel de votre situation. Mettez 0 pour ne pas afficher de jauge.</p>' +
      '</div></div>');

    var poids = JSON.stringify(S).length;
    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-rapport"/></svg><h2>Sauvegarde</h2></div>' +
      '<div style="padding:16px 18px;display:flex;flex-direction:column;gap:14px">' +
        '<p class="note-aide">Vos données ne quittent jamais cet appareil. Faites une sauvegarde de temps en temps : ' +
          'le fichier obtenu permet de tout retrouver sur un autre téléphone ou après un nettoyage du navigateur.</p>' +
        '<div class="actions-rangee">' +
          '<button class="btn btn-plein" data-action="exporter">Enregistrer une sauvegarde</button>' +
          '<button class="btn btn-contour" data-action="importer">Restaurer un fichier</button>' +
        '</div>' +
        '<p style="font-size:12.5px;color:var(--encre-doux)">' +
          S.sessions.length + ' sorties · ' + S.contacts.length + ' personnes · ' + S.visites.length +
          ' visites · ' + (poids / 1024).toFixed(1) + ' ko</p>' +
        '<input type="file" id="fichier-import" accept="application/json,.json" hidden />' +
      '</div></div>');

    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-reglages"/></svg><h2>Apparence</h2></div>' +
      '<div style="padding:16px 18px">' +
        '<div class="puces">' +
          ['auto', 'clair', 'sombre'].map(function (t) {
            return '<button class="puce" data-action="theme-choix" data-theme="' + t + '" aria-pressed="' +
              (S.profil.theme === t) + '">' +
              { auto: 'Automatique', clair: 'Clair', sombre: 'Sombre' }[t] + '</button>';
          }).join('') +
        '</div></div></div>');

    h.push('<div class="carte">' +
      '<div class="carte-tete"><svg class="ico"><use href="#i-poubelle"/></svg><h2>Tout effacer</h2></div>' +
      '<div style="padding:16px 18px;display:flex;flex-direction:column;gap:12px">' +
        '<p style="font-size:13.5px;color:var(--encre-doux)">Efface définitivement toutes les sorties, les personnes et les visites de cet appareil. Faites une sauvegarde d’abord.</p>' +
        '<div><button class="btn btn-danger-doux" data-action="effacer">Effacer toutes mes données</button></div>' +
      '</div></div>');

    h.push('<p style="font-size:12.5px;color:var(--encre-doux);text-align:center;padding:4px 10px 10px">' +
      'Carnet de prédication — application locale, sans compte et sans connexion.</p>');

    $('#vue-reglages').innerHTML = h.join('');

    $('#p-nom').addEventListener('input', function () { S.profil.nom = this.value; sauver(); });
    $('#p-type').addEventListener('change', function () { S.profil.type = this.value; sauver(); rendreReglages(); });
    $('#p-objectif').addEventListener('input', function () {
      S.profil.objectif = this.value === '' ? null : Number(this.value);
      sauver();
    });
    $('#fichier-import').addEventListener('change', importerFichier);
  }

  /* =====================================================================
     9. Les fenêtres (sorties, personnes, visites)
     ===================================================================== */
  function ouvrirSession(session, prefill) {
    var f = $('#f-session');
    f.reset();
    var s = session || {};
    $('#dlg-session-titre').textContent = session ? 'Modifier la sortie' : 'Noter une sortie';
    f.elements.id.value = s.id || '';
    f.date.value = s.date || (prefill && prefill.date) || aujourdhui();
    f.debut.value = s.debut || (prefill && prefill.debut) || '';
    f.fin.value = s.fin || (prefill && prefill.fin) || '';
    f.pause.value = s.pause || '';
    f.note.value = s.note || '';
    ui.formesChoisies = (s.formes || (prefill && prefill.formes) || []).slice();

    $('#puces-formes').innerHTML = FORMES.map(function (x) {
      return '<button type="button" class="puce" data-forme="' + x.id + '" aria-pressed="' +
        (ui.formesChoisies.indexOf(x.id) !== -1) + '">' + x.nom + '</button>';
    }).join('');

    $('[data-action="session-supprimer-modale"]').hidden = !session;
    majApercuDuree();
    $('#dlg-session').showModal();
  }

  function majApercuDuree() {
    var f = $('#f-session');
    var min = minutesEntre(f.debut.value, f.fin.value) - (Number(f.pause.value) || 0);
    $('#apercu-duree').textContent = (f.debut.value && f.fin.value)
      ? 'Durée retenue : ' + duree(min)
      : 'Durée : —';
  }

  function ouvrirContact(contact) {
    var f = $('#f-contact');
    f.reset();
    var c = contact || {};
    $('#dlg-contact-titre').textContent = contact ? 'Modifier la personne' : 'Nouvelle personne';
    f.elements.id.value = c.id || '';
    f.nom.value = c.nom || '';
    f.adresse.value = c.adresse || '';
    f.tel.value = c.tel || '';
    f.statut.value = c.statut || 'rencontre';
    f.notes.value = c.notes || '';
    $('[data-action="contact-supprimer-modale"]').hidden = !contact;
    $('#dlg-contact').showModal();
  }

  function ouvrirVisite(visite, contactId) {
    if (!S.contacts.length) {
      toast('Ajoutez d’abord une personne.');
      ouvrirContact(null);
      return;
    }
    var f = $('#f-visite');
    f.reset();
    var v = visite || {};
    $('#dlg-visite-titre').textContent = visite ? 'Modifier la visite' : 'Noter une visite';
    $('#select-contact').innerHTML = S.contacts.slice().sort(function (a, b) {
      return a.nom.localeCompare(b.nom, 'fr');
    }).map(function (c) {
      return '<option value="' + c.id + '">' + e(c.nom) + (c.adresse ? ' — ' + e(c.adresse) : '') + '</option>';
    }).join('');

    f.elements.id.value = v.id || '';
    f.contactId.value = v.contactId || contactId || S.contacts[0].id;
    f.date.value = v.date || aujourdhui();
    f.minutes.value = v.minutes || '';
    f.sujet.value = v.sujet || '';
    f.publication.value = v.publication || '';
    f.question.value = v.question || '';
    f.prochaine.value = v.prochaine || '';
    f.prochaineHeure.value = v.prochaineHeure || '';
    f.notes.value = v.notes || '';
    $('[data-action="visite-supprimer-modale"]').hidden = !visite;
    $('#dlg-visite').showModal();
  }

  /* =====================================================================
     10. Le chronomètre
     ===================================================================== */
  function minutesChrono() {
    if (!S.chrono || !S.chrono.debut) return 0;
    return Math.floor((Date.now() - new Date(S.chrono.debut).getTime()) / 60000);
  }

  function ticChrono() {
    if (!S.chrono || !S.chrono.debut) return;
    var total = Math.floor((Date.now() - new Date(S.chrono.debut).getTime()) / 1000);
    var h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
    var txt = h > 0 ? h + ':' + pad(m) + ':' + pad(sec) : m + ':' + pad(sec);
    var aff = $('#chrono-affichage');
    if (aff) aff.textContent = txt;
    var pil = $('#chrono-tic');
    if (pil) pil.textContent = h > 0 ? h + ' h ' + pad(m) : m + ' min';
  }

  function majChronoPilule() {
    var p = $('#chrono-pilule');
    p.hidden = !(S.chrono && S.chrono.debut);
    ticChrono();
  }

  /* =====================================================================
     11. Sauvegarde / restauration
     ===================================================================== */
  /* Dans une page publiée, un lien <a download> est inerte : on passe alors
     par la capacité « downloads » de l'hôte. En local, le lien suffit. */
  var promesseTelechargement = (window.claude && typeof window.claude.use === 'function')
    ? window.claude.use('downloads').catch(function () { return null; })
    : Promise.resolve(null);

  function exporter() {
    var nom = 'carnet-predication-' + aujourdhui() + '.json';
    var texte = JSON.stringify(S, null, 2);
    promesseTelechargement.then(function (dl) {
      if (dl && typeof dl.save === 'function') {
        dl.save({ filename: nom, data: texte }).then(
          function () { toast('Sauvegarde enregistrée : ' + nom); },
          function (err) {
            if (err && err.code === 'declined') return;
            toast('Téléchargement impossible sur cet appareil.');
          }
        );
        return;
      }
      var blob = new Blob([texte], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nom;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      toast('Sauvegarde enregistrée : ' + nom);
    });
  }

  function importerFichier(ev) {
    var fichier = ev.target.files && ev.target.files[0];
    if (!fichier) return;
    var lecteur = new FileReader();
    lecteur.onload = function () {
      try {
        var d = JSON.parse(lecteur.result);
        if (!d || !Array.isArray(d.sessions)) throw new Error('format');
        if (!confirm('Remplacer les données actuelles par celles du fichier ?\n\n' +
              (d.sessions.length) + ' sorties, ' + ((d.contacts || []).length) + ' personnes.')) return;
        S = Object.assign(JSON.parse(JSON.stringify(PAR_DEFAUT)), d);
        S.profil = Object.assign({}, PAR_DEFAUT.profil, d.profil || {});
        sauver();
        appliquerTheme();
        ui.contactOuvert = null;
        aller('accueil');
        toast('Carnet restauré.');
      } catch (err) {
        toast('Ce fichier n’est pas une sauvegarde valide.');
      }
    };
    lecteur.readAsText(fichier);
    ev.target.value = '';
  }

  /* =====================================================================
     12. Thème
     ===================================================================== */
  function appliquerTheme() {
    var t = S.profil.theme || 'auto';
    /* Attribut distinct de celui de la page hôte, pour ne pas l'écraser. */
    if (t === 'auto') document.documentElement.removeAttribute('data-theme-carnet');
    else document.documentElement.setAttribute('data-theme-carnet', t);
  }

  /* =====================================================================
     13. Les évènements
     ===================================================================== */
  document.addEventListener('click', function (ev) {
    var cible = ev.target.closest('[data-action], [data-fermer], [data-forme]');
    if (!cible) return;

    /* Puces « forme de prédication » dans la fenêtre des sorties */
    if (cible.dataset.forme) {
      var id = cible.dataset.forme;
      var i = ui.formesChoisies.indexOf(id);
      if (i === -1) ui.formesChoisies.push(id); else ui.formesChoisies.splice(i, 1);
      cible.setAttribute('aria-pressed', i === -1);
      return;
    }

    if (cible.hasAttribute('data-fermer')) {
      var dlg = cible.closest('dialog');
      if (dlg) dlg.close('annuler');
      return;
    }

    var a = cible.dataset.action;

    if (a === 'nav') { ui.contactOuvert = null; aller(cible.dataset.vue); }

    else if (a === 'theme') {
      var ordre = ['auto', 'clair', 'sombre'];
      S.profil.theme = ordre[(ordre.indexOf(S.profil.theme || 'auto') + 1) % 3];
      sauver(); appliquerTheme();
      toast('Thème : ' + { auto: 'automatique', clair: 'clair', sombre: 'sombre' }[S.profil.theme]);
      if (ui.vue === 'reglages') rendreReglages();
    }
    else if (a === 'theme-choix') { S.profil.theme = cible.dataset.theme; sauver(); appliquerTheme(); rendreReglages(); }

    /* --- Chronomètre --- */
    else if (a === 'chrono-start') {
      S.chrono = { debut: new Date().toISOString() };
      sauver(); rendre();
      toast('Bon service ! Le compteur tourne.');
    }
    else if (a === 'chrono-annuler') {
      if (!confirm('Annuler cette sortie sans l’enregistrer ?')) return;
      S.chrono = null; sauver(); rendre();
    }
    else if (a === 'chrono-stop') {
      var debut = new Date(S.chrono.debut);
      var prefill = {
        date: iso(debut),
        debut: pad(debut.getHours()) + ':' + pad(debut.getMinutes()),
        fin: heureMaintenant()
      };
      S.chrono = null; sauver(); rendre();
      ouvrirSession(null, prefill);
    }

    /* --- Sorties --- */
    else if (a === 'session-nouvelle') ouvrirSession(null, null);
    else if (a === 'session-modifier') {
      ouvrirSession(S.sessions.filter(function (s) { return s.id === cible.dataset.id; })[0]);
    }
    else if (a === 'session-supprimer-modale') {
      var idS = $('#f-session').elements.id.value;
      if (!confirm('Supprimer cette sortie ?')) return;
      S.sessions = S.sessions.filter(function (s) { return s.id !== idS; });
      sauver(); $('#dlg-session').close('annuler'); rendre(); toast('Sortie supprimée.');
    }
    else if (a === 'jour') {
      ui.jourChoisi = cible.dataset.date;
      ouvrirSession(null, { date: cible.dataset.date });
    }
    else if (a === 'mois-journal') { ui.moisJournal = moisDecale(ui.moisJournal, Number(cible.dataset.pas)); rendreJournal(); }
    else if (a === 'mois-rapport') { ui.moisRapport = moisDecale(ui.moisRapport, Number(cible.dataset.pas)); rendreRapport(); }

    /* --- Personnes --- */
    else if (a === 'contact-nouveau') ouvrirContact(null);
    else if (a === 'contact-modifier') ouvrirContact(contactParId(cible.dataset.id));
    else if (a === 'contact-ouvrir') { ui.contactOuvert = cible.dataset.id; aller('personnes'); }
    else if (a === 'fiche-retour') { ui.contactOuvert = null; rendrePersonnes(); }
    else if (a === 'filtre') { ui.filtreStatut = cible.dataset.statut; rendrePersonnes(); }
    else if (a === 'contact-supprimer' || a === 'contact-supprimer-modale') {
      var idC = a === 'contact-supprimer' ? cible.dataset.id : $('#f-contact').elements.id.value;
      var c = contactParId(idC);
      var nbV = visitesDuContact(idC).length;
      if (!confirm('Supprimer ' + (c ? c.nom : 'cette personne') +
          (nbV ? ' et ses ' + nbV + ' visites' : '') + ' ?')) return;
      S.contacts = S.contacts.filter(function (x) { return x.id !== idC; });
      S.visites = S.visites.filter(function (v) { return v.contactId !== idC; });
      ui.contactOuvert = null;
      sauver();
      if (a === 'contact-supprimer-modale') $('#dlg-contact').close('annuler');
      rendrePersonnes(); toast('Personne supprimée.');
    }

    /* --- Visites --- */
    else if (a === 'visite-nouvelle') ouvrirVisite(null, cible.dataset.contact);
    else if (a === 'visite-modifier') {
      ouvrirVisite(S.visites.filter(function (v) { return v.id === cible.dataset.id; })[0]);
    }
    else if (a === 'visite-supprimer-modale') {
      var idV = $('#f-visite').elements.id.value;
      if (!confirm('Supprimer cette visite ?')) return;
      S.visites = S.visites.filter(function (v) { return v.id !== idV; });
      sauver(); $('#dlg-visite').close('annuler'); rendre(); toast('Visite supprimée.');
    }

    /* --- Rapport --- */
    else if (a === 'rapport-copier') {
      var txt = texteRapport(donneesRapport(ui.moisRapport));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast('Rapport copié.'); },
          function () { promptCopie(txt); });
      } else promptCopie(txt);
    }
    else if (a === 'rapport-imprimer') window.print();

    /* --- Réglages --- */
    else if (a === 'exporter') exporter();
    else if (a === 'importer') $('#fichier-import').click();
    else if (a === 'effacer') {
      if (!confirm('Effacer définitivement TOUTES les données de ce carnet ?')) return;
      if (!confirm('Dernière vérification : cette action est irréversible. Continuer ?')) return;
      S = JSON.parse(JSON.stringify(PAR_DEFAUT));
      sauver(); appliquerTheme(); ui.contactOuvert = null; aller('accueil');
      toast('Carnet remis à zéro.');
    }
  });

  function promptCopie(txt) {
    window.prompt('Copiez le texte ci-dessous :', txt);
  }

  /* --- Formulaire : une sortie --- */
  $('#f-session').addEventListener('submit', function () {
    var f = this;
    var donnees = {
      date: f.date.value,
      debut: f.debut.value,
      fin: f.fin.value,
      pause: Number(f.pause.value) || 0,
      formes: ui.formesChoisies.slice(),
      note: f.note.value.trim()
    };
    if (f.elements.id.value) {
      S.sessions = S.sessions.map(function (s) {
        return s.id === f.elements.id.value ? Object.assign({}, s, donnees) : s;
      });
    } else {
      donnees.id = uid();
      S.sessions.push(donnees);
    }
    sauver();
    rendre();
    toast(duree(minutesSession(donnees)) + ' enregistrées.');
  });

  ['debut', 'fin', 'pause'].forEach(function (n) {
    $('#f-session')[n].addEventListener('input', majApercuDuree);
  });

  /* --- Formulaire : une personne --- */
  $('#f-contact').addEventListener('submit', function () {
    var f = this;
    var donnees = {
      nom: f.nom.value.trim(),
      adresse: f.adresse.value.trim(),
      tel: f.tel.value.trim(),
      statut: f.statut.value,
      notes: f.notes.value.trim()
    };
    if (f.elements.id.value) {
      S.contacts = S.contacts.map(function (c) {
        return c.id === f.elements.id.value ? Object.assign({}, c, donnees) : c;
      });
    } else {
      donnees.id = uid();
      donnees.creeLe = aujourdhui();
      S.contacts.push(donnees);
      ui.contactOuvert = donnees.id;
      ui.vue = 'personnes';
    }
    sauver();
    aller('personnes');
    toast('Fiche enregistrée.');
  });

  /* --- Formulaire : une visite --- */
  $('#f-visite').addEventListener('submit', function () {
    var f = this;
    var donnees = {
      contactId: f.contactId.value,
      date: f.date.value,
      minutes: Number(f.minutes.value) || 0,
      sujet: f.sujet.value.trim(),
      publication: f.publication.value.trim(),
      question: f.question.value.trim(),
      prochaine: f.prochaine.value,
      prochaineHeure: f.prochaineHeure.value,
      notes: f.notes.value.trim()
    };
    if (f.elements.id.value) {
      S.visites = S.visites.map(function (v) {
        return v.id === f.elements.id.value ? Object.assign({}, v, donnees) : v;
      });
    } else {
      donnees.id = uid();
      S.visites.push(donnees);
      /* Une personne visitée une deuxième fois n'est plus une « première rencontre ». */
      var c = contactParId(donnees.contactId);
      if (c && c.statut === 'rencontre' && visitesDuContact(c.id).length > 1) c.statut = 'visite';
    }
    sauver();
    rendre();
    toast('Visite enregistrée.');
  });

  /* --- Fermeture des fenêtres : on redessine --- */
  $$('dialog').forEach(function (d) {
    d.addEventListener('close', function () { rendre(); });
  });

  /* =====================================================================
     14. Démarrage
     ===================================================================== */
  appliquerTheme();
  aller('accueil');
  setInterval(ticChrono, 1000);
  ticChrono();

  /* Le compteur reste juste même après avoir fermé l'onglet. */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { S = charger(); appliquerTheme(); rendre(); }
  });
})();
