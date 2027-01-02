# Instrukcja obsługi — IR Pilot / IR Studio

Aplikacja służy do sterowania urządzeniami na podczerwień (TV, audio, dekoder,
klimatyzacja) przez jeden lub kilka modułów ESP8266.

## 1. Dwa tryby pracy

- **IR Pilot** (prosty widok na telefon) — zakładki: Pilot, Uczenie IR,
  Ustawienia.
- **IR Studio** (pełny widok) — dodatkowo Tryb AP, Kod ESP8266 (generator
  `.ino`) i Symulator PWA.

Przełącznik między trybami znajdziesz w **Ustawieniach / Tryb AP**
(Przełącz na widok: Sam Pilot / Otwórz tryb zaawansowany). Ikona
księżyca/słońca w górnym pasku przełącza tryb nocny.

## 2. Pierwsze uruchomienie i połączenie z ESP8266

1. W zakładce **Kod ESP8266** (w trybie Studio) skonfiguruj piny i wygeneruj
   gotowy plik `.ino`, a następnie wgraj go na moduł ESP8266.
2. Kliknij przycisk **Połącz z ESP** (prawy górny róg).
3. Wybierz tryb:
   - **Podgląd / symulator** — testowanie układu bez sprzętu.
   - **Sprzętowy** — podaj domyślny adres ESP8266 (np. `http://192.168.4.1`,
     `http://ir-pilot.local` lub adres z routera domowego
     `http://192.168.x.x`), przetestuj i zapisz.

Aktualizację oprogramowania na płytce bez kabla USB zrobisz przez adres
`/update` w sieci lokalnej (OTA).

> **Ważne:** przeglądarka otwarta przez `https://` może blokować połączenia
> do lokalnych adresów `http://192.168.x.x`. Do realnego sterowania używaj
> aplikacji APK lub lokalnego adresu HTTP.

## 3. Pomieszczenia (kilka modułów ESP8266)

Każdy pokój ma własny moduł ESP8266 i jeden wspólny adres IP dla wszystkich
pilotów w tym pokoju (np. TV, dekoder i kino domowe w Salonie korzystają
z tego samego ESP8266).

- **Gdzie zarządzać:** kliknij **Pokoje / Pokoje / ESP** nad listą pilotów
  albo przejdź do **Ustawienia / Tryb AP → Pomieszczenia i moduły ESP8266**.
- **Edycja pokoju** (ikona ołówka): możesz zmienić nazwę (automatycznie
  aktualizuje się na wszystkich pilotach w tym pokoju) i wpisać własny adres
  IP / mDNS. Puste pole oznacza użycie adresu domyślnego.
- **Przycisk Test:** wysyła prawdziwe zapytanie HTTP do ESP8266 w danym
  pokoju (nie działa w samym symulatorze bez podpiętej płytki).
- **Dodawanie / usuwanie:** poniżej listy dodasz nowy pokój; usunięcie wpisu
  pokoju nie usuwa samych pilotów.

## 4. Zarządzanie pilotami i edycja układu

- **Przeniesienie pilota do innego pokoju:** wybierz pilot → **Edytuj** →
  **Nazwa i opis** → zmień pole **Pokój** (np. z Import na Sypialnia 2) →
  **Zapisz** → **Gotowe**.
- **Nowy pilot:** przycisk **Dodaj / Dodaj nowe** (wybór szablonu TV, audio,
  dekoder, klimatyzacja lub pusty).
- **Edycja przycisków:** kliknij **Edytuj** na obudowie pilota — możesz
  zmieniać nazwy, kolory, rozmiary, kolejność, protokoły/kody IR, dodawać
  i usuwać przyciski, duplikować pilota lub zresetować układ domyślny.
- **Kolejność pilotów:** strzałki obok przycisku edycji / na liście pilotów
  w Studio.
- **Blokada edycji (tryb domownika):** w Ustawieniach włącz **Blokada
  edycji**, aby ukryć przyciski Edytuj/Uczenie IR. Na pilocie pojawi się
  przycisk **Zablok.**, którym można tymczasowo odblokować edycję.
- **Ulubione (pasek szybkiego dostępu):** w trybie edycji oznacz ważne
  przyciski gwiazdką — pojawią się na górnym pasku niezależnie od wybranego
  pilota.
- **Skróty klawiaturowe (na komputerze):**

  | Klawisz | Działanie |
  |---|---|
  | Strzałki | Nawigacja |
  | Enter / Spacja | OK / Play |
  | `+` / `-` | Głośność |
  | `M` | Wyciszenie |
  | Esc / Backspace | Wstecz |
  | `P` | Power |

## 5. Uczenie kodów IR z oryginalnego pilota

Działa na dwa sposoby (w trybie sprzętowym z odbiornikiem TSOP4838 / VS1838B
na ESP8266):

- **Bezpośrednio na pilocie:** kliknij **Uczenie IR** na obudowie pilota →
  skieruj oryginalny pilot w odbiornik ESP8266 i naciśnij przycisk → po
  odebraniu kodu kliknij przycisk na ekranie, aby nadpisać jego sygnał.
