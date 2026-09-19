# Carnet de prédication — version React + Supabase

Les heures de prédication, les jours de service et les personnes rencontrées,
enregistrés côté serveur : on retrouve son carnet sur tous ses appareils, et
rien n'est perdu si le téléphone est effacé.

**Chacun ne voit que son propre carnet.** Les règles de sécurité sont posées
dans la base elle-même : même en trafiquant l'application, un compte ne peut
pas lire les données d'un autre.

---

## Mise en route

### 1. Créer les tables

Dans Supabase : **SQL Editor → New query**, coller tout le contenu de
[`supabase/schema.sql`](supabase/schema.sql), puis **Run**.

Le script est ré-exécutable sans dommage : il crée cinq tables (`profils`,
`sorties`, `personnes`, `visites`, `rapports`), leurs index, les déclencheurs
d'horodatage, et surtout les politiques d'accès ligne à ligne.

Puis, dans une nouvelle requête, coller et exécuter
[`supabase/002_admin_et_rappels.sql`](supabase/002_admin_et_rappels.sql) : il
ajoute le rôle admin et les tables nécessaires aux rappels de visite (section
suivante). Lui aussi est ré-exécutable sans dommage.

### 2. Brancher l'application

Dans Supabase : **Project Settings → API**. Copier les deux valeurs dans un
fichier `.env.local` à la racine de ce dossier (voir `.env.example`) :

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

La clé `anon` est faite pour être publiée dans une application web : ce sont
les règles des tables qui protègent les données. **Ne jamais mettre ici la clé
`service_role`** — celle-là contourne toutes les protections.

### 3. Lancer

```bash
npm install
npm run dev
```

---

## Mise en ligne (Vercel)

Le dépôt contient aussi l'ancienne version à sa racine ; `vercel.json` (à la racine)
dit à Vercel de construire **ce dossier** (`carnet/`) et de ne publier que
`carnet/dist`, quel que soit le « Root Directory » du projet. Sans ça, Vercel
publierait la racine telle quelle : l'ancienne app, et tous les fichiers du dépôt.

Dans **Vercel → Settings → Environment Variables**, définir (puis redéployer) :

| Variable | Rôle |
|---|---|
| `VITE_SUPABASE_URL` | adresse du projet Supabase (obligatoire) |
| `VITE_SUPABASE_ANON_KEY` | clé `anon` publique (obligatoire) |
| `VITE_VAPID_PUBLIC_KEY` | active les rappels de visite (facultatif) |

Les valeurs sont dans `.env.local` (et `supabase/vapid-cles.local.txt` pour la clé
de rappels). Elles sont lues **à la construction** : les changer demande un
nouveau déploiement. Sans les deux premières, le site affiche « Il manque la clé
du coffre ».

---

## Ce qui se passe sans réseau

On note ses heures en prédication, parfois sans connexion. L'application ne
bloque pas :

- **l'application s'ouvre sans réseau** : dès la première visite, la page et
  ses fichiers sont mis en réserve par le service worker (`public/sw.js`) ;
- **même connecté depuis longtemps** : le jeton de connexion expire au bout
  d'une heure et ne se renouvelle qu'avec du réseau. Sans lui, le carnet
  s'ouvre quand même sur les données gardées sur l'appareil, et la vraie
  session reprend toute seule au retour de la connexion ;
- l'écran se met à jour immédiatement, l'envoi au serveur suit ;
- chaque modification est d'abord écrite dans une file sur l'appareil, puis
  envoyée : même si l'application se ferme en plein envoi, rien n'est perdu ;
- la file part dans l'ordre (une fiche avant ses visites), dès que le réseau
  revient, au retour sur l'application, ou par une nouvelle tentative toutes
  les 20 secondes tant qu'il reste quelque chose en attente ;
- un bandeau indique combien de modifications attendent encore, et un message
  confirme l'envoi quand la connexion revient ;
- au démarrage, le dernier état connu s'affiche tout de suite, avant même la
  réponse du serveur.

Chaque écriture porte un identifiant choisi par l'application, donc la rejouer
ne crée jamais de doublon.

Seul l'onglet **Compagnon** a besoin du réseau (c'est un tableau partagé entre
comptes) ; il l'indique clairement.

---

## Le chrono : pause et départ sans fin

- **Pause / Reprendre** sur le chrono de l'accueil : le compteur se fige
  pendant la pause. En terminant la sortie, le total des pauses est reporté
  dans le champ « pause » (la durée retenue est celle que le compteur
  affichait). Terminer *pendant* une pause arrête la sortie là où la pause a
  commencé.
