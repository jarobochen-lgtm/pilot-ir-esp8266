# Manuel d'utilisation — IR Pilot / IR Studio

L'application sert à contrôler des appareils infrarouges (TV, audio, décodeur,
climatisation) par l'intermédiaire d'un ou de plusieurs modules ESP8266.

## 1. Deux modes de fonctionnement

- **IR Pilot** (affichage simple pour téléphone) — onglets : Télécommande,
  Apprentissage IR, Paramètres.
- **IR Studio** (affichage complet) — en plus : Mode AP, Code ESP8266
  (générateur de fichier `.ino`) et Simulateur PWA.

Vous trouverez le sélecteur de mode dans **Paramètres / Mode AP**
(Basculer vers l'affichage : Télécommande seule / Ouvrir le mode avancé).
L'icône lune/soleil dans la barre supérieure active ou désactive le mode nuit.

## 2. Premier démarrage et connexion à l'ESP8266

1. Dans l'onglet **Code ESP8266** (en mode Studio), configurez les broches et
   générez le fichier `.ino` prêt à l'emploi, puis téléversez-le sur le module
   ESP8266.
2. Cliquez sur le bouton **Se connecter à l'ESP** (coin supérieur droit).
3. Choisissez le mode :
   - **Aperçu / simulateur** — test de la disposition sans matériel.
   - **Matériel** — saisissez l'adresse par défaut de l'ESP8266 (par ex.
     `http://192.168.4.1`, `http://ir-pilot.local` ou l'adresse attribuée par
     le routeur domestique `http://192.168.x.x`), testez-la et enregistrez-la.

La mise à jour du logiciel de la carte sans câble USB se fait par l'adresse
`/update` sur le réseau local (OTA).

> **Important :** un navigateur ouvert via `https://` peut bloquer les
> connexions vers les adresses locales `http://192.168.x.x`. Pour un contrôle
> réel, utilisez l'application APK ou une adresse HTTP locale.

## 3. Pièces (plusieurs modules ESP8266)

Chaque pièce possède son propre module ESP8266 et une seule adresse IP commune
pour toutes les télécommandes de cette pièce (par ex. la TV, le décodeur et le
home cinéma du Salon utilisent le même ESP8266).

- **Où les gérer :** cliquez sur **Pièces / Pièces / ESP** au-dessus de la
  liste des télécommandes ou allez dans **Paramètres / Mode AP → Pièces et
  modules ESP8266**.
- **Modification d'une pièce** (icône crayon) : vous pouvez changer son nom
  (il est automatiquement mis à jour sur toutes les télécommandes de cette
  pièce) et saisir votre propre adresse IP / mDNS. Un champ vide signifie que
  l'adresse par défaut est utilisée.
- **Bouton Tester :** envoie une vraie requête HTTP à l'ESP8266 de la pièce
  concernée (ne fonctionne pas dans le simulateur seul, sans carte connectée).
- **Ajout / suppression :** sous la liste, vous pouvez ajouter une nouvelle
  pièce ; la suppression de l'entrée d'une pièce ne supprime pas les
  télécommandes elles-mêmes.

## 4. Gestion des télécommandes et modification de la disposition

- **Déplacement d'une télécommande vers une autre pièce :** sélectionnez la
  télécommande → **Modifier** → **Nom et description** → changez le champ
  **Pièce** (par ex. d'Import à Chambre 2) → **Enregistrer** → **Terminé**.
- **Nouvelle télécommande :** bouton **Ajouter / Ajouter nouveau** (choix d'un
  modèle TV, audio, décodeur, climatisation ou vide).
- **Modification des boutons :** cliquez sur **Modifier** sur le boîtier de la
  télécommande — vous pouvez changer les noms, les couleurs, les tailles,
  l'ordre, les protocoles/codes IR, ajouter et supprimer des boutons, dupliquer
  la télécommande ou réinitialiser la disposition par défaut.
- **Ordre des télécommandes :** les flèches à côté du bouton de modification /
  dans la liste des télécommandes de Studio.
- **Verrouillage de l'édition (mode membre du foyer) :** dans les Paramètres,
  activez **Verrouillage de l'édition** pour masquer les boutons Modifier /
  Apprentissage IR. Un bouton **Verrouillé** apparaîtra sur la télécommande,
  permettant de déverrouiller temporairement l'édition.
- **Favoris (barre d'accès rapide) :** en mode édition, marquez les boutons
  importants d'une étoile — ils apparaîtront dans la barre supérieure,
  indépendamment de la télécommande sélectionnée.
- **Raccourcis clavier (sur ordinateur) :**

  | Touche | Action |
  |---|---|
  | Flèches | Navigation |
  | Entrée / Espace | OK / Lecture |
  | `+` / `-` | Volume |
  | `M` | Sourdine |
  | Échap / Retour arrière | Retour |
  | `P` | Power |

## 5. Apprentissage des codes IR depuis la télécommande d'origine

Il fonctionne de deux manières (en mode matériel, avec un récepteur
TSOP4838 / VS1838B sur l'ESP8266) :

- **Directement sur la télécommande :** cliquez sur **Apprentissage IR** sur le
  boîtier de la télécommande → dirigez la télécommande d'origine vers le
  récepteur de l'ESP8266 et appuyez sur un bouton → après la réception du code,
  cliquez sur le bouton à l'écran pour écraser son signal.
- **Onglet Apprentissage IR :**
  1. Sélectionnez l'appareil cible (l'écoute démarre automatiquement sur
     l'ESP8266 de la pièce de cet appareil).
  2. Cliquez sur **Commencer l'écoute** ou collez un code Pronto HEX prêt à
     l'emploi et cliquez sur **Décoder Pronto HEX**.
  3. Vous verrez le protocole, le code HEX, le graphique des impulsions RAW et
     l'évaluation de la stabilité de la trame.
  4. Enregistrez le code comme nouveau bouton ou écrasez un bouton existant.

## 6. Macros et minuterie de sommeil

Sous le boîtier de la télécommande, vous trouverez les boutons :

- **Macros** — création de séquences de plusieurs boutons (même de
  télécommandes différentes) avec un délai réglable entre les étapes. Si toutes
  les étapes sont dans la même pièce, la macro s'exécute en une seule requête
  sur l'ESP8266. Une macro peut être épinglée comme bouton sur la télécommande.
- **Minuterie de sommeil** — elle compte le temps du côté de l'ESP8266 (elle
  fonctionne même après la fermeture du téléphone) et envoie le signal choisi
  (par ex. l'extinction de la TV). Vous pouvez épingler sur la télécommande un
  bouton prêt à l'emploi **Sommeil X min** ainsi que **Annuler le sommeil**.

## 7. Import, export et bases de télécommandes en ligne

- **Import depuis une base en ligne (Flipper-IRDB / GitHub) :** cliquez sur
  **Base** à côté du bouton d'import (ou sur **Télécharger depuis la base en
  ligne** dans les Paramètres). Vous pouvez rechercher des télécommandes,
  filtrer les catégories, prévisualiser les codes IR individuels et choisir :
  - l'import comme nouvelle télécommande, ou
  - l'ajout des codes sélectionnés à la télécommande actuellement sélectionnée.
- **Adresses de bases personnalisées :** dans **Paramètres / Mode AP → Bases de
  télécommandes IR (en ligne)**, vous pouvez ajouter vos propres liens vers des
  dépôts GitHub (y compris des sous-dossiers précis) ou vers des fichiers
  `.ir` / `.json` directs. La limite de l'API GitHub sans connexion est
  d'environ 60 requêtes/h ; les listes de fichiers sont mises en mémoire pendant
  10 minutes.
- **Fichiers locaux et sauvegarde :** dans les Paramètres, vous pouvez exporter /
  importer une télécommande individuelle (JSON ou Flipper Zero `.ir`), une
  sauvegarde complète (télécommandes, pièces, macros, favoris, bases,
  paramètres) ou un fichier de télécommande hors ligne autonome (HTML).

## 8. Options utiles dans les Paramètres

- **Vibrations (haptique)** — vibration lors de l'envoi et de la réception d'un
  code IR (avec un bouton Tester).
- **Mode nuit (Dark Mode)** — thème sombre.
- **Verrouillage de l'édition** — protection contre une modification
  accidentelle de la disposition.
- **Maintien de l'écran allumé (Wake Lock)** — l'écran ne s'éteint pas pendant
  l'utilisation de la télécommande (lorsque le navigateur le prend en charge).

- **Langues de l'interface (8)** — polonais, anglais (EN), allemand (DE),
  français (FR), ukrainien (UKR), espagnol (ES), portugais (PT) et italien
  (IT). La langue est détectée automatiquement et peut aussi être choisie
  manuellement dans les Réglages. Les commentaires, le panneau AP et les
  messages du code Arduino généré sont également traduits.
- **Mises à jour de l'application** — dans les Réglages, sous le choix de
  la langue, le bouton **Rechercher des mises à jour** compare la version
  de l'application avec la dernière version publiée dans GitHub Releases du
  dépôt jarobochen-lgtm/pilot-ir-esp8266. Si une version plus récente est
  disponible, tu verras la description des changements et les boutons
  **Télécharger l'APK** et **Ouvrir sur GitHub**.
- **Télécommande WWW dans la mémoire de l'ESP8266 (HTML / JSON)** —
  panneau dans les Réglages pour envoyer les télécommandes dans la mémoire
  du module : format **HTML complet** vers `/pilot.html` (modules 4 Mo
  Flash, p. ex. NodeMCU/D1 Mini) ou **JSON léger** vers `/remotes.json`
  (ESP-01 1 Mo Flash). Tu choisis les télécommandes (toutes ou celles
  sélectionnées), en HTML tu peux inclure les macros ; le panneau affiche
  un aperçu de la taille et de l'utilisation de LittleFS, permet de
  supprimer des fichiers de l'ESP et donne des liens rapides vers `/pilot`
  et `/config`. La télécommande envoyée dans le module fonctionne aussi
  sans l'application. **Remarque :** sur un module existant, il faut
  envoyer une fois le firmware nouvellement généré (`.ino`) pour activer
  la prise en charge de l'envoi.
- **Validation et nom mDNS dans le configurateur** — le configurateur
  vérifie les adresses IP et les noms mDNS (suggestions et blocage des
  valeurs invalides). Tu peux aussi définir ton propre nom mDNS / hôte OTA
  (champ sans `.local`, max. 32 caractères, avec aperçu
  `http://<nom>.local`), utile avec plusieurs modules, p. ex. un nom
  différent pour chaque pièce.