- **Zakładka Uczenie IR:**
  1. Wybierz urządzenie docelowe (nasłuch automatycznie uruchomi się na
     ESP8266 z pokoju tego urządzenia).
  2. Kliknij **Rozpocznij nasłuch** albo wklej gotowy kod Pronto HEX
     i kliknij **Dekoduj Pronto HEX**.
  3. Zobaczysz protokół, kod HEX, wykres impulsów RAW i ocenę stabilności
     ramki.
  4. Zapisz kod jako nowy przycisk albo nadpisz istniejący.

## 6. Makra i timer uśpienia

Pod obudową pilota znajdziesz przyciski:

- **Makra** — tworzenie sekwencji kilku przycisków (nawet z różnych pilotów)
  z regulowanym opóźnieniem między krokami. Jeśli wszystkie kroki są w tym
  samym pokoju, makro wykonuje się jednym żądaniem na ESP8266. Makro można
  przypiąć jako przycisk na pilocie.
- **Timer uśpienia** — odlicza czas po stronie ESP8266 (działa nawet po
  zamknięciu telefonu) i wysyła wybrany sygnał (np. wyłączenie TV). Możesz
  przypiąć na pilocie gotowy przycisk **Sen X min** oraz **Anuluj sen**.

## 7. Import, eksport i bazy pilotów online

- **Import z bazy online (Flipper-IRDB / GitHub):** kliknij **Baza** obok
  przycisku importu (lub **Pobierz z bazy online** w Ustawieniach). Możesz
  wyszukiwać piloty, filtrować kategorie, podejrzeć poszczególne kody IR
  i wybrać:
  - import jako nowy pilot, albo
  - dopisanie zaznaczonych kodów do aktualnie wybranego pilota.
- **Własne adresy baz:** w **Ustawienia / Tryb AP → Bazy pilotów IR
  (online)** dodasz własne linki do repozytoriów GitHub (w tym konkretnych
  podfolderów) lub bezpośrednich plików `.ir` / `.json`. Limit
  niezalogowanego GitHub API to ok. 60 zapytań/h; listy plików są zapisywane
  w pamięci na 10 minut.
- **Pliki lokalne i kopia zapasowa:** w Ustawieniach wyeksportujesz/
  zaimportujesz pojedynczego pilota (JSON lub Flipper Zero `.ir`), pełną
  kopię zapasową (piloty, pokoje, makra, ulubione, bazy, ustawienia) albo
  samodzielny plik pilot offline (HTML).

## 8. Przydatne opcje w Ustawieniach

- **Wibracje (haptyka)** — wibracja przy wysyłaniu i odbiorze kodu IR
  (z przyciskiem Testuj).
- **Tryb nocny (Dark Mode)** — ciemny motyw.
- **Blokada edycji** — zabezpieczenie przed przypadkową zmianą układu.
- **Podtrzymanie ekranu (Wake Lock)** — ekran nie gaśnie podczas korzystania
  z pilota (gdy przeglądarka to obsługuje).

- **Języki interfejsu (8)** — polski, angielski (EN), niemiecki (DE),
  francuski (FR), ukraiński (UKR), hiszpański (ES), portugalski (PT)
  i włoski (IT). Język jest wykrywany automatycznie, można go też wybrać
  ręcznie w Ustawieniach. Komentarze, panel AP i komunikaty w generowanym
  kodzie Arduino są również przetłumaczone.
- **Aktualizacje aplikacji** — w Ustawieniach, pod wyborem języka,
  przycisk **Sprawdź aktualizacje** porównuje wersję aplikacji
  z najnowszym wydaniem w GitHub Releases repozytorium
  jarobochen-lgtm/pilot-ir-esp8266. Gdy jest nowsza wersja, zobaczysz opis
  zmian oraz przyciski **Pobierz APK** i **Otwórz na GitHubie**.
- **Pilot WWW w pamięci ESP8266 (HTML / JSON)** — panel w Ustawieniach do
  wgrywania pilotów do pamięci modułu: format **Pełny HTML** do
  `/pilot.html` (moduły 4 MB Flash, np. NodeMCU/D1 Mini) albo **Lekki
  JSON** do `/remotes.json` (ESP-01 1 MB Flash). Wybierasz piloty
  (wszystkie lub zaznaczone), w HTML możesz dołączyć makra; panel pokazuje
  podgląd rozmiaru i zajętości LittleFS, pozwala usuwać pliki z ESP
  i daje szybkie linki do `/pilot` i `/config`. Pilot wgrany do modułu
  działa też bez aplikacji. **Uwaga:** na istniejącym module trzeba
  jednorazowo wgrać nowo wygenerowane oprogramowanie (`.ino`), żeby
  włączyć obsługę wgrywania.
- **Walidacja i nazwa mDNS w konfiguratorze** — konfigurator sprawdza
  adresy IP i nazwy mDNS (podpowiedzi i blokowanie nieprawidłowych
  wartości). Możesz też ustawić własną nazwę mDNS / hosta OTA (pole bez
  `.local`, maks. 32 znaki, z podglądem `http://<nazwa>.local`), przydatną
  przy kilku modułach, np. osobnej nazwie dla każdego pokoju.