- **Départ sans heure de fin** : dans « Saisir à la main », laisser l'heure de
  fin vide note la sortie « en cours » à l'heure de début choisie. On la
  termine plus tard depuis l'accueil, en choisissant l'heure de fin.

- **Notes prises porte après porte** : pendant une sortie, la zone « Noter à
  cette porte » du chrono garde chaque note avec son heure. En terminant, elles
  sont reprises, dans l'ordre, dans la note de la sortie. Elles restent sur
  l'appareil (donc utilisables sans réseau) et sont rattachées à la sortie en
  cours. Fermer la fenêtre de fin sans enregistrer ne vide ni le chrono ni les
  notes.

- **Nouvelle personne, à la porte** : le bouton « Nouvelle personne » de la zone
  de notes ouvre la fiche avec le statut « Nouvelle visite » déjà choisi, sans
  quitter l'écran du chrono. La section **Revenir la voir** (« Demain », « Dans
  1 semaine » ou une date, et une heure facultative) note la rencontre comme
  première visite portant ce prochain passage : la personne apparaît dans
  « À revoir » et le rappel s'y rattache. La rencontre s'ajoute aussi aux notes
  de la sortie. Cette première visite compte parmi les « visites notées ».

La pause s'appuie sur deux colonnes du profil : à créer une fois dans
Supabase avec [`supabase/005_chrono_pause.sql`](supabase/005_chrono_pause.sql)
(à lancer **avant** de mettre l'application en ligne ; sans elle, seul le
bouton Pause affiche une erreur, le reste fonctionne).

---

## Le rôle admin

