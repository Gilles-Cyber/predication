/* =========================================================================
   Porte de l'ancienne version.

   Cette version garde tout sur l'appareil, sans compte : perdre le téléphone,
   c'est tout perdre. Elle n'est donc plus proposée : qui arrive ici est
   renvoyé vers le carnet en ligne, où l'on commence par se connecter ou créer
   un compte.

   Une seule exception : si cet appareil contient déjà des données de cette
   version, on donne un accès pour les récupérer (Réglages → sauvegarde) et les
   importer dans le nouveau carnet. Rien n'est effacé.
   ========================================================================= */
(function () {
  'use strict';

  var CLE = 'carnet-predication-v1';
  var porte = document.getElementById('porte');
  if (!porte) return;

  var sessions = 0, contacts = 0, visites = 0;
  try {
    var d = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (d) {
      sessions = (d.sessions || []).length;
      contacts = (d.contacts || []).length;
      visites = (d.visites || []).length;
    }
  } catch (err) { /* stockage illisible : on l'ignore */ }

  document.body.classList.add('porte-active');
  porte.hidden = false;

  var aDesDonnees = sessions + contacts + visites > 0;

  /* Ouverte directement (pas dans un cadre) et sans rien à récupérer :
     on va tout droit à la page de connexion du carnet en ligne. */
  if (!aDesDonnees && window.top === window) {
    window.location.replace(porte.querySelector('a').href);
    return;
  }

  if (!aDesDonnees) return;

  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
  document.getElementById('porte-compte').textContent =
    pluriel(sessions, 'sortie') + ', ' + pluriel(contacts, 'personne') + ', ' + pluriel(visites, 'visite');
  document.getElementById('porte-donnees').hidden = false;

  document.getElementById('porte-recuperer').addEventListener('click', function () {
    document.body.classList.remove('porte-active');
    porte.hidden = true;
    document.getElementById('bandeau-ancienne').hidden = false;
  });
})();
