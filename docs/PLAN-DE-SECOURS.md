# Plan de secours — Gestion Loc SCI

Ce document explique comment garder l'application utilisable sur le long
terme, et quoi faire si l'un des services dont elle dépend pose problème.
Il est écrit pour être suivi sans connaissance technique particulière.

## 1. De quoi dépend l'application

| Élément | Rôle | Compte concerné |
|---|---|---|
| **GitHub** (dépôt `TG24130/gestion-loc-sci`) | Conserve le code de l'application | Compte GitHub de Thierry |
| **GitHub Pages** | Met l'application en ligne : https://tg24130.github.io/gestion-loc-sci/ | Même compte GitHub |
| **Firebase** (projet `gestion-loc-sci`, Google) | Connexion, synchronisation des données entre appareils, stockage des justificatifs | Compte Google de Thierry |
| **Firebase** (projet `gestion-loc-sci-test`) | Projet de test, données jetables | Même compte Google |
| **Navigateur** (Chrome / Edge sur PC, Safari sur iPhone) | Fait tourner l'application et garde une copie locale des données | — |

Copie locale du code sur le PC : `C:\Users\greni\Desktop\Quittance-Facile\webapp`.

Ce qui joue en faveur de la durée :

- l'application est un simple dossier de fichiers (HTML, CSS, JavaScript),
  sans compilation ni framework : elle peut être hébergée n'importe où ;
- les bibliothèques (PDF, zip, Firebase) sont copiées dans le dossier
  `js/vendor` : aucune dépendance à un site externe ;
- l'export `.zip` contient toutes les données en clair (`donnees.json`) et les
  justificatifs dans leur format d'origine : rien n'est prisonnier de
  l'application.

## 2. Les habitudes à garder

### Chaque mois : exporter les données

1. Dans l'application, menu de gauche, en bas : **Exporter mes données (.zip)**.
2. Ranger l'archive **hors de l'application** : coffre Cryptomator, disque
   externe, ou les deux.
3. Garder au moins les 12 dernières archives.

Le tableau de bord affiche un rappel orange quand le dernier export date de
plus de 30 jours. La date du dernier export est partagée entre le PC et
l'iPhone.

C'est la protection la plus importante : avec la dernière archive, tout peut
être reconstruit, même si Firebase, GitHub et l'application disparaissaient.

### Chaque mois aussi : garder les PDF envoyés

Conserver les PDF des quittances, relances, mises en demeure et courriers
réellement envoyés aux locataires (pièces pouvant avoir une valeur juridique).
L'application garde un historique, mais une copie des PDF hors de
l'application est plus sûre.

### Une fois par an (en janvier par exemple) : contrôle complet

1. **Tester une restauration** de la dernière archive sur le projet de test
   (voir partie 4). Une sauvegarde jamais testée n'est pas une garantie.
2. **Générer une quittance et un courrier** dans l'application pour vérifier
   que tout fonctionne, côté SCI et côté St Simon Perso.
