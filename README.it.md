# IR Pilot / IR Studio — telecomando IR con ESP8266

[Polski](README.md) · [English](README.en.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Українська](README.uk.md) · [Español](README.es.md) · [Português](README.pt.md)

Un telecomando a infrarossi (IR) universale come applicazione web/PWA e
Android (Capacitor), che funziona con un modulo **ESP8266** in modalità
punto di accesso (AP). L'applicazione include un configuratore del
modulo e un generatore di firmware per ESP8266: non serve scrivere
codice.

## Funzioni

- Due modalità: un semplice **IR Pilot** per il telefono e un completo
  **IR Studio** (configurazione AP, generatore di firmware `.ino`,
  simulatore)
- Controlla TV, impianto audio, decoder e condizionatore tramite uno o
  più moduli ESP8266: ogni stanza ha il suo modulo e il suo indirizzo
- Apprendimento dei codici IR dal telecomando originale (ricevitore
  TSOP4838 / VS1838B), decodifica Pronto HEX, grafico degli impulsi RAW
- Importazione di telecomandi da database online (Flipper-IRDB /
  GitHub) e file locali (JSON, `.ir` di Flipper Zero), backup completo,
  telecomando offline (HTML)
- Macro, timer di spegnimento eseguito sull'ESP8266, preferiti, blocco
  delle modifiche, scorciatoie da tastiera, modalità notturna,
  vibrazione, Wake Lock
- Aggiornamento del firmware del modulo tramite OTA (`/update`)
- Lingue dell'interfaccia (8): polacco, inglese (EN), tedesco (DE),
  francese (FR), ucraino (UKR), spagnolo (ES), portoghese (PT)
  e italiano (IT): rilevate automaticamente, possono anche essere
  scelte manualmente; anche commenti, pannello AP e messaggi nel
  codice Arduino generato sono tradotti
- Controllo degli aggiornamenti dell'app nelle Impostazioni: ultima
  versione da GitHub Releases, registro delle modifiche e download
  dell'APK
- Telecomando web memorizzato sull'ESP8266: carica i telecomandi sul
  modulo come HTML completo (`/pilot.html`, schede con 4 MB di Flash
  come NodeMCU/D1 Mini) o JSON leggero (`/remotes.json`, ESP-01 con
  1 MB di Flash), selezione dei telecomandi, macro in HTML, anteprima
  dell'uso di LittleFS, eliminazione dei file, collegamenti rapidi a
  `/pilot` e `/config`. Su un modulo esistente, carica una volta il
  firmware appena generato (`.ino`) per abilitare il supporto al
  caricamento
- Validazione di indirizzi IP e nomi mDNS nel configuratore
  (suggerimenti e blocco dei valori non validi)
- PWA (installabile sul telefono, funziona offline) e versione Android
  (APK compilato con GitHub Actions)

Dettagli: **[Manuale utente (in polacco)](docs/instrukcja-obslugi.md)**

## Schema di collegamento

![Schema di collegamento: ESP8266 con trasmettitore e ricevitore IR](docs/schemat-polaczen.svg)

- **Trasmettitore:** D2 (GPIO4) → R1 220 Ω → base del transistor Q1
  2N2222 (NPN), emettitore a massa, collettore attraverso un LED IR da
  940 nm (D1, catodo al collettore) e il resistore R2 da 22 Ω verso
  +5 V. R2 limita la corrente del LED: sceglilo per il tuo LED (di
  solito 10–47 Ω a +5 V); senza, LED e transistor possono danneggiarsi.
- **Ricevitore:** TSOP4838 (38 kHz): OUT a D5 (GPIO14), VCC a 3V3, GND
  a massa; condensatore C1 da 100 nF tra VCC e GND vicino al ricevitore.
- ESP8266, emettitore di Q1 e ricevitore condividono una massa comune.
  Lo schema mostra i pin predefiniti: TX = D2 (GPIO4), RX = D5
  (GPIO14); nel configuratore (scheda Modalità AP, «Scheda ESP8266 e
  assegnazione dei pin IR») puoi scegliere GPIO diversi per
  trasmettitore e ricevitore, ad es. RX su D6 (GPIO12); in tal caso
  collega il ricevitore al pin scelto.

