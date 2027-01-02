# IR Pilot / IR Studio — pilot IR z ESP8266

[English](README.en.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Українська](README.uk.md) · [Español](README.es.md) · [Português](README.pt.md) · [Italiano](README.it.md)

Uniwersalny pilot podczerwieni (IR) jako aplikacja webowa/PWA i Android
(Capacitor), współpracujący z modułem **ESP8266** w trybie Access Point (AP).
Aplikacja zawiera konfigurator modułu oraz generator firmware dla ESP8266.

## Funkcje

- Dwa tryby: prosty **IR Pilot** na telefon i pełny **IR Studio**
  (konfiguracja AP, generator firmware `.ino`, symulator)
- Sterowanie TV, audio, dekoderem i klimatyzacją przez jeden lub kilka
  modułów ESP8266 — każdy pokój ma własny moduł i adres
- Uczenie kodów IR z oryginalnego pilota (odbiornik TSOP4838 / VS1838B),
  dekodowanie Pronto HEX, wykres impulsów RAW
- Import pilotów z baz online (Flipper-IRDB / GitHub) i plików lokalnych
  (JSON, Flipper Zero `.ir`), pełna kopia zapasowa, pilot offline (HTML)
- Makra, timer uśpienia liczony na ESP8266, ulubione, blokada edycji,
  skróty klawiaturowe, tryb nocny, wibracje, Wake Lock
- Aktualizacja firmware modułu przez OTA (`/update`)
- Wersje językowe interfejsu (8): polska, angielska (EN), niemiecka (DE),
  francuska (FR), ukraińska (UKR), hiszpańska (ES), portugalska (PT)
  i włoska (IT) — język wykrywany automatycznie, można też wybrać ręcznie;
  komentarze, panel AP i komunikaty generowanego kodu Arduino również
  w tych językach
- Sprawdzanie aktualizacji aplikacji w Ustawieniach — najnowsze wydanie
  z GitHub Releases, opis zmian i pobranie APK
- Pilot WWW w pamięci ESP8266: wgranie pilotów do modułu jako pełny
  HTML (`/pilot.html`, moduły 4 MB Flash, np. NodeMCU/D1 Mini) albo lekki
  JSON (`/remotes.json`, ESP-01 1 MB Flash), wybór pilotów, makra w HTML,
  podgląd zajętości LittleFS, usuwanie plików, szybkie linki `/pilot`
  i `/config`. Na istniejącym module trzeba jednorazowo wgrać nowo
  wygenerowane oprogramowanie (`.ino`), aby włączyć obsługę wgrywania
- Walidacja adresów IP i nazw mDNS w konfiguratorze (podpowiedzi
  i blokada błędnych wartości)
- PWA (instalacja na telefonie, działanie offline) i wersja Android (APK
  budowane w GitHub Actions)

Szczegóły: **[Instrukcja obsługi](docs/instrukcja-obslugi.md)**

## Schemat połączeń

![Schemat połączeń ESP8266 z nadajnikiem i odbiornikiem IR](docs/schemat-polaczen.svg)

- **Nadajnik:** D2 (GPIO4) → R1 220 Ω → baza tranzystora Q1 2N2222 (NPN),
  emiter do masy, kolektor przez diodę LED IR 940 nm (D1, katoda do
  kolektora) i rezystor R2 22 Ω do +5 V. R2 ogranicza prąd diody —
  dobierz go do użytej diody (typowo 10–47 Ω przy +5 V); bez niego dioda
  i tranzystor mogą ulec uszkodzeniu.
- **Odbiornik:** TSOP4838 (38 kHz) — OUT do D5 (GPIO14), VCC do 3V3,
  GND do masy; kondensator C1 100 nF między VCC a GND przy odbiorniku.
- Masa ESP8266, emitera Q1 i odbiornika wspólna. Na schemacie piny
  domyślne: TX = D2 (GPIO4), RX = D5 (GPIO14) — w konfiguratorze
  (zakładka Tryb AP, „Płytka ESP8266 i mapowanie pinów IR”) można
  wybrać inne GPIO dla nadajnika i odbiornika, np. RX na D6 (GPIO12);
  wtedy podłącz odbiornik do wybranego pinu.