3. **Ouvrir la console Firebase** (https://console.firebase.google.com),
   projet `gestion-loc-sci`, rubrique *Utilisation et facturation* : vérifier
   que l'utilisation reste dans les limites gratuites et lire les éventuels
   messages de Google sur des changements d'offre.
4. **Vérifier les accès** : mot de passe Google et GitHub toujours valides,
   double authentification active, identifiants rangés dans KeePassXC.
5. **Vérifier la réglementation** : mentions obligatoires des quittances,
   indice de révision des loyers, règles de régularisation des charges.
   Si un texte a changé, les modèles de courrier doivent être mis à jour.

## 3. Que faire si…

### …l'iPhone ou le PC a perdu ses données

Réinstaller l'application depuis https://tg24130.github.io/gestion-loc-sci/
(sur iPhone : Safari, bouton Partager, *Sur l'écran d'accueil*), puis se
connecter. Les données reviennent depuis Firebase en quelques instants.

Si elles ne reviennent pas : menu de gauche, **Importer des données**, puis
choisir la dernière archive `.zip`.

Attention sur iPhone : supprimer l'icône de l'application efface ses données
locales. Toujours exporter avant de la supprimer.

### …le site ne s'affiche plus (problème GitHub Pages)

1. Vérifier l'état de GitHub : https://www.githubstatus.com.
2. Dans le dépôt GitHub, onglet *Actions* : si le dernier « Déploiement
   GitHub Pages » est en échec, le relancer (*Re-run jobs*). Un échec
   ponctuel arrive (constaté le 27/11/2026) et se règle souvent ainsi.
3. Pendant ce temps, l'application déjà installée continue de s'ouvrir
   grâce à sa copie en cache.

Si GitHub Pages devait fermer définitivement, l'application peut être mise en
ligne ailleurs (Netlify, Cloudflare Pages, etc.) en y déposant le dossier
`webapp`. Deux réglages sont alors **indispensables** :

- dans `js/firebaseInit.js`, la constante `IS_TEST_ENV` reconnaît la
  production par l'adresse `tg24130.github.io/gestion-loc-sci/`. Sur une autre
  adresse, l'application se connecterait au **projet de test**. Il faut
  ajouter la nouvelle adresse dans cette condition ;
- dans la console Firebase, projet `gestion-loc-sci`, *Authentication* →
  *Paramètres* → *Domaines autorisés* : ajouter la nouvelle adresse, sinon la
  connexion est refusée.

### …Firebase change son offre ou devient payant

Les données ne disparaissent pas du jour au lendemain : Google prévient à
l'avance (e-mail, messages dans la console). Options :

1. **Rester sur Firebase** en passant à l'offre à l'usage (*Blaze*), avec une
   **alerte de budget** à quelques euros par mois. Le volume de la SCI est
   très faible : le coût resterait vraisemblablement nul ou de quelques
   centimes, mais il faut le vérifier au moment du changement.
2. **Changer de projet Firebase** : créer un nouveau projet, remplacer la
   configuration dans `js/firebaseInit.js`, déployer, puis importer la
   dernière archive `.zip`.
3. **Se passer du cloud** en dernier recours : l'application fonctionne aussi
   avec ses seules données locales, mais sans synchronisation entre le PC et
   l'iPhone. Exporter alors encore plus régulièrement.

### …l'accès au compte Google ou GitHub est perdu

Utiliser la procédure de récupération du service (e-mail ou téléphone de
secours, codes de récupération de la double authentification). Garder ces
codes dans KeePassXC. Tant que l'archive `.zip` existe, les données ne sont
pas perdues : seules les mises à jour de l'application sont bloquées.

## 4. Tester une restauration sans toucher aux vraies données

Le projet de test (`gestion-loc-sci-test`) est utilisé automatiquement dès que
l'application ne tourne **pas** à l'adresse de production. En la lançant sur
le PC, on travaille donc sur des données jetables.

1. Ouvrir un terminal et lancer :
   `python -m http.server 5173 --directory C:\Users\greni\Desktop\Quittance-Facile\webapp`
2. Ouvrir http://localhost:5173 dans le navigateur. Un bandeau orange
   « PROJET DE TEST » confirme qu'on n'est pas en production.
3. Se connecter avec le compte du projet de test.
4. Menu de gauche : **Importer des données**, choisir la dernière archive.
5. Vérifier : biens, locataires, historique, quelques justificatifs, côté SCI
   et côté St Simon Perso. Générer une quittance.
6. Fermer le navigateur et arrêter le serveur (Ctrl + C dans le terminal).

## 5. Récapitulatif

| Quand | Quoi |
|---|---|
| Chaque mois | Exporter les données et ranger l'archive hors de l'application ; garder les PDF envoyés |
| Chaque année | Tester une restauration, vérifier quotas Firebase, accès et réglementation |
| En cas de problème | Partie 3 de ce document ; en dernier recours, la dernière archive `.zip` suffit à tout reconstruire |
