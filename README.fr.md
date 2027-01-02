# IR Pilot / IR Studio — télécommande IR avec ESP8266

[Polski](README.md) · [English](README.en.md) · [Deutsch](README.de.md) · [Українська](README.uk.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md)

Une télécommande infrarouge (IR) universelle sous forme d'application
web/PWA et Android (Capacitor), fonctionnant avec un module **ESP8266**
en mode point d'accès (AP).
L'application comprend un configurateur de module et un générateur de
firmware ESP8266 — sans avoir à écrire de code.

## Fonctions

- Deux modes : un **IR Pilot** simple pour le téléphone et un
  **IR Studio** complet (configuration AP, générateur de firmware
  `.ino`, simulateur)
- Contrôle du téléviseur, du système audio, du décodeur et du
  climatiseur via un ou plusieurs modules ESP8266 — chaque pièce a
  son propre module et sa propre adresse
- Apprentissage des codes IR depuis la télécommande d'origine
  (récepteur TSOP4838 / VS1838B), décodage Pronto HEX, graphique des
  impulsions RAW
- Import de télécommandes depuis des bases en ligne
  (Flipper-IRDB / GitHub) et des fichiers locaux (JSON, Flipper Zero
  `.ir`), sauvegarde complète, télécommande hors ligne (HTML)
- Macros, minuteur de mise en veille sur l'ESP8266, favoris,
  verrouillage de l'édition, raccourcis clavier, mode nuit, vibration,
  Wake Lock
- Mise à jour du firmware du module par OTA (`/update`)
- Langues de l'interface (8) : polonais, anglais (EN), allemand (DE),
  français (FR), ukrainien (UKR), espagnol (ES), portugais (PT)
  et italien (IT) — détection automatique, choix manuel possible ;
  commentaires, panneau AP et messages du code Arduino généré également
  traduits
- Vérification des mises à jour de l'application dans les Paramètres —
  dernière version depuis GitHub Releases, description des changements
  et téléchargement de l'APK
- Télécommande web dans la mémoire de l'ESP8266 : envoi des télécommandes
  en HTML complet (`/pilot.html`, modules 4 Mo Flash type NodeMCU/D1 Mini)
  ou JSON léger (`/remotes.json`, ESP-01 1 Mo Flash), choix des
  télécommandes, macros en HTML, aperçu de l'occupation LittleFS,
  suppression de fichiers, liens rapides `/pilot` et `/config`. Sur un
  module existant, téléverser une fois le firmware nouvellement généré
  (`.ino`) pour activer la prise en charge de l'envoi
- Validation des adresses IP et des noms mDNS dans le configurateur
  (aides et blocage des valeurs invalides)
- PWA (installable sur le téléphone, fonctionne hors ligne) et version
  Android (APK construit avec GitHub Actions)

