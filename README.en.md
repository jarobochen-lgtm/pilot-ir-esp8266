# IR Pilot / IR Studio — IR remote with ESP8266

[Polski](README.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Українська](README.uk.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md)

A universal infrared (IR) remote as a web/PWA and Android (Capacitor) app,
working with an **ESP8266** module in Access Point (AP) mode.
The app includes a module configurator and an ESP8266 firmware generator —
no code writing required.

## Features

- Two modes: a simple **IR Pilot** for your phone and a full **IR Studio**
  (AP configuration, `.ino` firmware generator, simulator)
- Control your TV, audio system, set-top box and air conditioner through
  one or more ESP8266 modules — each room has its own module and address
- Learn IR codes from the original remote (TSOP4838 / VS1838B receiver),
  Pronto HEX decoding, RAW pulse chart
- Import remotes from online databases (Flipper-IRDB / GitHub) and local
  files (JSON, Flipper Zero `.ir`), full backup, offline remote (HTML)
- Macros, sleep timer running on the ESP8266, favorites, edit lock,
  keyboard shortcuts, night mode, vibration, Wake Lock
- Module firmware update over OTA (`/update`)
- Interface languages (8): Polish, English (EN), German (DE),
  French (FR), Ukrainian (UKR), Spanish (ES), Portuguese (PT)
  and Italian (IT) — detected automatically, can also be chosen
  manually; comments, the AP panel and messages in the generated
  Arduino code are translated too
- App update check in Settings — latest release from GitHub Releases,
  changelog and APK download
- Web remote stored on the ESP8266: upload remotes to the module as
  full HTML (`/pilot.html`, 4 MB Flash boards such as NodeMCU/D1 Mini)
  or lightweight JSON (`/remotes.json`, ESP-01 1 MB Flash), remote
  selection, macros in HTML, LittleFS usage preview, file deletion,
  quick links to `/pilot` and `/config`. On an existing module, upload
  freshly generated firmware (`.ino`) once to enable the upload support
- IP address and mDNS name validation in the configurator (hints and
  blocking of invalid values)
- PWA (installable on your phone, works offline) and an Android version
  (APK built with GitHub Actions)

Details: **[User manual (Polish)](docs/instrukcja-obslugi.md)**

## Wiring diagram

![Wiring diagram: ESP8266 with IR transmitter and receiver](docs/schemat-polaczen.svg)

- **Transmitter:** D2 (GPIO4) → R1 220 Ω → base of transistor Q1 2N2222
  (NPN), emitter to ground, collector through a 940 nm IR LED (D1, cathode
  to the collector) and resistor R2 22 Ω to +5 V. R2 limits the LED
  current — choose it for your LED (typically 10–47 Ω at +5 V); without
  it, the LED and transistor may be damaged.
- **Receiver:** TSOP4838 (38 kHz) — OUT to D5 (GPIO14), VCC to 3V3,
  GND to ground; capacitor C1 100 nF between VCC and GND at the receiver.
- The ESP8266, Q1 emitter and receiver share a common ground. The diagram
  shows the default pins: TX = D2 (GPIO4), RX = D5 (GPIO14) — in the
  configurator (AP Mode tab, "ESP8266 board and IR pin mapping") you can
  choose different GPIOs for the transmitter and receiver, e.g. RX on
  D6 (GPIO12); then connect the receiver to the chosen pin.

## Security — change the passwords to your own

> **Important:** the module's default AP network password is `pilot1234`
> and is known from the source code. Change it to your own before using
> the module.

- **You set network names and passwords in the configurator** (AP Mode
  tab): the AP network name (SSID) and its password (WPA2, at least
  8 characters) and — in AP + Router (STA) mode — your home Wi-Fi name
  and password. You can change them to your own **before generating the
  `.ino` code** or before sending the configuration to the module with
  the "Send configuration to ESP8266" button; the values entered in the
  configurator go into the firmware. The initial values
  (`ESP-IR-Pilot` / `pilot1234`) are only a starting point — do not
  leave them unchanged.
- Passwords entered in the configurator are stored in the module's
  memory (LittleFS) and in the generated `.ino` file. Do not commit
  generated code with your own passwords to a repository, especially
  a public one.
- **OTA update (`/update`) and configuration changes** currently require
  no password — anyone within range of the AP network / local network
  can use them. So set a strong AP password, do not share the module
  outside a trusted local network, and do not expose it to the internet
  (no port forwarding on your router).

## Screenshots

| Pioneer CU-XR056 remote | Air conditioner |
| --- | --- |
| ![Pioneer CU-XR056 remote](docs/screenshots/pilot-pioneer.jpg) | ![Air conditioner](docs/screenshots/klimatyzacja.jpg) |
| **Macros** | **Learning IR codes** |
| ![Macros](docs/screenshots/makra.jpg) | ![Learning IR codes](docs/screenshots/uczenie-ir.jpg) |

## Download the Android app

Get the ready-made APK from the **[Releases](../../releases)** tab —
download the latest version (`IR-Pilot-vX.Y.Z.apk`) and install it on
your phone. Release versions are signed with the publisher's release
key; artifacts from regular builds (`dev-...`) are debug versions
for testing.

## Running locally

Node.js 22 required.

```bash
npm install
npm run dev
```

The dev app runs on port 3000. Production build:

```bash
npm run build
npm run preview
```

## Configuration

Copy `.env.example` to `.env` and fill in the values (including
`GEMINI_API_KEY`, `APP_URL`). Do not commit `.env` — it is in
`.gitignore`.

## Android (APK)

The **Build Android APK** workflow
(`.github/workflows/build-android-apk.yml`) builds the APK with
Capacitor on push to `main`/`master` (except documentation-only
changes) or manually (workflow_dispatch) and provides it as an Actions
artifact for 30 days. After you create a version tag, e.g. `v0.1.0`,
the same workflow publishes the APK in **GitHub Releases**. The app
allows HTTP (cleartext) connections to the ESP8266 on the local network.

## Project structure

| Path | Contents |
|---|---|
| `src/components/` | Views: remote, learning, firmware, AP configuration, simulator, rooms |
| `src/utils/` | ESP8266 client, firmware generator, IR formats, import/export |
| `src/data/presets.ts` | Device presets |
| `src/types/ir.ts` | IR data types |
| `public/` | PWA icons and static assets |
| `.github/workflows/` | Android APK building |

## Status

Test version, actively developed.

## License

[MIT](LICENSE)