Un admin voit la liste des comptes inscrits (adresse e-mail, nom, date
d'inscription) dans **Réglages → Administration** — jamais le contenu de leur
carnet : ni leurs heures, ni les personnes qu'ils ont notées, ni les sujets
abordés. La fonction SQL `lister_comptes()` le garantit côté serveur, pas
seulement dans l'écran : il n'existe aucun moyen, même en modifiant
l'application, d'aller lire le carnet de quelqu'un d'autre par ce biais.

Pour vous nommer administrateur (une fois connecté au moins une fois, pour
que votre profil existe) : dans SQL Editor,

```sql
update public.profils set is_admin = true
where id = (select id from auth.users where email = 'votre@adresse.com');
```

---

## Les rappels de visite

Une notification arrive sur le téléphone avant chaque visite dont la date (et
si possible l'heure) a été notée — même l'application fermée, comme un SMS :
*« Dimanche à 15h00, chez Joëlle. »* Sans heure précisée, le rappel arrive le
matin même. Chacun active ça pour soi dans **Réglages → Rappels de visite** ;
rien n'est envoyé tant que ce n'est pas activé.

C'est la pièce la plus lourde à mettre en place, parce que la notification
doit partir même quand personne n'a l'application ouverte — il faut donc un
petit programme séparé, hébergé par Supabase, réveillé toutes les 5 minutes.

**Où on l'active :** le rappel se règle dans la fenêtre « Noter une visite »,
section **Prochain rendez-vous** (date, heure), qui montre aussi l'état des
rappels sur l'appareil avec un bouton « Activer les rappels ». L'accueil
(carte « À revoir ») et Réglages affichent le même état. Tant que la clé
`VITE_VAPID_PUBLIC_KEY` n'est pas fournie au déploiement (voir plus bas), ces
écrans le disent clairement au lieu de proposer un rappel qui ne partira pas.

**Comment ça marche :** le navigateur crée un « abonnement » push (une adresse
à laquelle on peut lui envoyer des messages chiffrés, même hors ligne) et le
carnet le range dans la table `push_subscriptions`. Une fonction Supabase
(`envoyer-rappels`), réveillée toutes les 5 minutes par une tâche planifiée,
regarde les visites dont l'heure approche et envoie la notification —
chiffrée pour que seul l'appareil du destinataire puisse la lire, personne
d'autre, pas même Supabase entre les deux (norme RFC 8291, la même que
Chrome ou Firefox utilisent pour tout site web qui fait ça).

**Mise en route (à faire une seule fois) :**

1. Les clés se trouvent dans `supabase/vapid-cles.local.txt` (généré à part,
   jamais commité). Copier la clé publique dans `.env.local` :
   ```
   VITE_VAPID_PUBLIC_KEY=...
   ```
2. Installer la [CLI Supabase](https://supabase.com/docs/guides/cli), puis
   lier ce dossier à votre projet et définir les secrets :
   ```bash
   supabase login
   supabase link --project-ref <votre-projet>
   supabase secrets set VAPID_PRIVATE_JWK='...'   # voir vapid-cles.local.txt
   supabase secrets set VAPID_SUJET='mailto:vous@exemple.com'
   supabase secrets set RAPPELS_SECRET='<une-longue-chaine-au-choix>'
   supabase secrets set RAPPEL_FUSEAU='Europe/Paris'   # le fuseau de la personne qui prêche
   ```
3. Déployer la fonction :
   ```bash
   supabase functions deploy envoyer-rappels --no-verify-jwt
   ```
4. Dans SQL Editor, exécuter le bloc « 4. Tâche planifiée » resté en
   commentaire à la fin de `002_admin_et_rappels.sql`, en remplaçant l'URL du
   projet et `RAPPELS_SECRET` par vos propres valeurs.

**Ce qui n'a pas pu être testé en conditions réelles** — faute de pouvoir
envoyer une vraie notification depuis cet environnement de travail :
l'algorithme de chiffrement lui-même a été vérifié isolément (chiffré puis
déchiffré avec succès, signature VAPID contrôlée), mais jamais contre un vrai
service de push (Google, Mozilla, Apple). À surveiller au premier envoi réel
— les journaux de la fonction (`supabase functions logs envoyer-rappels`)
diront si un envoi est refusé.

**Sur iPhone/iPad :** les notifications web exigent d'abord d'ajouter la page
à l'écran d'accueil (Safari → Partager → Sur l'écran d'accueil), puis de
rouvrir l'application depuis cette icône — Safari seul ne les permet pas.
L'écran des réglages le rappelle automatiquement sur ces appareils.

---

## Installer l'application (PWA)

Le carnet s'installe sur l'écran d'accueil comme une vraie application : ouverture
en un appui, plein écran, utilisable sans réseau (et rappels sur iPhone).

- **Une invitation** apparaît en haut de l'accueil tant que l'application n'est
  pas installée (« Installer » / « Plus tard » ; « Plus tard » la fait taire 14
  jours). Elle se cache pendant une sortie. Selon l'appareil, elle propose le
  bouton d'installation (Chrome, Edge, Samsung Internet) ou explique quoi faire
  (Safari sur iPhone/iPad : Partager → Sur l'écran d'accueil).
- **Réglages n'a pas de bouton d'installation** : quand l'application est ouverte
  comme application installée, une simple mention « Installée sur cet appareil »
  s'y affiche, rien d'autre.
- **Piège fréquent** : un lien ouvert depuis WhatsApp, Facebook, etc. s'ouvre dans
  le navigateur intégré de cette application, qui ne sait pas installer. L'app le
  détecte et demande d'ouvrir le lien dans Chrome.

Code : `src/lib/installation.ts` (l'événement du navigateur, l'état) et
`src/composants/Installation.tsx` (l'invitation et la mention).

---

## Reprendre les données de l'ancien carnet

La version précédente enregistrait tout dans le navigateur. Sa sauvegarde se
récupère ici : **Réglages → Importer un fichier**. Les identifiants courts de
l'ancien format sont convertis, et les visites restent rattachées aux bonnes
personnes.

---

## Organisation du code

```
supabase/schema.sql                   tables, index, règles d'accès
supabase/002_admin_et_rappels.sql     rôle admin, abonnements push, tâche planifiée
supabase/functions/envoyer-rappels/   la fonction qui envoie les notifications
supabase/vapid-cles.local.txt         les clés de chiffrement (jamais commité)
src/lib/dates.ts           dates et durées en français (fonctions pures)
src/lib/calculs.ts         totaux, année de service, chiffres du rapport
src/lib/constantes.ts      le vocabulaire : formes de prédication, statuts…
src/lib/supabase.ts        le client, et l'écran affiché si la config manque
src/donnees/CarnetContext  l'état du carnet et sa synchronisation
src/donnees/horsLigne.ts   miroir local et file d'attente des écritures
src/notifications/rappels.ts  activation des notifications sur cet appareil
public/sw.js               reçoit et affiche les notifications
src/composants/            l'ossature, les briques d'affichage, la connexion
src/vues/                  Accueil, Journal, Personnes, Rapport, Réglages
src/modales/               les trois fenêtres de saisie
src/styles.css             l'apparence, thème clair et sombre, impression
```

Les calculs (durées, totaux mensuels, année de service septembre → août) sont
des fonctions pures, sans réseau ni affichage : ce sont elles qu'il faut lire
en premier pour comprendre le carnet.

---

## Année de service

Du **1er septembre au 31 août**. Le bilan annuel et les moyennes suivent ce
découpage, pas l'année civile.
