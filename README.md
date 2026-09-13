# Carnet de prédication

Petite application pour noter son activité de prédication : les heures, les jours
de service, et les personnes rencontrées en route.

Elle fonctionne **sans connexion Internet et sans compte**. Tout ce qui est saisi
reste sur l'appareil, dans la mémoire du navigateur. Rien n'est envoyé nulle part.

---

## Ce qu'elle sait faire

**Accueil**
- Un chronomètre : on appuie sur *Commencer* en partant, sur *Terminer* en rentrant.
  L'heure de début et de fin est remplie toute seule. Le compteur continue même si
  on ferme le téléphone.
- La progression du mois par rapport à l'objectif (30 h pour un pionnier auxiliaire,
  50 h pour un pionnier permanent, ou un objectif personnel).
- **À revoir** : la liste des personnes chez qui il faut repasser, avec le rappel de
  la question restée en suspens.

**Journal**
- Un calendrier du mois où les jours de prédication sont cochés, avec le temps fait
  chaque jour. Appuyer sur une case ajoute une sortie à cette date.
- Chaque sortie : date, heure de début, heure de fin, pause éventuelle, forme de
  prédication (porte-à-porte, témoignage public, informel, lettres, téléphone…) et
  une note libre.

**Personnes**
- La fiche de chaque personne rencontrée : nom, adresse, téléphone, situation
  (première rencontre / nouvelle visite / cours biblique / en pause).
- L'historique complet des visites : le sujet abordé, la publication laissée, la
  question laissée en suspens, la date du prochain passage et un compte rendu libre.
- Une recherche qui cherche aussi dans les sujets discutés — pratique pour retrouver
  « la dame à qui j'ai parlé de la résurrection ».

**Rapport**
- Le rapport mensuel prêt à remettre : participation au ministère, nombre de cours
  bibliques, heures. Les chiffres sont calculés depuis le journal et restent
  corrigeables à la main.
- Bouton *Copier le texte* (pour l'envoyer par message) et *Imprimer / PDF*.
- Le bilan de l'année de service (1er septembre → 31 août), mois par mois.

**Réglages**
- Nom, situation dans le service, objectif d'heures.
- Sauvegarde dans un fichier, et restauration de ce fichier.
- Thème clair, sombre ou automatique.

---

## La version en ligne

La page est publiée ici :

<https://claude.ai/code/artifact/28cabf56-0e2c-45af-acd8-dad6cc15250b>

Elle est **privée par défaut**. Pour que votre ami puisse l’ouvrir, il faut la
partager depuis le menu de partage de la page.

Sur son téléphone : ouvrir le lien, puis **Ajouter à l’écran d’accueil**.
Ce qu’il saisit est enregistré dans le navigateur de **son** appareil, sous
l’adresse de cette page : personne d’autre ne le voit, pas même vous.
Les mises à jour de la page ne l’effacent pas.

Pour regénérer cette version après une modification du projet :

```bash
python build-artefact.py
```

---

## Comment s'en servir

### Sur l'ordinateur
Ouvrir le fichier `index.html` (double-clic).

### Sur le téléphone — la façon la plus simple
Mettre le dossier sur un hébergement statique gratuit, puis ouvrir l'adresse dans
le navigateur du téléphone et faire **« Ajouter à l'écran d'accueil »**. L'application
s'installe alors comme une vraie application, avec son icône, et fonctionne hors ligne.

### Pour tester en local
```bash
python -m http.server 8765
```
puis ouvrir <http://localhost:8765>.

---

## Important : la sauvegarde

Les données sont rangées dans le navigateur de l'appareil. Elles survivent à la
fermeture de l'application et au redémarrage du téléphone, mais elles **disparaissent
si on vide les données du navigateur** ou si on change de téléphone.

Le réflexe à prendre : une fois par mois, après avoir remis le rapport, aller dans
**Réglages → Enregistrer une sauvegarde**. Le fichier obtenu (`carnet-predication-AAAA-MM-JJ.json`)
peut être gardé dans le cloud ou envoyé par mail. **Restaurer un fichier** remet tout
en place sur n'importe quel appareil.

---

## Les fichiers

```
index.html               la page et les fenêtres de saisie
assets/styles.css        l'apparence (thème clair et sombre, impression)
assets/app.js            toute la logique et les calculs
icone.svg                l'icône de l'application
manifest.webmanifest     permet l'installation sur le téléphone
build-artefact.py        assemble la version en ligne (un seul fichier)
artefact/carnet.html     le fichier publié, regénéré par le script
```

Pas de bibliothèque externe, pas d'étape de compilation : trois fichiers qui
s'ouvrent tels quels.
