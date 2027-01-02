# IR Pilot / IR Studio — IR-Fernbedienung mit ESP8266

[Polski](README.md) · [English](README.en.md) · [Français](README.fr.md) · [Українська](README.uk.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md)

Eine universelle Infrarot-Fernbedienung (IR) als Web-/PWA- und
Android-App (Capacitor), die mit einem **ESP8266**-Modul im
Access-Point-Modus (AP) arbeitet.
Die App enthält einen Modul-Konfigurator und einen
ESP8266-Firmware-Generator — ganz ohne Code schreiben zu müssen.

## Funktionen

- Zwei Modi: ein einfacher **IR Pilot** fürs Handy und ein vollwertiges
  **IR Studio** (AP-Konfiguration, `.ino`-Firmware-Generator, Simulator)
- Steuerung von TV, Audioanlage, Set-Top-Box und Klimaanlage über ein
  oder mehrere ESP8266-Module — jeder Raum hat sein eigenes Modul und
  seine eigene Adresse
- IR-Codes von der Original-Fernbedienung lernen (Empfänger
  TSOP4838 / VS1838B), Pronto-HEX-Dekodierung, RAW-Impulsdiagramm
- Fernbedienungen aus Online-Datenbanken (Flipper-IRDB / GitHub) und
  lokalen Dateien (JSON, Flipper Zero `.ir`) importieren, vollständiges
  Backup, Offline-Fernbedienung (HTML)
- Makros, Sleep-Timer auf dem ESP8266, Favoriten, Bearbeitungssperre,
  Tastaturkürzel, Nachtmodus, Vibration, Wake Lock
- Firmware-Update des Moduls per OTA (`/update`)
- Oberflächensprachen (8): Polnisch, Englisch (EN), Deutsch (DE),
  Französisch (FR), Ukrainisch (UKR), Spanisch (ES), Portugiesisch (PT)
  und Italienisch (IT) — automatische Erkennung, auch manuell wählbar;
  Kommentare, AP-Panel und Meldungen im generierten Arduino-Code
  ebenfalls übersetzt
- Update-Prüfung der App in den Einstellungen — neueste Version von
  GitHub Releases, Änderungsbeschreibung und APK-Download
- Web-Fernbedienung im ESP8266-Speicher: Fernbedienungen als vollständiges
  HTML (`/pilot.html`, 4-MB-Flash-Module wie NodeMCU/D1 Mini) oder
  leichtes JSON (`/remotes.json`, ESP-01 1 MB Flash) hochladen, Auswahl
  der Fernbedienungen, Makros in HTML, LittleFS-Belegung, Dateien löschen,
  Schnelllinks zu `/pilot` und `/config`. Auf einem vorhandenen Modul
  einmalig neu generierte Firmware (`.ino`) einspielen, um den Upload
  zu aktivieren
- Validierung von IP-Adressen und mDNS-Namen im Konfigurator (Hinweise
  und Blockieren ungültiger Werte)
- PWA (auf dem Handy installierbar, funktioniert offline) und eine
  Android-Version (APK, gebaut mit GitHub Actions)

Details: **[Benutzerhandbuch (Polnisch)](docs/instrukcja-obslugi.md)**

## Schaltplan

![Schaltplan: ESP8266 mit IR-Sender und -Empfänger](docs/schemat-polaczen.svg)

- **Sender:** D2 (GPIO4) → R1 220 Ω → Basis des Transistors Q1 2N2222
  (NPN), Emitter an Masse, Kollektor über eine 940-nm-IR-LED (D1,
  Kathode zum Kollektor) und Widerstand R2 22 Ω an +5 V. R2 begrenzt
  den LED-Strom — wähle ihn passend zu deiner LED (typisch 10–47 Ω
  bei +5 V); ohne ihn können LED und Transistor beschädigt werden.
- **Empfänger:** TSOP4838 (38 kHz) — OUT an D5 (GPIO14), VCC an 3V3,
  GND an Masse; Kondensator C1 100 nF zwischen VCC und GND am Empfänger.
- ESP8266, Q1-Emitter und Empfänger haben eine gemeinsame Masse. Der
  Plan zeigt die Standard-Pins: TX = D2 (GPIO4), RX = D5 (GPIO14) — im
  Konfigurator (Registerkarte AP-Modus, „ESP8266-Board und
  IR-Pinbelegung“) kannst du andere GPIOs für Sender und Empfänger
  wählen, z. B. RX an D6 (GPIO12); schließe den Empfänger dann an den
  gewählten Pin an.