## Sicurezza: cambia le password con le tue

> **Importante:** la password predefinita della rete AP del modulo è
> `pilot1234` ed è nota dal codice sorgente. Cambiala con la tua prima
> di usare il modulo.

- **Nomi di rete e password si impostano nel configuratore** (scheda
  Modalità AP): il nome della rete AP (SSID) e la sua password (WPA2,
  almeno 8 caratteri) e, in modalità AP + Router (STA), nome e
  password del tuo Wi-Fi di casa. Puoi cambiarli con i tuoi **prima di
  generare il codice `.ino`** o prima di inviare la configurazione al
  modulo con il pulsante «Invia configurazione a ESP8266»; i valori
  inseriti nel configuratore entrano nel firmware. I valori iniziali
  (`ESP-IR-Pilot` / `pilot1234`) sono solo un punto di partenza: non
  lasciarli invariati.
- Le password inserite nel configuratore sono memorizzate nella
  memoria del modulo (LittleFS) e nel file `.ino` generato. Non fare
  commit di codice generato con le tue password in un repository,
  soprattutto se pubblico.
- **L'aggiornamento OTA (`/update`) e le modifiche di configurazione**
  al momento non richiedono password: chiunque nel raggio della rete AP
  o della rete locale può usarli. Quindi imposta una password AP
  robusta, non condividere il modulo fuori da una rete locale fidata e
  non esporlo a internet (niente inoltro delle porte sul router).

## Screenshot

| Telecomando Pioneer CU-XR056 | Condizionatore |
| --- | --- |
| ![Telecomando Pioneer CU-XR056](docs/screenshots/pilot-pioneer.jpg) | ![Condizionatore](docs/screenshots/klimatyzacja.jpg) |
| **Macro** | **Apprendimento dei codici IR** |
| ![Macro](docs/screenshots/makra.jpg) | ![Apprendimento dei codici IR](docs/screenshots/uczenie-ir.jpg) |

## Scaricare l'app Android

Prendi l'APK pronto dalla scheda **[Releases](../../releases)**:
scarica l'ultima versione (`IR-Pilot-vX.Y.Z.apk`) e installala sul
telefono. Le versioni di rilascio sono firmate con la chiave di
pubblicazione dell'autore; gli artefatti delle build normali
(`dev-...`) sono versioni di debug per i test.

## Esecuzione locale

È richiesto Node.js 22.

```bash
npm install
npm run dev
```

L'app di sviluppo gira sulla porta 3000. Build di produzione:

```bash
npm run build
npm run preview
```

## Configurazione

Copia `.env.example` in `.env` e compila i valori (inclusi
`GEMINI_API_KEY` e `APP_URL`). Non fare commit di `.env`: è in
`.gitignore`.

## Android (APK)

Il workflow **Build Android APK**
(`.github/workflows/build-android-apk.yml`) compila l'APK con
Capacitor al push su `main`/`master` (tranne modifiche solo alla
documentazione) o manualmente (workflow_dispatch) e lo fornisce come
artefatto Actions per 30 giorni. Dopo aver creato un tag di versione,
ad es. `v0.1.0`, lo stesso workflow pubblica l'APK in
**GitHub Releases**. L'app consente connessioni HTTP (in chiaro)
all'ESP8266 sulla rete locale.

## Struttura del progetto

| Percorso | Contenuto |
|---|---|
| `src/components/` | Viste: telecomando, apprendimento, firmware, configurazione AP, simulatore, stanze |
| `src/utils/` | Client ESP8266, generatore di firmware, formati IR, import/export |
| `src/data/presets.ts` | Preimpostazioni dei dispositivi |
| `src/types/ir.ts` | Tipi di dati IR |
| `public/` | Icone PWA e risorse statiche |
| `.github/workflows/` | Compilazione dell'APK Android |

## Stato

Versione di prova, in sviluppo attivo.

## Licenza

[MIT](LICENSE)