Détails : **[Manuel d'utilisation (polonais)](docs/instrukcja-obslugi.md)**

## Schéma de câblage

![Schéma de câblage : ESP8266 avec émetteur et récepteur IR](docs/schemat-polaczen.svg)

- **Émetteur :** D2 (GPIO4) → R1 220 Ω → base du transistor Q1 2N2222
  (NPN), émetteur à la masse, collecteur via une LED IR 940 nm (D1,
  cathode vers le collecteur) et la résistance R2 22 Ω vers +5 V. R2
  limite le courant de la LED — choisis-la selon ta LED (typiquement
  10–47 Ω à +5 V) ; sans elle, la LED et le transistor peuvent être
  endommagés.
- **Récepteur :** TSOP4838 (38 kHz) — OUT vers D5 (GPIO14), VCC vers
  3V3, GND à la masse ; condensateur C1 100 nF entre VCC et GND au
  niveau du récepteur.
- L'ESP8266, l'émetteur de Q1 et le récepteur partagent une masse
  commune. Le schéma montre les broches par défaut : TX = D2 (GPIO4),
  RX = D5 (GPIO14) — dans le configurateur (onglet Mode AP, « Carte
  ESP8266 et affectation des broches IR »), tu peux choisir d'autres
  GPIO pour l'émetteur et le récepteur, par ex. RX sur D6 (GPIO12) ;
  branche alors le récepteur sur la broche choisie.

## Sécurité — remplace les mots de passe par les tiens

> **Important :** le mot de passe par défaut du réseau AP du module
> est `pilot1234` et il est connu depuis le code source. Remplace-le
> par le tien avant d'utiliser le module.

- **Tu définis les noms de réseau et les mots de passe dans le
  configurateur** (onglet Mode AP) : le nom du réseau AP (SSID) et son
  mot de passe (WPA2, au moins 8 caractères) et — en mode AP + Routeur
  (STA) — le nom et le mot de passe de ton Wi-Fi domestique. Tu peux
  les remplacer par les tiens **avant de générer le code `.ino`** ou
  avant d'envoyer la configuration au module avec le bouton « Envoyer
  la configuration à l'ESP8266 » ; les valeurs saisies dans le
  configurateur vont dans le firmware. Les valeurs initiales
  (`ESP-IR-Pilot` / `pilot1234`) ne sont qu'un point de départ — ne
  les laisse pas inchangées.
- Les mots de passe saisis dans le configurateur sont enregistrés dans
  la mémoire du module (LittleFS) et dans le fichier `.ino` généré. Ne
  commite pas de code généré avec tes propres mots de passe dans un
  dépôt, surtout public.
- **La mise à jour OTA (`/update`) et les changements de
  configuration** ne demandent actuellement aucun mot de passe —
  toute personne à portée du réseau AP / réseau local peut les
  utiliser. Définis donc un mot de passe AP solide, ne partage pas le
  module hors d'un réseau local de confiance et ne l'expose pas à
  Internet (pas de redirection de ports sur ton routeur).

## Captures d'écran

| Télécommande Pioneer CU-XR056 | Climatiseur |
| --- | --- |
| ![Télécommande Pioneer CU-XR056](docs/screenshots/pilot-pioneer.jpg) | ![Climatiseur](docs/screenshots/klimatyzacja.jpg) |
| **Macros** | **Apprentissage des codes IR** |
| ![Macros](docs/screenshots/makra.jpg) | ![Apprentissage des codes IR](docs/screenshots/uczenie-ir.jpg) |

## Télécharger l'application Android

Récupère l'APK prêt à l'emploi dans l'onglet
**[Releases](../../releases)** — télécharge la dernière version
(`IR-Pilot-vX.Y.Z.apk`) et installe-la sur ton téléphone. Les versions
de release sont signées avec la clé de release de l'éditeur ; les
artefacts des builds ordinaires (`dev-...`) sont des versions debug
pour les tests.

## Exécution locale

Node.js 22 requis.

```bash
npm install
npm run dev
```

L'application de développement tourne sur le port 3000. Build de
production :

```bash
npm run build
npm run preview
```

## Configuration

Copie `.env.example` vers `.env` et remplis les valeurs (notamment
`GEMINI_API_KEY`, `APP_URL`). Ne commite pas `.env` — il est dans
`.gitignore`.

## Android (APK)

Le workflow **Build Android APK**
(`.github/workflows/build-android-apk.yml`) construit l'APK avec
Capacitor lors d'un push sur `main`/`master` (sauf changements de
documentation uniquement) ou manuellement (workflow_dispatch) et le
fournit comme artefact Actions pendant 30 jours. Après la création
d'un tag de version, par ex. `v0.1.0`, le même workflow publie l'APK
dans les **GitHub Releases**. L'application autorise les connexions
HTTP (cleartext) vers l'ESP8266 sur le réseau local.

## Structure du projet

| Chemin | Contenu |
|---|---|
| `src/components/` | Vues : télécommande, apprentissage, firmware, configuration AP, simulateur, pièces |
| `src/utils/` | Client ESP8266, générateur de firmware, formats IR, import/export |
| `src/data/presets.ts` | Préréglages d'appareils |
| `src/types/ir.ts` | Types de données IR |
| `public/` | Icônes PWA et ressources statiques |
| `.github/workflows/` | Construction de l'APK Android |

## Statut

Version de test, en développement actif.

## Licence

[MIT](LICENSE)