## Sicherheit — ändere die Passwörter in deine eigenen

> **Wichtig:** Das Standardpasswort des AP-Netzwerks des Moduls ist
> `pilot1234` und ist aus dem Quellcode bekannt. Ändere es vor der
> Verwendung des Moduls in dein eigenes.

- **Netzwerknamen und Passwörter stellst du im Konfigurator ein**
  (Registerkarte AP-Modus): den Namen des AP-Netzwerks (SSID) und sein
  Passwort (WPA2, mindestens 8 Zeichen) und — im Modus AP + Router
  (STA) — Name und Passwort deines Heim-WLANs. Du kannst sie **vor dem
  Generieren des `.ino`-Codes** oder vor dem Senden der Konfiguration
  an das Modul mit der Schaltfläche „Konfiguration an ESP8266 senden“
  in deine eigenen ändern; die im Konfigurator eingegebenen Werte
  landen in der Firmware. Die Anfangswerte
  (`ESP-IR-Pilot` / `pilot1234`) sind nur ein Ausgangspunkt — lasse sie
  nicht unverändert.
- Im Konfigurator eingegebene Passwörter werden im Speicher des Moduls
  (LittleFS) und in der generierten `.ino`-Datei gespeichert. Committe
  generierten Code mit deinen eigenen Passwörtern nicht in ein
  Repository, besonders kein öffentliches.
- **OTA-Update (`/update`) und Konfigurationsänderungen** erfordern
  derzeit kein Passwort — jeder in Reichweite des AP-Netzwerks /
  lokalen Netzwerks kann sie nutzen. Setze also ein starkes
  AP-Passwort, teile das Modul nicht außerhalb eines vertrauenswürdigen
  lokalen Netzwerks und setze es nicht dem Internet aus (keine
  Portweiterleitung auf deinem Router).

## Screenshots

| Pioneer CU-XR056 Fernbedienung | Klimaanlage |
| --- | --- |
| ![Pioneer CU-XR056 Fernbedienung](docs/screenshots/pilot-pioneer.jpg) | ![Klimaanlage](docs/screenshots/klimatyzacja.jpg) |
| **Makros** | **IR-Codes lernen** |
| ![Makros](docs/screenshots/makra.jpg) | ![IR-Codes lernen](docs/screenshots/uczenie-ir.jpg) |

## Android-App herunterladen

Die fertige APK findest du in der Registerkarte
**[Releases](../../releases)** — lade die neueste Version
(`IR-Pilot-vX.Y.Z.apk`) herunter und installiere sie auf deinem Handy.
Release-Versionen sind mit dem Release-Schlüssel des Herausgebers
signiert; Artefakte aus regulären Builds (`dev-...`) sind
Debug-Versionen zum Testen.

## Lokal ausführen

Node.js 22 erforderlich.

```bash
npm install
npm run dev
```

Die Dev-App läuft auf Port 3000. Produktions-Build:

```bash
npm run build
npm run preview
```

## Konfiguration

Kopiere `.env.example` nach `.env` und trage die Werte ein (u. a.
`GEMINI_API_KEY`, `APP_URL`). Committe `.env` nicht — es steht in
`.gitignore`.

## Android (APK)

Der Workflow **Build Android APK**
(`.github/workflows/build-android-apk.yml`) baut die APK mit Capacitor
bei Push auf `main`/`master` (außer bei reinen Dokumentationsänderungen)
oder manuell (workflow_dispatch) und stellt sie 30 Tage als
Actions-Artefakt bereit. Nach dem Erstellen eines Versions-Tags, z. B.
`v0.1.0`, veröffentlicht derselbe Workflow die APK in den
**GitHub Releases**. Die App erlaubt HTTP-Verbindungen (Cleartext) zum
ESP8266 im lokalen Netzwerk.

## Projektstruktur

| Pfad | Inhalt |
|---|---|
| `src/components/` | Ansichten: Fernbedienung, Lernen, Firmware, AP-Konfiguration, Simulator, Räume |
| `src/utils/` | ESP8266-Client, Firmware-Generator, IR-Formate, Import/Export |
| `src/data/presets.ts` | Geräte-Presets |
| `src/types/ir.ts` | IR-Datentypen |
| `public/` | PWA-Icons und statische Assets |
| `.github/workflows/` | Android-APK-Build |

## Status

Testversion, aktiv in Entwicklung.

## Lizenz

[MIT](LICENSE)