## Bezpieczeństwo — zmień hasła na własne

> **Ważne:** domyślne hasło sieci AP modułu to `pilot1234` i jest znane
> z kodu źródłowego. Przed użyciem modułu zmień je na własne.

- **Nazwy sieci i hasła ustawiasz w konfiguratorze** (zakładka Tryb AP):
  nazwę sieci AP (SSID) i jej hasło (WPA2, minimum 8 znaków) oraz —
  w trybie AP + Router (STA) — nazwę i hasło domowego Wi-Fi. Każdy może
  zmienić je na własne **przed wygenerowaniem kodu `.ino`** albo przed
  wysłaniem konfiguracji do modułu przyciskiem „Wyślij konfigurację
  do ESP8266”; do firmware trafiają wartości wpisane w konfiguratorze.
  Wartości początkowe (`ESP-IR-Pilot` / `pilot1234`) są tylko punktem
  startowym — nie zostawiaj ich bez zmiany.
- Hasła wpisane w konfiguratorze zapisują się w pamięci modułu
  (LittleFS) i w wygenerowanym pliku `.ino`. Nie commituj wygenerowanego
  kodu z własnymi hasłami do repozytorium, zwłaszcza publicznego.
- **Aktualizacja OTA (`/update`) i zmiana konfiguracji** nie wymagają
  obecnie hasła — każdy w zasięgu sieci AP / sieci lokalnej może
  z nich skorzystać. Dlatego ustaw silne hasło AP, nie udostępniaj
  modułu poza zaufaną siecią lokalną i nie wystawiaj go do internetu
  (bez przekierowania portów na routerze).

## Zrzuty ekranu

| Pilot Pioneer CU-XR056 | Klimatyzacja |
| --- | --- |
| ![Pilot Pioneer CU-XR056](docs/screenshots/pilot-pioneer.jpg) | ![Klimatyzacja](docs/screenshots/klimatyzacja.jpg) |
| **Makra** | **Uczenie kodów IR** |
| ![Makra](docs/screenshots/makra.jpg) | ![Uczenie kodów IR](docs/screenshots/uczenie-ir.jpg) |

## Pobieranie aplikacji Android

Gotowy plik APK znajdziesz w zakładce
**[Releases](../../releases)** — pobierz najnowszą wersję
(`IR-Pilot-vX.Y.Z.apk`) i zainstaluj na telefonie. Wersje w Releases
są podpisane kluczem wydawcy (release); artefakty z bieżących buildów
(`dev-...`) to wersje debug do testów.

## Uruchomienie lokalne

Wymagany Node.js 22.

```bash
npm install
npm run dev
```

Aplikacja dev działa na porcie 3000. Build produkcyjny:

```bash
npm run build
npm run preview
```

## Konfiguracja

Skopiuj `.env.example` do `.env` i uzupełnij wartości (m.in. `GEMINI_API_KEY`,
`APP_URL`). Pliku `.env` nie commituj — jest w `.gitignore`.

## Android (APK)

Workflow **Build Android APK** (`.github/workflows/build-android-apk.yml`)
buduje APK przez Capacitor przy pushu na `main`/`master` (poza zmianami
tylko w dokumentacji) albo ręcznie (workflow_dispatch) i udostępnia go jako
artefakt Actions na 30 dni. Po utworzeniu tagu wersji, np. `v0.1.0`, ten sam
workflow publikuje APK w **GitHub Releases**. Aplikacja dopuszcza połączenia
HTTP (cleartext) do ESP8266 w sieci lokalnej.

## Struktura projektu

| Ścieżka | Zawartość |
|---|---|
| `src/components/` | Widoki: pilot, nauka, firmware, konfiguracja AP, symulator, pokoje |
| `src/utils/` | Klient ESP8266, generator firmware, formaty IR, import/eksport |
| `src/data/presets.ts` | Presety urządzeń |
| `src/types/ir.ts` | Typy danych IR |
| `public/` | Ikony PWA i zasoby statyczne |
| `.github/workflows/` | Budowanie APK Android |

## Status

Wersja testowa, rozwijana aktywnie.

## Licencja

[MIT](LICENSE)
