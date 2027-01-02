# User manual — IR Pilot / IR Studio

The application is used to control infrared devices (TV, audio, set-top box,
air conditioning) via one or several ESP8266 modules.

## 1. Two operating modes

- **IR Pilot** (simple view for a phone) — tabs: Remote, IR Learning,
  Settings.
- **IR Studio** (full view) — additionally AP Mode, ESP8266 Code (`.ino`
  generator) and PWA Simulator.

You will find the switch between modes in **Settings / AP Mode**
(Switch to view: Remote Only / Open advanced mode). The moon/sun icon
in the top bar toggles night mode.

## 2. First launch and connecting to the ESP8266

1. In the **ESP8266 Code** tab (in Studio mode), configure the pins and generate
   a ready-made `.ino` file, then upload it to the ESP8266 module.
2. Click the **Connect to ESP** button (top right corner).
3. Choose a mode:
   - **Preview / simulator** — testing the layout without hardware.
   - **Hardware** — enter the default ESP8266 address (e.g. `http://192.168.4.1`,
     `http://ir-pilot.local` or the address from your home router
     `http://192.168.x.x`), test it and save.

You can update the firmware on the board without a USB cable via the
`/update` address on the local network (OTA).

> **Important:** a browser opened via `https://` may block connections
> to local `http://192.168.x.x` addresses. For real control, use
> the APK application or a local HTTP address.

## 3. Rooms (several ESP8266 modules)

Each room has its own ESP8266 module and one shared IP address for all
remotes in that room (e.g. the TV, set-top box and home cinema in the Living Room use
the same ESP8266).

- **Where to manage:** click **Rooms / Rooms / ESP** above the list of remotes
  or go to **Settings / AP Mode → Rooms and ESP8266 modules**.
- **Editing a room** (pencil icon): you can change the name (it is automatically
  updated on all remotes in that room) and enter your own IP / mDNS
  address. An empty field means the default address is used.
- **Test button:** sends a real HTTP request to the ESP8266 in the given
  room (does not work in the simulator alone without a connected board).
- **Adding / removing:** below the list you can add a new room; removing a room
  entry does not remove the remotes themselves.

## 4. Managing remotes and editing the layout

- **Moving a remote to another room:** select the remote → **Edit** →
  **Name and description** → change the **Room** field (e.g. from Import to Bedroom 2) →
  **Save** → **Done**.
- **New remote:** the **Add / Add new** button (choice of TV, audio,
  set-top box, air conditioning or empty template).
- **Editing buttons:** click **Edit** on the remote's casing — you can
  change names, colours, sizes, order, IR protocols/codes, add
  and remove buttons, duplicate the remote or reset the default layout.
- **Order of remotes:** the arrows next to the edit button / on the list of remotes
  in Studio.
- **Edit lock (household member mode):** in Settings, enable **Edit
  lock** to hide the Edit/IR Learning buttons. A **Locked** button will appear
  on the remote, which can be used to temporarily unlock editing.
- **Favourites (quick access bar):** in edit mode, mark important
  buttons with a star — they will appear on the top bar regardless of the selected
  remote.
- **Keyboard shortcuts (on a computer):**

  | Key | Action |
  |---|---|
  | Arrow keys | Navigation |
  | Enter / Space | OK / Play |
  | `+` / `-` | Volume |
  | `M` | Mute |
  | Esc / Backspace | Back |
  | `P` | Power |

## 5. Learning IR codes from the original remote

It works in two ways (in hardware mode with a TSOP4838 / VS1838B receiver
on the ESP8266):

- **Directly on the remote:** click **IR Learning** on the remote's casing →
  point the original remote at the ESP8266 receiver and press a button → after
  the code is received, click a button on the screen to overwrite its signal.
- **IR Learning tab:**
  1. Select the target device (listening will automatically start on
     the ESP8266 from that device's room).
  2. Click **Start listening** or paste a ready-made Pronto HEX code
     and click **Decode Pronto HEX**.
  3. You will see the protocol, HEX code, RAW pulse chart and frame
     stability rating.
  4. Save the code as a new button or overwrite an existing one.

## 6. Macros and sleep timer

Below the remote's casing you will find the buttons:

- **Macros** — creating sequences of several buttons (even from different remotes)
  with an adjustable delay between steps. If all steps are in the
  same room, the macro is executed with a single request on the ESP8266. A macro can
  be pinned as a button on the remote.
- **Sleep timer** — counts down on the ESP8266 side (works even after
  the phone is closed) and sends the selected signal (e.g. turning off the TV). You can
  pin a ready-made **Sleep X min** button and **Cancel sleep** on the remote.

## 7. Import, export and online remote databases

- **Import from an online database (Flipper-IRDB / GitHub):** click **Database** next to
  the import button (or **Download from online database** in Settings). You can
  search for remotes, filter categories, preview individual IR codes
  and choose:
  - import as a new remote, or
  - append the selected codes to the currently selected remote.
- **Custom database addresses:** in **Settings / AP Mode → IR remote databases
  (online)** you can add your own links to GitHub repositories (including specific
  subfolders) or direct `.ir` / `.json` files. The limit
  of the unauthenticated GitHub API is approx. 60 requests/hour; file lists are stored
  in memory for 10 minutes.
- **Local files and backup:** in Settings you can export/
  import a single remote (JSON or Flipper Zero `.ir`), a full
  backup (remotes, rooms, macros, favourites, databases, settings) or
  a standalone offline remote file (HTML).

## 8. Useful options in Settings

- **Vibrations (haptics)** — vibration when sending and receiving an IR code
  (with a Test button).
- **Night mode (Dark Mode)** — dark theme.
- **Edit lock** — protection against accidentally changing the layout.
- **Keep screen on (Wake Lock)** — the screen does not turn off while using
  the remote (when the browser supports it).

- **Interface languages (8)** — Polish, English (EN), German (DE),
  French (FR), Ukrainian (UKR), Spanish (ES), Portuguese (PT) and Italian
  (IT). The language is detected automatically and can also be chosen
  manually in Settings. Comments, the AP panel and messages in the
  generated Arduino code are translated too.
- **App updates** — in Settings, below the language selection, the
  **Check for updates** button compares the app version with the latest
  release in GitHub Releases of the jarobochen-lgtm/pilot-ir-esp8266
  repository. If a newer version is available, you will see the changelog
  and the **Download APK** and **Open on GitHub** buttons.
- **Web remote stored on the ESP8266 (HTML / JSON)** — a Settings panel for
  uploading remotes to the module memory: **Full HTML** format to
  `/pilot.html` (4 MB Flash boards such as NodeMCU/D1 Mini) or
  **Lightweight JSON** to `/remotes.json` (ESP-01 1 MB Flash). You choose
  the remotes (all or selected ones), in HTML you can include macros; the
  panel shows a size and LittleFS usage preview, lets you delete files from
  the ESP and gives quick links to `/pilot` and `/config`. A remote
  uploaded to the module also works without the app. **Note:** on an
  existing module, upload freshly generated firmware (`.ino`) once to
  enable the upload support.
- **Validation and mDNS name in the configurator** — the configurator
  checks IP addresses and mDNS names (hints and blocking of invalid
  values). You can also set your own mDNS / OTA host name (field without
  `.local`, max. 32 characters, with a `http://<name>.local` preview),
  useful with several modules, e.g. a separate name for each room.
