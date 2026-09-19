# Carnet de prédication — ancienne version (sans compte)

> **Cette version n'est plus proposée.** Le carnet actuel est dans le dossier
> [`carnet/`](carnet/README.md) : il demande de se connecter ou de créer un compte
> avant tout usage, et sauvegarde tout en ligne (rien n'est perdu si on perd son
> téléphone). Adresse : <https://carnet-nine-blond.vercel.app/>
>
> Ouvrir cette ancienne page affiche maintenant un écran qui renvoie vers le carnet
> en ligne (voir « La porte » plus bas). Elle reste dans le dépôt pour l'histoire et
> pour permettre à qui aurait déjà des données dedans de les récupérer.

Petite application pour noter son activité de prédication : les heures, les jours
de service, et les personnes rencontrées en route.

Elle fonctionnait **sans connexion Internet et sans compte**. Tout ce qui était saisi
restait sur l'appareil, dans la mémoire du navigateur. Rien n'était envoyé nulle part.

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

## La porte (ancienne version retirée)

Cette page a aussi été publiée comme Artifact
(<https://claude.ai/artifact/63A2tpx8HFxG3eUwaZz6pi>). **Ne plus partager ce lien** :
donnez plutôt <https://carnet-nine-blond.vercel.app/>, qui commence par la connexion
ou l'inscription.

Pour éviter qu'on s'en serve sans compte, la page affiche désormais une « porte »
(`assets/porte.js` et `assets/porte.css`) :

- **aucune donnée sur l'appareil** : écran « Cette version n'est plus utilisée » et
  bouton vers le carnet en ligne ; l'ancienne application reste cachée ;
- **des données existent déjà** (clé `carnet-predication-v1`) : l'écran propose en plus
  « Récupérer mes anciennes données », qui rouvre l'ancienne application avec un
  bandeau expliquant la marche à suivre — Réglages → *Enregistrer une sauvegarde*,
  puis dans le nouveau carnet Réglages → *Importer un fichier*. Rien n'est effacé.

Pour regénérer la version publiable après une modification du projet :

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
assets/porte.js, .css    l'écran qui renvoie vers le carnet en ligne
icone.svg                l'icône de l'application
manifest.webmanifest     permet l'installation sur le téléphone
build-artefact.py        assemble la version en ligne (un seul fichier)
artefact/carnet.html     le fichier publié, regénéré par le script
```

Pas de bibliothèque externe, pas d'étape de compilation : trois fichiers qui
s'ouvrent tels quels.
