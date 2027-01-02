import { APConfig, IRMacro, RemoteDevice } from '../types/ir';

function escapeCppString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function ipToCommaList(ip: string, fallback: string): string {
  const parts = ip.trim().split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return fallback;
  }
  return parts.join(', ');
}

export function sanitizeMdnsHostname(raw?: string): string {
  const base = (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\.local$/i, '')
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
  return base || 'ir-pilot';
}

export type FirmwareLang = 'pl' | 'en' | 'de' | 'fr' | 'uk' | 'es' | 'pt' | 'it';

interface FirmwareText {
  headerTitle: string;
  headerAuto: string;
  wifiModeLabel: string;
  modeApSta: string;
  modeApOnly: string;
  reqLibs: string;
  orWord: string;
  hwDefaults: string;
  fallbackComment: string;
  panelTitle: string;
  panelDesc: string;
  panelLoadingNet: string;
  panelSsidLabel: string;
  panelPassLabel: string;
  panelChLabel: string;
  panelSaveBtn: string;
  panelTestBtn: string;
  panelOtaLink: string;
  panelTestOk: string;
  panelTestErr: string;
  panelSaveOk: string;
  panelSaveErr: string;
  stConnected: string;
  stNoSsid: string;
  stWrongPass: string;
  stFailed: string;
  stLost: string;
  stDisconnected: string;
  stIdle: string;
  stCodePrefix: string;
  staConnectedBanner: string;
  mask: string;
  gateway: string;
  signal: string;
  remoteLabel: string;
  modeLabel: string;
  errorWord: string;
  hiddenWord: string;
  passLabel: string;
  passWpa2: string;
  passOpen: string;
  channelLabel: string;
  onWord: string;
  offWord: string;
  staNoSsid: string;
  staConnecting: string;
  approx15s: string;
  staFailed: string;
  staApStill: string;
  staRetryBg: string;
  txUniversalComment: string;
  txFallbackComment: string;
  errNoJson: string;
  errBadJson: string;
  errUnsupported: string;
  errUnsupportedLog: string;
  txSentLog: string;
  errNoData: string;
  timerCanceled: string;
  errTimerRange: string;
  timerSetLog: string;
  errBadMacro: string;
  errEmptyMacro: string;
  rawInjectComment: string;
  errJsonShort: string;
  cfgSavedLog: string;
  bootTitle: string;
  carrierLabel: string;
  corsComment: string;
  captiveComment: string;
  mdnsAddr: string;
  mdnsFail: string;
  otaLine: string;
  httpStarted: string;
  httpEndpoints: string;
  timerExecuted: string;
  staDetectComment: string;
  staJoined: string;
  staLost: string;
  irCaptured: string;
}

const FW_TEXT: Record<FirmwareLang, FirmwareText> = {
  pl: {
    headerTitle: 'IR Studio — Firmware ESP8266 (Tryb Access Point + API REST + Captive Portal)',
    headerAuto: 'Wygenerowano automatycznie dla konfiguracji:',
    wifiModeLabel: 'Tryb Wi-Fi:',
    modeApSta: 'WIFI_AP_STA (AP + Domowe Wi-Fi)',
    modeApOnly: 'WIFI_AP (Samodzielny Punkt Dostępowy)',
    reqLibs: 'Wymagane biblioteki (Arduino Library Manager):',
    orWord: 'lub',
    hwDefaults: 'Domyślne ustawienia sprzętowe',
    fallbackComment: 'Prosty panel awaryjny serwowany prosto z ESP8266',
    panelTitle: 'ESP8266 Pilot IR — Tryb AP',
    panelDesc: 'Moduł działa jako punkt dostępowy. Użyj aplikacji IR Studio lub zapisz nową konfigurację AP poniżej.',
    panelLoadingNet: 'Odczyt informacji sieciowych...',
    panelSsidLabel: 'Nazwa sieci AP (SSID)',
    panelPassLabel: 'Hasło AP (min. 8 znaków lub puste = otwarta)',
    panelChLabel: 'Kanał Wi-Fi (1-13)',
    panelSaveBtn: 'Zapisz konfigurację AP i zrestartuj',
    panelTestBtn: 'Wyślij testowy sygnał NEC (Power)',
    panelOtaLink: 'Aktualizacja firmware przez Wi-Fi (OTA)',
    panelTestOk: 'Wysłano testowy sygnał IR!',
    panelTestErr: 'Błąd wysyłania',
    panelSaveOk: 'Zapisano! Połącz się ponownie z siecią AP.',
    panelSaveErr: 'Błąd zapisu',
    stConnected: 'Polaczono',
    stNoSsid: 'Nie znaleziono sieci (sprawdz SSID i czy to 2.4 GHz)',
    stWrongPass: 'Bledne haslo Wi-Fi',
    stFailed: 'Polaczenie odrzucone',
    stLost: 'Utracono polaczenie',
    stDisconnected: 'Rozlaczono',
    stIdle: 'Oczekiwanie (idle)',
    stCodePrefix: 'Kod statusu: ',
    staConnectedBanner: 'POLACZONO',
    mask: 'Maska:',
    gateway: 'Brama:',
    signal: 'Sygnal:',
    remoteLabel: 'Pilot:',
    modeLabel: 'Tryb:',
    errorWord: 'BLAD',
    hiddenWord: 'ukryta',
    passLabel: 'Haslo:',
    passWpa2: 'WPA2 (min. 8 znakow)',
    passOpen: 'Brak (siec otwarta)',
    channelLabel: 'Kanal:',
    onWord: 'WL',
    offWord: 'WYL',
    staNoSsid: 'Brak ustawionego SSID domowego Wi-Fi.',
    staConnecting: 'Laczenie z siecia ',
    approx15s: 'ok. 15 s',
    staFailed: 'Nie udalo sie polaczyc: ',
    staApStill: 'Tryb AP nadal dziala pod: http://',
    staRetryBg: 'Modul bedzie probowal polaczyc sie w tle...',
    txUniversalComment: 'Uniwersalne nadawanie każdego rozpoznanego protokołu <= 64 bit',
    txFallbackComment: 'Fallback: RAW, nieznane protokoły lub długie ramki klimatyzacji (>64 bit)',
    errNoJson: 'Brak danych JSON',
    errBadJson: 'Nieprawidłowy JSON',
    errUnsupported: 'Nieobslugiwany protokol lub brak danych RAW',
    errUnsupportedLog: 'Nieobslugiwany sygnal (brak RAW lub nieznany protokol): ',
    txSentLog: 'Wyslano: ',
    errNoData: 'Brak danych',
    timerCanceled: 'Anulowano timer uspienia',
    errTimerRange: 'Zakres czasu: 5s - 24h',
    timerSetLog: 'Ustawiono na ',
    errBadMacro: 'Nieprawidlowe makro',
    errEmptyMacro: 'Puste makro',
    rawInjectComment: 'Wstrzykujemy tablicę raw bezpośrednio',
    errJsonShort: 'Błąd JSON',
    cfgSavedLog: 'Zapisano nowa konfiguracje Wi-Fi/AP. Restart ESP8266...',
    bootTitle: 'IR Studio — ESP8266 Pilot IR',
    carrierLabel: 'Nosna:  ',
    corsComment: 'Obsługa CORS preflight (OPTIONS)',
    captiveComment: 'Captive Portal — przekierowanie nieznanych adresów na panel',
    mdnsAddr: 'Adres:',
    mdnsFail: 'Blad startu mDNS',
    otaLine: 'Aktualizacja HTTP: /update | ArduinoOTA: ',
    httpStarted: 'Serwer uruchomiony na porcie 80',
    httpEndpoints: 'Endpointy:',
    timerExecuted: 'Wykonano: ',
    staDetectComment: 'Wykrycie pozniejszego polaczenia lub rozlaczenia z routerem (STA)',
    staJoined: 'Polaczono z routerem!',
    staLost: 'Utracono polaczenie: ',
    irCaptured: 'Przechwycono: ',
  },
  en: {
    headerTitle: 'IR Studio — ESP8266 Firmware (Access Point + REST API + Captive Portal)',
    headerAuto: 'Auto-generated for configuration:',
    wifiModeLabel: 'Wi-Fi Mode:',
    modeApSta: 'WIFI_AP_STA (AP + Home Wi-Fi)',
    modeApOnly: 'WIFI_AP (Standalone Access Point)',
    reqLibs: 'Required libraries (Arduino Library Manager):',
    orWord: 'or',
    hwDefaults: 'Default hardware settings',
    fallbackComment: 'Simple fallback panel served directly from ESP8266',
    panelTitle: 'ESP8266 IR Remote — AP Mode',
    panelDesc: 'The module is running as an access point. Use the IR Studio app or save a new AP configuration below.',
    panelLoadingNet: 'Loading network info...',
    panelSsidLabel: 'AP network name (SSID)',
    panelPassLabel: 'AP password (min. 8 chars or empty = open)',
    panelChLabel: 'Wi-Fi channel (1-13)',
    panelSaveBtn: 'Save AP config and reboot',
    panelTestBtn: 'Send test NEC signal (Power)',
    panelOtaLink: 'Firmware update over Wi-Fi (OTA)',
    panelTestOk: 'Test IR signal sent!',
    panelTestErr: 'Send error',
    panelSaveOk: 'Saved! Reconnect to the AP network.',
    panelSaveErr: 'Save error',
    stConnected: 'Connected',
    stNoSsid: 'Network not found (check SSID and 2.4 GHz band)',
    stWrongPass: 'Wrong Wi-Fi password',
    stFailed: 'Connection rejected',
    stLost: 'Connection lost',
    stDisconnected: 'Disconnected',
    stIdle: 'Idle',
    stCodePrefix: 'Status code: ',
    staConnectedBanner: 'CONNECTED',
    mask: 'Mask:',
    gateway: 'Gateway:',
    signal: 'Signal:',
    remoteLabel: 'Remote:',
    modeLabel: 'Mode:',
    errorWord: 'ERROR',
    hiddenWord: 'hidden',
    passLabel: 'Password:',
    passWpa2: 'WPA2 (min. 8 chars)',
    passOpen: 'None (open network)',
    channelLabel: 'Channel:',
    onWord: 'ON',
    offWord: 'OFF',
    staNoSsid: 'No home Wi-Fi SSID configured.',
    staConnecting: 'Connecting to ',
    approx15s: 'approx. 15 s',
    staFailed: 'Connection failed: ',
    staApStill: 'AP mode is still active at: http://',
    staRetryBg: 'Will keep retrying in the background...',
    txUniversalComment: 'Universal transmit for any recognized protocol <= 64 bit',
    txFallbackComment: 'Fallback: RAW, unknown protocols, or long AC frames (>64 bit)',
    errNoJson: 'Missing JSON body',
    errBadJson: 'Invalid JSON',
    errUnsupported: 'Unsupported protocol or missing RAW data',
    errUnsupportedLog: 'Unsupported signal (no RAW or unknown protocol): ',
    txSentLog: 'Sent: ',
    errNoData: 'Missing data',
    timerCanceled: 'Sleep timer canceled',
    errTimerRange: 'Delay range: 5s - 24h',
    timerSetLog: 'Scheduled for ',
    errBadMacro: 'Invalid macro',
    errEmptyMacro: 'Empty macro',
    rawInjectComment: 'Inject the raw array directly',
    errJsonShort: 'JSON error',
    cfgSavedLog: 'Saved new Wi-Fi/AP config. Rebooting ESP8266...',
    bootTitle: 'IR Studio — ESP8266 IR Remote',
    carrierLabel: 'Carrier:',
    corsComment: 'CORS preflight handler (OPTIONS)',
    captiveComment: 'Captive Portal — redirect unknown addresses to the panel',
    mdnsAddr: 'Address:',
    mdnsFail: 'Failed to start mDNS',
    otaLine: 'HTTP update: /update | ArduinoOTA: ',
    httpStarted: 'Server started on port 80',
    httpEndpoints: 'Endpoints:',
    timerExecuted: 'Executed: ',
    staDetectComment: 'Detect subsequent router connect or disconnect (STA)',
    staJoined: 'Connected to router!',
    staLost: 'Connection lost: ',
    irCaptured: 'Captured: ',
  },
  de: {
    headerTitle: 'IR Studio — ESP8266-Firmware (Access Point + REST-API + Captive Portal)',
    headerAuto: 'Automatisch erstellt für Konfiguration:',
    wifiModeLabel: 'WLAN-Modus:',
    modeApSta: 'WIFI_AP_STA (AP + Heim-WLAN)',
    modeApOnly: 'WIFI_AP (Eigenständiger Access Point)',
    reqLibs: 'Erforderliche Bibliotheken (Arduino Library Manager):',
    orWord: 'oder',
    hwDefaults: 'Standard-Hardwareeinstellungen',
    fallbackComment: 'Einfaches Notfall-Panel direkt vom ESP8266',
    panelTitle: 'ESP8266 IR-Fernbedienung — AP-Modus',
    panelDesc: 'Das Modul läuft als Access Point. Nutzen Sie IR Studio oder speichern Sie unten eine neue AP-Konfiguration.',
    panelLoadingNet: 'Lade Netzwerkinfos...',
    panelSsidLabel: 'AP-Netzwerkname (SSID)',
    panelPassLabel: 'AP-Passwort (min. 8 Zeichen oder leer = offen)',
    panelChLabel: 'WLAN-Kanal (1-13)',
    panelSaveBtn: 'AP-Konfiguration speichern & neu starten',
    panelTestBtn: 'Test-NEC-Signal senden (Power)',
    panelOtaLink: 'Firmware-Update per WLAN (OTA)',
    panelTestOk: 'Test-IR-Signal gesendet!',
    panelTestErr: 'Sendefehler',
    panelSaveOk: 'Gespeichert! Bitte erneut mit dem AP verbinden.',
    panelSaveErr: 'Speicherfehler',
    stConnected: 'Verbunden',
    stNoSsid: 'Netzwerk nicht gefunden (SSID und 2.4 GHz pruefen)',
    stWrongPass: 'Falsches WLAN-Passwort',
    stFailed: 'Verbindung abgelehnt',
    stLost: 'Verbindung verloren',
    stDisconnected: 'Getrennt',
    stIdle: 'Bereit (idle)',
    stCodePrefix: 'Statuscode: ',
    staConnectedBanner: 'VERBUNDEN',
    mask: 'Maske:',
    gateway: 'Gateway:',
    signal: 'Signal:',
    remoteLabel: 'FB:',
    modeLabel: 'Modus:',
    errorWord: 'FEHLER',
    hiddenWord: 'versteckt',
    passLabel: 'Passwort:',
    passWpa2: 'WPA2 (min. 8 Zeichen)',
    passOpen: 'Keines (offenes Netz)',
    channelLabel: 'Kanal:',
    onWord: 'EIN',
    offWord: 'AUS',
    staNoSsid: 'Keine Heim-WLAN-SSID konfiguriert.',
    staConnecting: 'Verbinde mit ',
    approx15s: 'ca. 15 s',
    staFailed: 'Verbindung fehlgeschlagen: ',
    staApStill: 'AP-Modus ist weiterhin aktiv unter: http://',
    staRetryBg: 'Verbindungsversuche laufen im Hintergrund weiter...',
    txUniversalComment: 'Universelles Senden für jedes erkannte Protokoll <= 64 Bit',
    txFallbackComment: 'Fallback: RAW, unbekannte Protokolle oder lange AC-Frames (>64 Bit)',
    errNoJson: 'JSON-Daten fehlen',
    errBadJson: 'Ungültiges JSON',
    errUnsupported: 'Nicht unterstuetztes Protokoll oder fehlende RAW-Daten',
    errUnsupportedLog: 'Nicht unterstuetztes Signal (kein RAW oder unbekanntes Protokoll): ',
    txSentLog: 'Gesendet: ',
    errNoData: 'Daten fehlen',
    timerCanceled: 'Sleep-Timer abgebrochen',
    errTimerRange: 'Zeitbereich: 5s - 24h',
    timerSetLog: 'Geplant fuer ',
    errBadMacro: 'Ungueltiges Makro',
    errEmptyMacro: 'Leeres Makro',
    rawInjectComment: 'RAW-Array direkt in JSON einfügen',
    errJsonShort: 'JSON-Fehler',
    cfgSavedLog: 'Neue WLAN/AP-Konfiguration gespeichert. ESP8266 startet neu...',
    bootTitle: 'IR Studio — ESP8266 IR-Fernbedienung',
    carrierLabel: 'Traeger:',
    corsComment: 'CORS-Preflight-Handler (OPTIONS)',
    captiveComment: 'Captive Portal — unbekannte Adressen auf das Panel umleiten',
    mdnsAddr: 'Adresse:',
    mdnsFail: 'mDNS-Start fehlgeschlagen',
    otaLine: 'HTTP-Update: /update | ArduinoOTA: ',
    httpStarted: 'Server auf Port 80 gestartet',
    httpEndpoints: 'Endpunkte:',
    timerExecuted: 'Ausgefuehrt: ',
    staDetectComment: 'Spätere Router-Verbindung oder -Trennung erkennen (STA)',
    staJoined: 'Mit Router verbunden!',
    staLost: 'Verbindung verloren: ',
    irCaptured: 'Erfasst: ',
  },
  fr: {
    headerTitle: 'IR Studio — Firmware ESP8266 (Point d’accès + API REST + Portail captif)',
    headerAuto: 'Généré automatiquement pour la configuration :',
    wifiModeLabel: 'Mode Wi-Fi :',
    modeApSta: 'WIFI_AP_STA (AP + Wi-Fi maison)',
    modeApOnly: 'WIFI_AP (Point d’accès autonome)',
    reqLibs: 'Bibliothèques requises (Arduino Library Manager) :',
    orWord: 'ou',
    hwDefaults: 'Paramètres matériels par défaut',
    fallbackComment: 'Panneau de secours simple servi directement par l’ESP8266',
    panelTitle: 'Télécommande IR ESP8266 — Mode AP',
    panelDesc: 'Le module fonctionne en point d’accès. Utilisez IR Studio ou enregistrez une nouvelle config AP ci-dessous.',
    panelLoadingNet: 'Lecture des infos réseau...',
    panelSsidLabel: 'Nom du réseau AP (SSID)',
    panelPassLabel: 'Mot de passe AP (min. 8 car. ou vide = ouvert)',
    panelChLabel: 'Canal Wi-Fi (1-13)',
    panelSaveBtn: 'Enregistrer la config AP et redémarrer',
    panelTestBtn: 'Envoyer un signal test NEC (Power)',
    panelOtaLink: 'Mise à jour firmware par Wi-Fi (OTA)',
    panelTestOk: 'Signal IR test envoyé !',
    panelTestErr: 'Erreur d’envoi',
    panelSaveOk: 'Enregistré ! Reconnectez-vous au réseau AP.',
    panelSaveErr: 'Erreur d’enregistrement',
    stConnected: 'Connecte',
    stNoSsid: 'Reseau introuvable (verifiez le SSID et le 2.4 GHz)',
    stWrongPass: 'Mot de passe Wi-Fi incorrect',
    stFailed: 'Connexion refusee',
    stLost: 'Connexion perdue',
    stDisconnected: 'Deconnecte',
    stIdle: 'En attente (idle)',
    stCodePrefix: 'Code statut : ',
    staConnectedBanner: 'CONNECTE',
    mask: 'Masque :',
    gateway: 'Passerelle :',
    signal: 'Signal :',
    remoteLabel: 'Telec. :',
    modeLabel: 'Mode :',
    errorWord: 'ERREUR',
    hiddenWord: 'masque',
    passLabel: 'Mot de passe :',
    passWpa2: 'WPA2 (min. 8 car.)',
    passOpen: 'Aucun (reseau ouvert)',
    channelLabel: 'Canal :',
    onWord: 'ON',
    offWord: 'OFF',
    staNoSsid: 'Aucun SSID Wi-Fi domestique configure.',
    staConnecting: 'Connexion a ',
    approx15s: 'env. 15 s',
    staFailed: 'Echec de connexion : ',
    staApStill: 'Le mode AP reste actif sur : http://',
    staRetryBg: 'Nouvelles tentatives en arriere-plan...',
    txUniversalComment: 'Émission universelle pour tout protocole reconnu <= 64 bits',
    txFallbackComment: 'Fallback : RAW, protocoles inconnus ou longues trames clim (>64 bits)',
    errNoJson: 'Corps JSON manquant',
    errBadJson: 'JSON invalide',
    errUnsupported: 'Protocole non pris en charge ou donnees RAW manquantes',
    errUnsupportedLog: 'Signal non pris en charge (sans RAW ou protocole inconnu) : ',
    txSentLog: 'Envoye : ',
    errNoData: 'Donnees manquantes',
    timerCanceled: 'Minuterie annulee',
    errTimerRange: 'Plage : 5s - 24h',
    timerSetLog: 'Programmee pour ',
    errBadMacro: 'Macro invalide',
    errEmptyMacro: 'Macro vide',
    rawInjectComment: 'Injecte directement le tableau raw',
    errJsonShort: 'Erreur JSON',
    cfgSavedLog: 'Nouvelle config Wi-Fi/AP enregistree. Redemarrage ESP8266...',
    bootTitle: 'IR Studio — Telecommande IR ESP8266',
    carrierLabel: 'Porteuse :',
    corsComment: 'Gestion CORS preflight (OPTIONS)',
    captiveComment: 'Portail captif — redirige les adresses inconnues vers le panneau',
    mdnsAddr: 'Adresse :',
    mdnsFail: 'Echec demarrage mDNS',
    otaLine: 'Mise a jour HTTP : /update | ArduinoOTA : ',
    httpStarted: 'Serveur demarre sur le port 80',
    httpEndpoints: 'Endpoints :',
    timerExecuted: 'Execute : ',
    staDetectComment: 'Détection d’une connexion ou déconnexion ultérieure au routeur (STA)',
    staJoined: 'Connecte au routeur !',
    staLost: 'Connexion perdue : ',
    irCaptured: 'Capture : ',
  },
  uk: {
    headerTitle: 'IR Studio — Прошивка ESP8266 (Точка доступу + REST API + Captive Portal)',
    headerAuto: 'Згенеровано автоматично для конфігурації:',
    wifiModeLabel: 'Режим Wi-Fi:',
    modeApSta: 'WIFI_AP_STA (AP + Домашній Wi-Fi)',
    modeApOnly: 'WIFI_AP (Окрема точка доступу)',
    reqLibs: 'Необхідні бібліотеки (Arduino Library Manager):',
    orWord: 'або',
    hwDefaults: 'Стандартні апаратні налаштування',
    fallbackComment: 'Проста резервна панель безпосередньо з ESP8266',
    panelTitle: 'ESP8266 ІЧ-пульт — Режим AP',
    panelDesc: 'Модуль працює як точка доступу. Використовуйте IR Studio або збережіть нову конфігурацію AP нижче.',
    panelLoadingNet: 'Зчитування даних мережі...',
    panelSsidLabel: 'Назва мережі AP (SSID)',
    panelPassLabel: 'Пароль AP (мін. 8 симв. або порожньо = відкрита)',
    panelChLabel: 'Канал Wi-Fi (1-13)',
    panelSaveBtn: 'Зберегти налаштування AP і перезапустити',
    panelTestBtn: 'Надіслати тестовий сигнал NEC (Power)',
    panelOtaLink: 'Оновлення прошивки через Wi-Fi (OTA)',
    panelTestOk: 'Тестовий ІЧ-сигнал надіслано!',
    panelTestErr: 'Помилка надсилання',
    panelSaveOk: 'Збережено! Підключіться повторно до мережі AP.',
    panelSaveErr: 'Помилка збереження',
    stConnected: 'Connected',
    stNoSsid: 'Network not found (check SSID and 2.4 GHz)',
    stWrongPass: 'Wrong Wi-Fi password',
    stFailed: 'Connection rejected',
    stLost: 'Connection lost',
    stDisconnected: 'Disconnected',
    stIdle: 'Idle',
    stCodePrefix: 'Status code: ',
    staConnectedBanner: 'CONNECTED',
    mask: 'Mask:',
    gateway: 'Gateway:',
    signal: 'Signal:',
    remoteLabel: 'Remote:',
    modeLabel: 'Mode:',
    errorWord: 'ERROR',
    hiddenWord: 'hidden',
    passLabel: 'Password:',
    passWpa2: 'WPA2 (min. 8 chars)',
    passOpen: 'None (open network)',
    channelLabel: 'Channel:',
    onWord: 'ON',
    offWord: 'OFF',
    staNoSsid: 'No home Wi-Fi SSID configured.',
    staConnecting: 'Connecting to ',
    approx15s: 'прибл. 15 с',
    staFailed: 'Connection failed: ',
    staApStill: 'AP mode is still active at: http://',
    staRetryBg: 'Retrying in background...',
    txUniversalComment: 'Універсальна передача будь-якого розпізнаного протоколу <= 64 біт',
    txFallbackComment: 'Fallback: RAW, невідомі протоколи або довгі кадри кондиціонера (>64 біт)',
    errNoJson: 'Missing JSON body',
    errBadJson: 'Invalid JSON',
    errUnsupported: 'Unsupported protocol or missing RAW data',
    errUnsupportedLog: 'Unsupported signal (no RAW or unknown protocol): ',
    txSentLog: 'Sent: ',
    errNoData: 'Missing data',
    timerCanceled: 'Sleep timer canceled',
    errTimerRange: 'Delay range: 5s - 24h',
    timerSetLog: 'Scheduled for ',
    errBadMacro: 'Invalid macro',
    errEmptyMacro: 'Empty macro',
    rawInjectComment: 'Вставляємо масив raw безпосередньо',
    errJsonShort: 'JSON error',
    cfgSavedLog: 'Saved new Wi-Fi/AP config. Rebooting ESP8266...',
    bootTitle: 'IR Studio — ESP8266 IR Remote',
    carrierLabel: 'Carrier:',
    corsComment: 'Обробка CORS preflight (OPTIONS)',
    captiveComment: 'Captive Portal — перенаправлення невідомих адрес на панель',
    mdnsAddr: 'Address:',
    mdnsFail: 'Failed to start mDNS',
    otaLine: 'HTTP update: /update | ArduinoOTA: ',
    httpStarted: 'Server started on port 80',
    httpEndpoints: 'Endpoints:',
    timerExecuted: 'Executed: ',
    staDetectComment: 'Виявлення подальшого підключення або відключення від роутера (STA)',
    staJoined: 'Connected to router!',
    staLost: 'Connection lost: ',
    irCaptured: 'Captured: ',
  },
  es: {
    headerTitle: 'IR Studio — Firmware ESP8266 (Access Point + API REST + Portal Cautivo)',
    headerAuto: 'Generado automáticamente para la configuración:',
    wifiModeLabel: 'Modo Wi-Fi:',
    modeApSta: 'WIFI_AP_STA (AP + Wi-Fi doméstico)',
    modeApOnly: 'WIFI_AP (Punto de acceso independiente)',
    reqLibs: 'Bibliotecas requeridas (Arduino Library Manager):',
    orWord: 'o',
    hwDefaults: 'Ajustes de hardware predeterminados',
    fallbackComment: 'Panel de respaldo sencillo servido directamente desde ESP8266',
    panelTitle: 'Mando IR ESP8266 — Modo AP',
    panelDesc: 'El módulo funciona como punto de acceso. Usa IR Studio o guarda una nueva configuración AP abajo.',
    panelLoadingNet: 'Leyendo información de red...',
    panelSsidLabel: 'Nombre de red AP (SSID)',
    panelPassLabel: 'Contraseña AP (mín. 8 car. o vacía = abierta)',
    panelChLabel: 'Canal Wi-Fi (1-13)',
    panelSaveBtn: 'Guardar config. AP y reiniciar',
    panelTestBtn: 'Enviar señal NEC de prueba (Power)',
    panelOtaLink: 'Actualización de firmware por Wi-Fi (OTA)',
    panelTestOk: '¡Señal IR de prueba enviada!',
    panelTestErr: 'Error de envío',
    panelSaveOk: '¡Guardado! Vuelve a conectarte a la red AP.',
    panelSaveErr: 'Error al guardar',
    stConnected: 'Conectado',
    stNoSsid: 'Red no encontrada (revisa el SSID y 2.4 GHz)',
    stWrongPass: 'Contrasena Wi-Fi incorrecta',
    stFailed: 'Conexion rechazada',
    stLost: 'Conexion perdida',
    stDisconnected: 'Desconectado',
    stIdle: 'En espera (idle)',
    stCodePrefix: 'Codigo de estado: ',
    staConnectedBanner: 'CONECTADO',
    mask: 'Mascara:',
    gateway: 'Puerta:',
    signal: 'Senal:',
    remoteLabel: 'Mando:',
    modeLabel: 'Modo:',
    errorWord: 'ERROR',
    hiddenWord: 'oculta',
    passLabel: 'Clave:',
    passWpa2: 'WPA2 (min. 8 car.)',
    passOpen: 'Ninguna (red abierta)',
    channelLabel: 'Canal:',
    onWord: 'ON',
    offWord: 'OFF',
    staNoSsid: 'No hay SSID de Wi-Fi domestico configurado.',
    staConnecting: 'Conectando a ',
    approx15s: 'aprox. 15 s',
    staFailed: 'Fallo de conexion: ',
    staApStill: 'El modo AP sigue activo en: http://',
    staRetryBg: 'Reintentando en segundo plano...',
    txUniversalComment: 'Emisión universal para cualquier protocolo reconocido <= 64 bits',
    txFallbackComment: 'Fallback: RAW, protocolos desconocidos o tramas AC largas (>64 bits)',
    errNoJson: 'Falta cuerpo JSON',
    errBadJson: 'JSON invalido',
    errUnsupported: 'Protocolo no soportado o faltan datos RAW',
    errUnsupportedLog: 'Senal no soportada (sin RAW o protocolo desconocido): ',
    txSentLog: 'Enviado: ',
    errNoData: 'Faltan datos',
    timerCanceled: 'Temporizador cancelado',
    errTimerRange: 'Rango: 5s - 24h',
    timerSetLog: 'Programado en ',
    errBadMacro: 'Macro invalida',
    errEmptyMacro: 'Macro vacia',
    rawInjectComment: 'Insertar el array raw directamente',
    errJsonShort: 'Error JSON',
    cfgSavedLog: 'Nueva config Wi-Fi/AP guardada. Reiniciando ESP8266...',
    bootTitle: 'IR Studio — Mando IR ESP8266',
    carrierLabel: 'Portadora:',
    corsComment: 'Manejo CORS preflight (OPTIONS)',
    captiveComment: 'Portal cautivo — redirige direcciones desconocidas al panel',
    mdnsAddr: 'Direccion:',
    mdnsFail: 'Fallo al iniciar mDNS',
    otaLine: 'Actualizacion HTTP: /update | ArduinoOTA: ',
    httpStarted: 'Servidor iniciado en el puerto 80',
    httpEndpoints: 'Endpoints:',
    timerExecuted: 'Ejecutado: ',
    staDetectComment: 'Detectar conexión o desconexión posterior con el router (STA)',
    staJoined: 'Conectado al router!',
    staLost: 'Conexion perdida: ',
    irCaptured: 'Capturado: ',
  },
  pt: {
    headerTitle: 'IR Studio — Firmware ESP8266 (Access Point + API REST + Portal Cativo)',
    headerAuto: 'Gerado automaticamente para a configuração:',
    wifiModeLabel: 'Modo Wi-Fi:',
    modeApSta: 'WIFI_AP_STA (AP + Wi-Fi doméstico)',
    modeApOnly: 'WIFI_AP (Ponto de acesso independente)',
    reqLibs: 'Bibliotecas necessárias (Arduino Library Manager):',
    orWord: 'ou',
    hwDefaults: 'Definições de hardware predefinidas',
    fallbackComment: 'Painel de recurso simples servido diretamente pelo ESP8266',
    panelTitle: 'Comando IR ESP8266 — Modo AP',
    panelDesc: 'O módulo funciona como ponto de acesso. Use o IR Studio ou guarde uma nova config. AP abaixo.',
    panelLoadingNet: 'A ler informações de rede...',
    panelSsidLabel: 'Nome da rede AP (SSID)',
    panelPassLabel: 'Palavra-passe AP (mín. 8 car. ou vazia = aberta)',
    panelChLabel: 'Canal Wi-Fi (1-13)',
    panelSaveBtn: 'Guardar config. AP e reiniciar',
    panelTestBtn: 'Enviar sinal NEC de teste (Power)',
    panelOtaLink: 'Atualização de firmware por Wi-Fi (OTA)',
    panelTestOk: 'Sinal IR de teste enviado!',
    panelTestErr: 'Erro de envio',
    panelSaveOk: 'Guardado! Volte a ligar-se à rede AP.',
    panelSaveErr: 'Erro ao guardar',
    stConnected: 'Ligado',
    stNoSsid: 'Rede nao encontrada (verifique o SSID e 2.4 GHz)',
    stWrongPass: 'Palavra-passe Wi-Fi incorreta',
    stFailed: 'Ligacao recusada',
    stLost: 'Ligacao perdida',
    stDisconnected: 'Desligado',
    stIdle: 'Em espera (idle)',
    stCodePrefix: 'Codigo de estado: ',
    staConnectedBanner: 'LIGADO',
    mask: 'Mascara:',
    gateway: 'Gateway:',
    signal: 'Sinal:',
    remoteLabel: 'Comando:',
    modeLabel: 'Modo:',
    errorWord: 'ERRO',
    hiddenWord: 'oculta',
    passLabel: 'Chave:',
    passWpa2: 'WPA2 (min. 8 car.)',
    passOpen: 'Nenhuma (rede aberta)',
    channelLabel: 'Canal:',
    onWord: 'ON',
    offWord: 'OFF',
    staNoSsid: 'Sem SSID de Wi-Fi domestico configurado.',
    staConnecting: 'A ligar a ',
    approx15s: 'aprox. 15 s',
    staFailed: 'Falha na ligacao: ',
    staApStill: 'O modo AP continua ativo em: http://',
    staRetryBg: 'A tentar novamente em segundo plano...',
    txUniversalComment: 'Emissão universal para qualquer protocolo reconhecido <= 64 bits',
    txFallbackComment: 'Fallback: RAW, protocolos desconhecidos ou tramas AC longas (>64 bits)',
    errNoJson: 'Falta corpo JSON',
    errBadJson: 'JSON invalido',
    errUnsupported: 'Protocolo nao suportado ou dados RAW em falta',
    errUnsupportedLog: 'Sinal nao suportado (sem RAW ou protocolo desconhecido): ',
    txSentLog: 'Enviado: ',
    errNoData: 'Dados em falta',
    timerCanceled: 'Temporizador cancelado',
    errTimerRange: 'Intervalo: 5s - 24h',
    timerSetLog: 'Agendado para ',
    errBadMacro: 'Macro invalida',
    errEmptyMacro: 'Macro vazia',
    rawInjectComment: 'Injetar o array raw diretamente',
    errJsonShort: 'Erro JSON',
    cfgSavedLog: 'Nova config Wi-Fi/AP guardada. A reiniciar ESP8266...',
    bootTitle: 'IR Studio — Comando IR ESP8266',
    carrierLabel: 'Portadora:',
    corsComment: 'Tratamento CORS preflight (OPTIONS)',
    captiveComment: 'Portal cativo — redireciona endereços desconhecidos para o painel',
    mdnsAddr: 'Endereco:',
    mdnsFail: 'Falha ao iniciar mDNS',
    otaLine: 'Atualizacao HTTP: /update | ArduinoOTA: ',
    httpStarted: 'Servidor iniciado na porta 80',
    httpEndpoints: 'Endpoints:',
    timerExecuted: 'Executado: ',
    staDetectComment: 'Detetar ligação ou perda de ligação posterior ao router (STA)',
    staJoined: 'Ligado ao router!',
    staLost: 'Ligacao perdida: ',
    irCaptured: 'Captado: ',
  },
  it: {
    headerTitle: 'IR Studio — Firmware ESP8266 (Access Point + API REST + Captive Portal)',
    headerAuto: 'Generato automaticamente per la configurazione:',
    wifiModeLabel: 'Modalità Wi-Fi:',
    modeApSta: 'WIFI_AP_STA (AP + Wi-Fi domestico)',
    modeApOnly: 'WIFI_AP (Access Point indipendente)',
    reqLibs: 'Librerie richieste (Arduino Library Manager):',
    orWord: 'o',
    hwDefaults: 'Impostazioni hardware predefinite',
    fallbackComment: 'Semplice pannello di emergenza servito direttamente da ESP8266',
    panelTitle: 'Telecomando IR ESP8266 — Modalità AP',
    panelDesc: 'Il modulo funziona come access point. Usa IR Studio o salva una nuova configurazione AP qui sotto.',
    panelLoadingNet: 'Lettura info di rete...',
    panelSsidLabel: 'Nome rete AP (SSID)',
    panelPassLabel: 'Password AP (min. 8 car. o vuota = aperta)',
    panelChLabel: 'Canale Wi-Fi (1-13)',
    panelSaveBtn: 'Salva config. AP e riavvia',
    panelTestBtn: 'Invia segnale NEC di test (Power)',
    panelOtaLink: 'Aggiornamento firmware via Wi-Fi (OTA)',
    panelTestOk: 'Segnale IR di test inviato!',
    panelTestErr: 'Errore di invio',
    panelSaveOk: 'Salvato! Riconnettiti alla rete AP.',
    panelSaveErr: 'Errore di salvataggio',
    stConnected: 'Connesso',
    stNoSsid: 'Rete non trovata (controlla SSID e 2.4 GHz)',
    stWrongPass: 'Password Wi-Fi errata',
    stFailed: 'Connessione rifiutata',
    stLost: 'Connessione persa',
    stDisconnected: 'Disconnesso',
    stIdle: 'In attesa (idle)',
    stCodePrefix: 'Codice stato: ',
    staConnectedBanner: 'CONNESSO',
    mask: 'Maschera:',
    gateway: 'Gateway:',
    signal: 'Segnale:',
    remoteLabel: 'Telec.:',
    modeLabel: 'Modalita:',
    errorWord: 'ERRORE',
    hiddenWord: 'nascosta',
    passLabel: 'Password:',
    passWpa2: 'WPA2 (min. 8 car.)',
    passOpen: 'Nessuna (rete aperta)',
    channelLabel: 'Canale:',
    onWord: 'ON',
    offWord: 'OFF',
    staNoSsid: 'Nessun SSID Wi-Fi domestico configurato.',
    staConnecting: 'Connessione a ',
    approx15s: 'circa 15 s',
    staFailed: 'Connessione fallita: ',
    staApStill: 'La modalita AP resta attiva su: http://',
    staRetryBg: 'Nuovi tentativi in background...',
    txUniversalComment: 'Trasmissione universale per ogni protocollo riconosciuto <= 64 bit',
    txFallbackComment: 'Fallback: RAW, protocolli sconosciuti o frame AC lunghi (>64 bit)',
    errNoJson: 'Corpo JSON mancante',
    errBadJson: 'JSON non valido',
    errUnsupported: 'Protocollo non supportato o dati RAW mancanti',
    errUnsupportedLog: 'Segnale non supportato (senza RAW o protocollo sconosciuto): ',
    txSentLog: 'Inviato: ',
    errNoData: 'Dati mancanti',
    timerCanceled: 'Timer annullato',
    errTimerRange: 'Intervallo: 5s - 24h',
    timerSetLog: 'Programmato per ',
    errBadMacro: 'Macro non valida',
    errEmptyMacro: 'Macro vuota',
    rawInjectComment: 'Inserire direttamente la matrice raw',
    errJsonShort: 'Errore JSON',
    cfgSavedLog: 'Nuova config Wi-Fi/AP salvata. Riavvio ESP8266...',
    bootTitle: 'IR Studio — Telecomando IR ESP8266',
    carrierLabel: 'Portante:',
    corsComment: 'Gestione CORS preflight (OPTIONS)',
    captiveComment: 'Captive Portal — reindirizza indirizzi sconosciuti al pannello',
    mdnsAddr: 'Indirizzo:',
    mdnsFail: 'Avvio mDNS fallito',
    otaLine: 'Aggiornamento HTTP: /update | ArduinoOTA: ',
    httpStarted: 'Server avviato sulla porta 80',
    httpEndpoints: 'Endpoint:',
    timerExecuted: 'Eseguito: ',
    staDetectComment: 'Rileva connessione o disconnessione successiva dal router (STA)',
    staJoined: 'Connesso al router!',
    staLost: 'Connessione persa: ',
    irCaptured: 'Acquisito: ',
  },
};

export function generateEsp8266Firmware(config: APConfig, lang: string = 'pl'): string {
  const effectiveLang: FirmwareLang = lang in FW_TEXT ? (lang as FirmwareLang) : 'en';
  const L = FW_TEXT[effectiveLang];
  const apSsid = escapeCppString(config.apSsid || 'ESP-IR-Pilot');
  const apPass = config.apOpenNetwork ? '' : escapeCppString(config.apPassword || 'pilot1234');
  const staSsid = escapeCppString(config.staSsid || '');
  const staPass = escapeCppString(config.staPassword || '');
  const mdnsHost = escapeCppString(sanitizeMdnsHostname(config.mdnsHostname));
  const apIpList = ipToCommaList(config.apIp, '192, 168, 4, 1');
  const apGwList = ipToCommaList(config.apGateway, '192, 168, 4, 1');
  const apSubList = ipToCommaList(config.apSubnet, '255, 255, 255, 0');

  return `/*
 * ${L.headerTitle}
 * ${L.headerAuto}
 *   ${L.wifiModeLabel} ${config.wifiMode === 'AP_STA' ? L.modeApSta : L.modeApOnly}
 *   AP SSID:    ${config.apSsid}
 *   AP IP:      ${config.apIp}
 *   mDNS / OTA: http://${mdnsHost}.local (${mdnsHost})
 *   IR TX Pin:  GPIO${config.irTxPin}
 *   IR RX Pin:  GPIO${config.irRxPin}
 *
 * ${L.reqLibs}
 *   1. IRremoteESP8266 (>= 2.8.6) by crankyoldgit
 *   2. ArduinoJson (>= 6.21 ${L.orWord} 7.x) by Benoit Blanchon
 */

#include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>
#include <DNSServer.h>
#include <ESP8266mDNS.h>
#include <ESP8266HTTPUpdateServer.h>
#include <ArduinoOTA.h>
#include <LittleFS.h>
#include <ArduinoJson.h>
#include <IRremoteESP8266.h>
#include <IRsend.h>
#include <IRrecv.h>
#include <IRutils.h>

// ${L.hwDefaults}
#define DEFAULT_IR_TX_PIN ${config.irTxPin}
#define DEFAULT_IR_RX_PIN ${config.irRxPin}
#define STATUS_LED_PIN    ${config.statusLedPin}
#define IR_KHZ            ${config.irFrequencyKhz || 38}
#define CAPTURE_BUF_SIZE  1024
#define IR_TIMEOUT_MS     50

struct NetworkConfig {
  String apSsid = "${apSsid}";
  String apPass = "${apPass}";
  bool apHidden = ${config.apHidden ? 'true' : 'false'};
  uint8_t apChannel = ${config.apChannel};
  uint8_t apMaxClients = ${config.apMaxClients};
  String apIp = "${escapeCppString(config.apIp)}";
  String apGateway = "${escapeCppString(config.apGateway)}";
  String apSubnet = "${escapeCppString(config.apSubnet)}";
  bool captivePortal = ${config.captivePortal ? 'true' : 'false'};
  String wifiMode = "${config.wifiMode}";
  String staSsid = "${staSsid}";
  String staPass = "${staPass}";
  String mdnsHost = "${mdnsHost}";
  uint8_t txPin = DEFAULT_IR_TX_PIN;
  uint8_t rxPin = DEFAULT_IR_RX_PIN;
};

NetworkConfig cfg;
ESP8266WebServer server(80);
ESP8266HTTPUpdateServer httpUpdater;
DNSServer dnsServer;

IRsend* irsend = nullptr;
IRrecv* irrecv = nullptr;
decode_results results;

bool learnModeActive = false;
bool hasCapturedFrame = false;
String capturedProtocol = "UNKNOWN";
String capturedCode = "0x0";
uint16_t capturedBits = 0;
String capturedRawJson = "[]";
bool lastStaConnected = false;

bool sleepTimerActive = false;
uint32_t sleepTimerDeadlineMs = 0;
String sleepTimerLabel = "";
String sleepTimerProto = "NEC";
String sleepTimerCode = "0x0";
uint16_t sleepTimerBits = 32;
uint16_t sleepTimerRepeat = 1;
uint16_t sleepTimerKhz = IR_KHZ;
uint16_t* sleepTimerRaw = nullptr;
uint16_t sleepTimerRawLen = 0;

void clearSleepTimerRaw() {
  if (sleepTimerRaw != nullptr) {
    delete[] sleepTimerRaw;
    sleepTimerRaw = nullptr;
  }
  sleepTimerRawLen = 0;
}

// ${L.fallbackComment} (http://${config.apIp})
const char INDEX_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html><html lang="${effectiveLang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ESP8266 IR AP</title>
<style>
body{font-family:system-ui,sans-serif;background:#f4f5f7;color:#18181b;margin:0;padding:16px}
.box{max-width:440px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:20px}
h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#52525b;margin:0 0 16px}
label{display:block;font-size:12px;font-weight:600;margin:12px 0 4px}
input,select{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d4d4d8;border-radius:10px;font-size:14px}
button{width:100%;margin-top:16px;padding:12px;border:0;border-radius:10px;background:#18181b;color:#fff;font-weight:600;font-size:14px;cursor:pointer}
.btn-accent{background:#ea580c}
.rm-wrap{margin:0 0 14px;padding:12px;background:#18181b;border-radius:14px;color:#fff}
.rm-tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid #27272a}
.rm-tab{width:auto;margin:0;padding:6px 10px;border-radius:8px;background:#27272a;color:#d4d4d8;font-size:12px;white-space:nowrap;flex-shrink:0}
.rm-tab.act{background:#ea580c;color:#fff}
.rm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.rm-btn{width:100%;margin:0;padding:10px 6px;min-height:46px;border-radius:10px;background:#27272a;color:#f4f4f5;font-size:12px;line-height:1.2;word-break:break-word}
.rm-btn.c-orange{background:#ea580c}.rm-btn.c-red{background:#dc2626}.rm-btn.c-emerald{background:#059669}.rm-btn.c-blue{background:#2563eb}.rm-btn.c-violet{background:#7c3aed}.rm-btn.c-amber{background:#d97706;color:#18181b}
.rm-dual{display:flex;flex-direction:column;gap:4px;background:#27272a;padding:4px;border-radius:10px;text-align:center}
.rm-dual span{font-size:10px;color:#a1a1aa}
.rm-dual button{width:100%;margin:0;padding:6px;min-height:32px;border-radius:7px;background:#18181b;color:#fff;font-size:12px}
.rm-status{font-size:11px;color:#a1a1aa;margin-top:8px;min-height:14px}
.pilot-cta{display:none;text-align:center;margin:0 0 12px;padding:11px;border-radius:10px;background:#ea580c;color:#fff;text-decoration:none;font-size:14px;font-weight:700}
</style></head><body><div class="box">
<h1>${L.panelTitle}</h1>
<p>${L.panelDesc}</p>
<a id="pilotLink" class="pilot-cta" href="/pilot">Pilot HTML</a>
<div id="compactRemotes" class="rm-wrap" style="display:none">
  <div id="rmTabs" class="rm-tabs"></div>
  <div id="rmGrid" class="rm-grid"></div>
  <div id="rmStatus" class="rm-status"></div>
</div>
<div id="netInfo" style="margin:0 0 14px;padding:10px 12px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:10px;font-size:12px;font-family:monospace;line-height:1.5;color:#27272a">${L.panelLoadingNet}</div>
<form id="f">
<label>${L.panelSsidLabel}</label><input id="ssid" value="${apSsid}" required>
<label>${L.panelPassLabel}</label><input id="pass" type="password" value="${apPass}">
<label>${L.panelChLabel}</label><input id="ch" type="number" min="1" max="13" value="${config.apChannel}">
<button type="submit">${L.panelSaveBtn}</button>
</form>
<button class="btn-accent" onclick="testSend()">${L.panelTestBtn}</button>
<a href="/update" style="display:block;text-align:center;margin-top:10px;padding:10px;border:1px solid #d4d4d8;border-radius:10px;color:#27272a;text-decoration:none;font-size:13px;font-weight:600">${L.panelOtaLink}</a>
<p id="msg" style="margin-top:12px;font-size:13px"></p>
<script>
var rmDevs=[],rmIdx=0;
function rmColorCls(c){
  if(c==='orange'||c==='red'||c==='emerald'||c==='blue'||c==='violet'||c==='amber')return ' c-'+c;
  return '';
}
function sendCompact(lbl,s){
  var st=document.getElementById('rmStatus');
  if(!s)return;
  var body={protocol:s.p||'NEC',code:s.c||'0x0',bits:s.b||32,repeat:1,frequencyKhz:s.k||38};
  if(Array.isArray(s.w)&&s.w.length)body.raw=s.w;
  fetch('/api/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){st.textContent=r.ok?('OK: '+lbl+' ('+body.code+')'):('HTTP '+r.status);})
    .catch(function(){st.textContent='ERR: '+lbl;});
}
function renderCompact(){
  var tabs=document.getElementById('rmTabs');
  var grid=document.getElementById('rmGrid');
  tabs.textContent='';grid.textContent='';
  rmDevs.forEach(function(dev,i){
    var b=document.createElement('button');
    b.type='button';
    b.className='rm-tab'+(i===rmIdx?' act':'');
    b.textContent=dev.name||('#'+(i+1));
    b.onclick=function(){rmIdx=i;renderCompact();};
    tabs.appendChild(b);
  });
  var cur=rmDevs[rmIdx];
  if(!cur||!Array.isArray(cur.buttons))return;
  cur.buttons.forEach(function(btn){
    if(btn.r==='d'){
      var wrap=document.createElement('div');
      wrap.className='rm-dual';
      var b1=document.createElement('button');
      b1.type='button';b1.textContent=btn.pl||'+';
      b1.onclick=function(){sendCompact((btn.l||'')+' '+(btn.pl||'+'),btn.s1);};
      var lbl=document.createElement('span');lbl.textContent=btn.l||'';
      var b2=document.createElement('button');
      b2.type='button';b2.textContent=btn.sl||'-';
      b2.onclick=function(){sendCompact((btn.l||'')+' '+(btn.sl||'-'),btn.s2);};
      wrap.appendChild(b1);wrap.appendChild(lbl);wrap.appendChild(b2);
      grid.appendChild(wrap);
    }else{
      var el=document.createElement('button');
      el.type='button';
      el.className='rm-btn'+rmColorCls(btn.c);
      el.textContent=btn.l||'?';
      el.onclick=function(){sendCompact(btn.l||'',btn.s1);};
      grid.appendChild(el);
    }
  });
}
(async function(){
  try{
    const r=await fetch('/api/info');
    if(!r.ok)return;
    const d=await r.json();
    let txt='AP: http://'+d.ip;
    if(d.staConnected&&d.staIp)txt+='\\nSTA: http://'+d.staIp+' ('+d.staRssi+' dBm)';
    if(d.mdns)txt+='\\nmDNS: http://'+d.mdns;
    if(d.fsTotalBytes>0)txt+='\\nLittleFS: '+Math.round((d.fsUsedBytes||0)/1024)+' / '+Math.round(d.fsTotalBytes/1024)+' KB';
    const el=document.getElementById('netInfo');
    el.style.whiteSpace='pre-line';
    el.textContent=txt;
    if(d.hasPilotHtml){
      const pl=document.getElementById('pilotLink');
      pl.style.display='block';
      pl.textContent='Pilot HTML ('+((d.pilotHtmlBytes||0)/1024).toFixed(1)+' KB)';
    }
    if(d.hasRemotesJson){
      const rr=await fetch('/api/remotes');
      if(rr.ok){
        const list=await rr.json();
        if(Array.isArray(list)&&list.length){
          rmDevs=list;
          document.getElementById('compactRemotes').style.display='block';
          renderCompact();
        }
      }
    }
  }catch(e){}
})();
async function testSend(){
  const r=await fetch('/api/send',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({protocol:'NEC',code:'0x20DF10EF',bits:32,repeat:1})});
  document.getElementById('msg').textContent=r.ok?'${L.panelTestOk}':'${L.panelTestErr}';
}
document.getElementById('f').onsubmit=async(e)=>{e.preventDefault();
  const body={apSsid:ssid.value,apPassword:pass.value,apChannel:parseInt(ch.value,10)||6};
  const r=await fetch('/api/ap-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  document.getElementById('msg').textContent=r.ok?'${L.panelSaveOk}':'${L.panelSaveErr}';
};
</script></div></body></html>
)rawliteral";

void sendCorsHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void blinkStatus(int count = 1) {
  for (int i = 0; i < count; i++) {
    digitalWrite(STATUS_LED_PIN, LOW);
    delay(40);
    digitalWrite(STATUS_LED_PIN, HIGH);
    if (i + 1 < count) delay(40);
  }
}

IPAddress parseIpOrDefault(const String& ipStr, IPAddress fallback) {
  IPAddress out;
  if (out.fromString(ipStr)) return out;
  return fallback;
}

void loadConfigFromFS() {
  if (!LittleFS.begin()) return;
  if (!LittleFS.exists("/config.json")) return;
  File f = LittleFS.open("/config.json", "r");
  if (!f) return;

  JsonDocument doc;
  if (deserializeJson(doc, f) == DeserializationError::Ok) {
    if (doc["apSsid"].is<const char*>()) cfg.apSsid = doc["apSsid"].as<String>();
    if (doc["apPass"].is<const char*>()) cfg.apPass = doc["apPass"].as<String>();
    if (doc["apHidden"].is<bool>()) cfg.apHidden = doc["apHidden"].as<bool>();
    if (doc["apChannel"].is<uint8_t>()) cfg.apChannel = doc["apChannel"].as<uint8_t>();
    if (doc["apMaxClients"].is<uint8_t>()) cfg.apMaxClients = doc["apMaxClients"].as<uint8_t>();
    if (doc["apIp"].is<const char*>()) cfg.apIp = doc["apIp"].as<String>();
    if (doc["apGateway"].is<const char*>()) cfg.apGateway = doc["apGateway"].as<String>();
    if (doc["apSubnet"].is<const char*>()) cfg.apSubnet = doc["apSubnet"].as<String>();
    if (doc["captivePortal"].is<bool>()) cfg.captivePortal = doc["captivePortal"].as<bool>();
    if (doc["wifiMode"].is<const char*>()) cfg.wifiMode = doc["wifiMode"].as<String>();
    if (doc["staSsid"].is<const char*>()) cfg.staSsid = doc["staSsid"].as<String>();
    if (doc["staPass"].is<const char*>()) cfg.staPass = doc["staPass"].as<String>();
    if (doc["mdnsHost"].is<const char*>()) {
      String h = doc["mdnsHost"].as<String>();
      h.trim();
      if (h.length() > 0) cfg.mdnsHost = h;
    }
    if (doc["txPin"].is<uint8_t>()) cfg.txPin = doc["txPin"].as<uint8_t>();
    if (doc["rxPin"].is<uint8_t>()) cfg.rxPin = doc["rxPin"].as<uint8_t>();
  }
  f.close();
}

void saveConfigToFS() {
  if (!LittleFS.begin()) return;
  File f = LittleFS.open("/config.json", "w");
  if (!f) return;

  JsonDocument doc;
  doc["apSsid"] = cfg.apSsid;
  doc["apPass"] = cfg.apPass;
  doc["apHidden"] = cfg.apHidden;
  doc["apChannel"] = cfg.apChannel;
  doc["apMaxClients"] = cfg.apMaxClients;
  doc["apIp"] = cfg.apIp;
  doc["apGateway"] = cfg.apGateway;
  doc["apSubnet"] = cfg.apSubnet;
  doc["captivePortal"] = cfg.captivePortal;
  doc["wifiMode"] = cfg.wifiMode;
  doc["staSsid"] = cfg.staSsid;
  doc["staPass"] = cfg.staPass;
  doc["mdnsHost"] = cfg.mdnsHost;
  doc["txPin"] = cfg.txPin;
  doc["rxPin"] = cfg.rxPin;

  serializeJson(doc, f);
  f.close();
}

String wifiStatusToText(wl_status_t st) {
  switch (st) {
    case WL_CONNECTED: return "${L.stConnected}";
    case WL_NO_SSID_AVAIL: return "${L.stNoSsid}";
    case WL_WRONG_PASSWORD: return "${L.stWrongPass}";
    case WL_CONNECT_FAILED: return "${L.stFailed}";
    case WL_CONNECTION_LOST: return "${L.stLost}";
    case WL_DISCONNECTED: return "${L.stDisconnected}";
    case WL_IDLE_STATUS: return "${L.stIdle}";
    default: return "${L.stCodePrefix}" + String(st);
  }
}

void printStaDetails() {
  Serial.println("----------------------------------------");
  Serial.println("[Wi-Fi STA] Status:  ${L.staConnectedBanner}");
  Serial.println("[Wi-Fi STA] SSID:    " + WiFi.SSID());
  Serial.println("[Wi-Fi STA] IP:      " + WiFi.localIP().toString());
  Serial.println("[Wi-Fi STA] ${L.mask}   " + WiFi.subnetMask().toString());
  Serial.println("[Wi-Fi STA] ${L.gateway}   " + WiFi.gatewayIP().toString());
  Serial.println("[Wi-Fi STA] DNS:     " + WiFi.dnsIP().toString());
  Serial.println("[Wi-Fi STA] ${L.signal}  " + String(WiFi.RSSI()) + " dBm");
  Serial.println("[Wi-Fi STA] MAC:     " + WiFi.macAddress());
  Serial.println("[Wi-Fi STA] ${L.remoteLabel}   http://" + WiFi.localIP().toString());
  Serial.println("[Wi-Fi STA] mDNS:    http://" + cfg.mdnsHost + ".local");
  Serial.println("----------------------------------------");
}

void setupWiFiAP() {
  IPAddress localIp = parseIpOrDefault(cfg.apIp, IPAddress(${apIpList}));
  IPAddress gateway = parseIpOrDefault(cfg.apGateway, IPAddress(${apGwList}));
  IPAddress subnet = parseIpOrDefault(cfg.apSubnet, IPAddress(${apSubList}));

  bool useSta = (cfg.wifiMode == "AP_STA" && cfg.staSsid.length() > 0);
  if (useSta) {
    WiFi.mode(WIFI_AP_STA);
  } else {
    WiFi.mode(WIFI_AP);
  }

  WiFi.softAPConfig(localIp, gateway, subnet);
  const char* passPtr = (cfg.apPass.length() >= 8) ? cfg.apPass.c_str() : nullptr;
  bool apOk = WiFi.softAP(cfg.apSsid.c_str(), passPtr, cfg.apChannel, cfg.apHidden, cfg.apMaxClients);

  Serial.println("----------------------------------------");
  Serial.println("[Wi-Fi] ${L.modeLabel}        " + cfg.wifiMode);
  Serial.println(String("[Wi-Fi AP] Start:    ") + (apOk ? "OK" : "${L.errorWord}"));
  Serial.println("[Wi-Fi AP] SSID:     " + cfg.apSsid + (cfg.apHidden ? " (${L.hiddenWord})" : ""));
  Serial.println(String("[Wi-Fi AP] ${L.passLabel}    ") + (passPtr ? "${L.passWpa2}" : "${L.passOpen}"));
  Serial.println("[Wi-Fi AP] ${L.channelLabel}    " + String(cfg.apChannel));
  Serial.println("[Wi-Fi AP] IP:       " + WiFi.softAPIP().toString());
  Serial.println("[Wi-Fi AP] ${L.gateway}    " + gateway.toString());
  Serial.println("[Wi-Fi AP] ${L.mask}    " + subnet.toString());
  Serial.println("[Wi-Fi AP] MAC:      " + WiFi.softAPmacAddress());
  Serial.println(String("[Wi-Fi AP] Portal:   ") + (cfg.captivePortal ? "${L.onWord}" : "${L.offWord}"));
  Serial.println("----------------------------------------");

  if (cfg.captivePortal) {
    dnsServer.start(53, "*", localIp);
  }

  if (cfg.wifiMode == "AP_STA") {
    if (cfg.staSsid.length() == 0) {
      Serial.println("[Wi-Fi STA] ${L.staNoSsid}");
      return;
    }

    Serial.print("[Wi-Fi STA] ${L.staConnecting}\\"" + cfg.staSsid + "\\"");
    WiFi.hostname(cfg.mdnsHost.c_str());
    WiFi.begin(cfg.staSsid.c_str(), cfg.staPass.c_str());

    const uint8_t maxAttempts = 30; // ${L.approx15s}
    uint8_t attempt = 0;
    while (WiFi.status() != WL_CONNECTED && attempt < maxAttempts) {
      delay(500);
      yield();
      Serial.print(".");
      attempt++;
    }
    Serial.println();

    if (WiFi.status() == WL_CONNECTED) {
      lastStaConnected = true;
      printStaDetails();
    } else {
      lastStaConnected = false;
      Serial.println("[Wi-Fi STA] ${L.staFailed}" + wifiStatusToText(WiFi.status()));
      Serial.println("[Wi-Fi STA] ${L.staApStill}" + WiFi.softAPIP().toString());
      Serial.println("[Wi-Fi STA] ${L.staRetryBg}");
    }
  }
}

void handleOptions() {
  sendCorsHeaders();
  server.send(204);
}

File uploadPilotFile;
bool uploadPilotOk = false;
uint32_t uploadPilotBytes = 0;

File uploadRemotesFile;
bool uploadRemotesOk = false;
uint32_t uploadRemotesBytes = 0;

uint32_t getLittleFsFileSize(const char* path) {
  if (!LittleFS.exists(path)) return 0;
  File f = LittleFS.open(path, "r");
  if (!f) return 0;
  uint32_t sz = (uint32_t)f.size();
  f.close();
  return sz;
}

void handlePilotServe() {
  if (LittleFS.exists("/pilot.html")) {
    File f = LittleFS.open("/pilot.html", "r");
    if (f) {
      server.sendHeader("Cache-Control", "no-cache");
      server.streamFile(f, "text/html; charset=utf-8");
      f.close();
      return;
    }
  }
  server.sendHeader("Location", "/config", true);
  server.send(302, "text/plain", "");
}

void handleRemotesGet() {
  sendCorsHeaders();
  if (LittleFS.exists("/remotes.json")) {
    File f = LittleFS.open("/remotes.json", "r");
    if (f) {
      server.sendHeader("Cache-Control", "no-cache");
      server.streamFile(f, "application/json; charset=utf-8");
      f.close();
      return;
    }
  }
  server.send(404, "application/json", "{\"error\":\"No remotes.json\"}");
}

void handlePilotUpload() {
  HTTPUpload& upload = server.upload();
  if (upload.status == UPLOAD_FILE_START) {
    uploadPilotOk = false;
    uploadPilotBytes = 0;
    if (uploadPilotFile) uploadPilotFile.close();
    if (!LittleFS.begin()) return;
    uploadPilotFile = LittleFS.open("/pilot.html.tmp", "w");
    if (uploadPilotFile) uploadPilotOk = true;
  } else if (upload.status == UPLOAD_FILE_WRITE) {
    if (uploadPilotOk && uploadPilotFile && upload.currentSize > 0) {
      size_t written = uploadPilotFile.write(upload.buf, upload.currentSize);
      if (written == upload.currentSize) {
        uploadPilotBytes += (uint32_t)written;
      } else {
        uploadPilotOk = false;
        uploadPilotFile.close();
        LittleFS.remove("/pilot.html.tmp");
      }
    }
  } else if (upload.status == UPLOAD_FILE_END) {
    if (uploadPilotFile) uploadPilotFile.close();
    if (uploadPilotOk && uploadPilotBytes > 0) {
      LittleFS.remove("/pilot.html");
      if (!LittleFS.rename("/pilot.html.tmp", "/pilot.html")) {
        uploadPilotOk = false;
        LittleFS.remove("/pilot.html.tmp");
      }
    } else {
      uploadPilotOk = false;
      LittleFS.remove("/pilot.html.tmp");
    }
  } else if (upload.status == UPLOAD_FILE_ABORTED) {
    uploadPilotOk = false;
    if (uploadPilotFile) uploadPilotFile.close();
    LittleFS.remove("/pilot.html.tmp");
  }
}

void handlePilotUploadDone() {
  sendCorsHeaders();
  if (uploadPilotOk && LittleFS.exists("/pilot.html")) {
    blinkStatus(2);
    server.send(200, "application/json", String("{\"ok\":true,\"path\":\"/pilot.html\",\"bytes\":") + uploadPilotBytes + "}");
  } else {
    server.send(500, "application/json", "{\"ok\":false,\"error\":\"LittleFS write failed\"}");
  }
}

void handleRemotesUpload() {
  HTTPUpload& upload = server.upload();
  if (upload.status == UPLOAD_FILE_START) {
    uploadRemotesOk = false;
    uploadRemotesBytes = 0;
    if (uploadRemotesFile) uploadRemotesFile.close();
    if (!LittleFS.begin()) return;
    uploadRemotesFile = LittleFS.open("/remotes.json.tmp", "w");
    if (uploadRemotesFile) uploadRemotesOk = true;
  } else if (upload.status == UPLOAD_FILE_WRITE) {
    if (uploadRemotesOk && uploadRemotesFile && upload.currentSize > 0) {
      size_t written = uploadRemotesFile.write(upload.buf, upload.currentSize);
      if (written == upload.currentSize) {
        uploadRemotesBytes += (uint32_t)written;
      } else {
        uploadRemotesOk = false;
        uploadRemotesFile.close();
        LittleFS.remove("/remotes.json.tmp");
      }
    }
  } else if (upload.status == UPLOAD_FILE_END) {
    if (uploadRemotesFile) uploadRemotesFile.close();
    if (uploadRemotesOk && uploadRemotesBytes > 0) {
      LittleFS.remove("/remotes.json");
      if (!LittleFS.rename("/remotes.json.tmp", "/remotes.json")) {
        uploadRemotesOk = false;
        LittleFS.remove("/remotes.json.tmp");
      }
    } else {
      uploadRemotesOk = false;
      LittleFS.remove("/remotes.json.tmp");
    }
  } else if (upload.status == UPLOAD_FILE_ABORTED) {
    uploadRemotesOk = false;
    if (uploadRemotesFile) uploadRemotesFile.close();
    LittleFS.remove("/remotes.json.tmp");
  }
}

void handleRemotesUploadDone() {
  sendCorsHeaders();
  if (uploadRemotesOk && LittleFS.exists("/remotes.json")) {
    blinkStatus(2);
    server.send(200, "application/json", String("{\"ok\":true,\"path\":\"/remotes.json\",\"bytes\":") + uploadRemotesBytes + "}");
  } else {
    server.send(500, "application/json", "{\"ok\":false,\"error\":\"LittleFS write failed\"}");
  }
}

void handlePilotClear() {
  sendCorsHeaders();
  String target = "all";
  if (server.hasArg("plain")) {
    JsonDocument doc;
    if (deserializeJson(doc, server.arg("plain")) == DeserializationError::Ok) {
      if (doc["target"].is<const char*>()) target = doc["target"].as<String>();
    }
  }
  if (LittleFS.begin()) {
    if (target == "html" || target == "all") {
      LittleFS.remove("/pilot.html");
      LittleFS.remove("/pilot.html.tmp");
    }
    if (target == "json" || target == "all") {
      LittleFS.remove("/remotes.json");
      LittleFS.remove("/remotes.json.tmp");
    }
  }
  server.send(200, "application/json", "{\"ok\":true}");
}

void handleInfo() {
  sendCorsHeaders();
  bool staConnected = (WiFi.status() == WL_CONNECTED);
  bool fsReady = LittleFS.begin();
  FSInfo fsInfo;
  bool hasFsInfo = fsReady && LittleFS.info(fsInfo);
  uint32_t pilotBytes = fsReady ? getLittleFsFileSize("/pilot.html") : 0;
  uint32_t remotesBytes = fsReady ? getLittleFsFileSize("/remotes.json") : 0;

  JsonDocument doc;
  doc["chipId"] = String(ESP.getChipId(), HEX);
  doc["mode"] = cfg.wifiMode;
  doc["apSsid"] = cfg.apSsid;
  doc["ip"] = WiFi.softAPIP().toString();
  doc["staConnected"] = staConnected;
  doc["staIp"] = staConnected ? WiFi.localIP().toString() : "";
  doc["staRssi"] = staConnected ? WiFi.RSSI() : 0;
  doc["mdns"] = cfg.mdnsHost + ".local";
  doc["txPin"] = cfg.txPin;
  doc["rxPin"] = cfg.rxPin;
  doc["uptimeSec"] = millis() / 1000;
  doc["freeHeap"] = ESP.getFreeHeap();
  doc["fsTotalBytes"] = hasFsInfo ? (uint32_t)fsInfo.totalBytes : 0;
  doc["fsUsedBytes"] = hasFsInfo ? (uint32_t)fsInfo.usedBytes : 0;
  doc["hasPilotHtml"] = pilotBytes > 0;
  doc["pilotHtmlBytes"] = pilotBytes;
  doc["hasRemotesJson"] = remotesBytes > 0;
  doc["remotesJsonBytes"] = remotesBytes;

  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

bool transmitIrSignal(const String& proto, const String& codeStr, uint16_t bits, uint16_t repeat, uint16_t khz, const uint16_t* rawBuf, uint16_t rawLen) {
  uint64_t codeVal = strtoull(codeStr.c_str(), nullptr, 16);
  bool sent = false;
  decode_type_t protoType = strToDecodeType(proto.c_str());

  // ${L.txUniversalComment}
  if (proto != "RAW" && protoType != UNKNOWN && !hasACState(protoType) && bits <= 64) {
    uint16_t sendBits = bits;
    if (protoType == PIONEER && sendBits <= 32 && codeVal <= 0xFFFFFFFFULL) {
      codeVal = (codeVal << 32) | codeVal;
      sendBits = 64;
    }
    sent = irsend->send(protoType, codeVal, sendBits, repeat);
  }

  // ${L.txFallbackComment}
  if (!sent && rawBuf != nullptr && rawLen > 0 && rawLen <= 1024) {
    irsend->sendRaw(const_cast<uint16_t*>(rawBuf), rawLen, khz);
    sent = true;
  }
  return sent;
}

void handleSendIR() {
  sendCorsHeaders();
  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errNoJson}\\"}");
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errBadJson}\\"}");
    return;
  }

  String proto = doc["protocol"] | "NEC";
  String codeStr = doc["code"] | "0x0";
  uint16_t bits = doc["bits"] | 32;
  uint16_t repeat = doc["repeat"] | 1;
  uint16_t khz = doc["khz"] | IR_KHZ;

  uint16_t* rawBuf = nullptr;
  uint16_t rawLen = 0;
  if (doc["raw"].is<JsonArray>()) {
    JsonArray arr = doc["raw"].as<JsonArray>();
    if (arr.size() > 0 && arr.size() <= 1024) {
      rawLen = arr.size();
      rawBuf = new uint16_t[rawLen];
      for (uint16_t i = 0; i < rawLen; i++) {
        rawBuf[i] = arr[i].as<uint16_t>();
      }
    }
  }

  bool sent = transmitIrSignal(proto, codeStr, bits, repeat, khz, rawBuf, rawLen);
  if (rawBuf != nullptr) delete[] rawBuf;

  if (!sent) {
    Serial.println("[IR TX] ${L.errUnsupportedLog}" + proto + " " + codeStr);
    server.send(400, "application/json", "{\\"ok\\":false,\\"error\\":\\"${L.errUnsupported}\\"}");
    return;
  }

  Serial.println("[IR TX] ${L.txSentLog}" + proto + " " + codeStr + " (" + String(bits) + "b)");
  blinkStatus(1);
  server.send(200, "application/json", "{\\"ok\\":true}");
}

void handleTimerGet() {
  sendCorsHeaders();
  JsonDocument doc;
  doc["active"] = sleepTimerActive;
  if (sleepTimerActive) {
    int32_t remMs = (int32_t)(sleepTimerDeadlineMs - millis());
    doc["remainingSec"] = remMs > 0 ? (uint32_t)(remMs / 1000) : 0;
    doc["label"] = sleepTimerLabel;
    doc["protocol"] = sleepTimerProto;
    doc["code"] = sleepTimerCode;
  } else {
    doc["remainingSec"] = 0;
  }
  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void handleTimerPost() {
  sendCorsHeaders();
  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errNoData}\\"}");
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errBadJson}\\"}");
    return;
  }

  if (doc["cancel"] | false) {
    sleepTimerActive = false;
    clearSleepTimerRaw();
    Serial.println("[TIMER] ${L.timerCanceled}");
    server.send(200, "application/json", "{\\"ok\\":true,\\"active\\":false,\\"remainingSec\\":0}");
    return;
  }

  uint32_t delaySec = doc["delaySec"] | 0;
  if (delaySec < 5 || delaySec > 86400) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errTimerRange}\\"}");
    return;
  }

  clearSleepTimerRaw();
  sleepTimerLabel = doc["label"] | "Timer";
  sleepTimerProto = doc["protocol"] | "NEC";
  sleepTimerCode = doc["code"] | "0x0";
  sleepTimerBits = doc["bits"] | 32;
  sleepTimerRepeat = doc["repeat"] | 1;
  sleepTimerKhz = doc["khz"] | IR_KHZ;

  if (doc["raw"].is<JsonArray>()) {
    JsonArray arr = doc["raw"].as<JsonArray>();
    if (arr.size() > 0 && arr.size() <= 1024) {
      sleepTimerRawLen = arr.size();
      sleepTimerRaw = new uint16_t[sleepTimerRawLen];
      for (uint16_t i = 0; i < sleepTimerRawLen; i++) {
        sleepTimerRaw[i] = arr[i].as<uint16_t>();
      }
    }
  }

  sleepTimerDeadlineMs = millis() + (delaySec * 1000UL);
  sleepTimerActive = true;
  Serial.println("[TIMER] ${L.timerSetLog}" + String(delaySec) + "s -> " + sleepTimerLabel + " (" + sleepTimerProto + " " + sleepTimerCode + ")");
  handleTimerGet();
}

void handleMacroPost() {
  sendCorsHeaders();
  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errNoJson}\\"}");
    return;
  }
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, server.arg("plain"));
  if (err || !doc["steps"].is<JsonArray>()) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errBadMacro}\\"}");
    return;
  }
  JsonArray steps = doc["steps"].as<JsonArray>();
  uint8_t total = steps.size();
  if (total == 0) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errEmptyMacro}\\"}");
    return;
  }
  if (total > 16) total = 16;

  uint8_t sentCount = 0;
  for (uint8_t i = 0; i < total; i++) {
    JsonObject st = steps[i].as<JsonObject>();
    String proto = st["protocol"] | "NEC";
    String codeStr = st["code"] | "0x0";
    uint16_t bits = st["bits"] | 32;
    uint16_t repeat = st["repeat"] | 1;
    uint16_t khz = st["khz"] | IR_KHZ;
    uint16_t rawLen = 0;
    uint16_t* rawBuf = nullptr;
    if (st["raw"].is<JsonArray>()) {
      JsonArray arr = st["raw"].as<JsonArray>();
      if (arr.size() > 0 && arr.size() <= 512) {
        rawLen = arr.size();
        rawBuf = new uint16_t[rawLen];
        for (uint16_t j = 0; j < rawLen; j++) {
          rawBuf[j] = arr[j].as<uint16_t>();
        }
      }
    }
    if (transmitIrSignal(proto, codeStr, bits, repeat, khz, rawBuf, rawLen)) {
      sentCount++;
    }
    if (rawBuf) delete[] rawBuf;

    if (i + 1 < total) {
      uint32_t waitMs = st["delayAfterMs"] | 500;
      if (waitMs < 100) waitMs = 100;
      if (waitMs > 5000) waitMs = 5000;
      unsigned long startWait = millis();
      while ((unsigned long)(millis() - startWait) < waitMs) {
        MDNS.update();
        yield();
        delay(10);
      }
    }
  }
  blinkStatus(1);
  String out = "{\\"ok\\":true,\\"executed\\":" + String(sentCount) + "}";
  server.send(200, "application/json", out);
}

void handleLearnStart() {
  sendCorsHeaders();
  hasCapturedFrame = false;
  learnModeActive = true;
  irrecv->resume();
  server.send(200, "application/json", "{\\"listening\\":true}");
}

void handleLearnPoll() {
  sendCorsHeaders();
  JsonDocument doc;
  doc["captured"] = hasCapturedFrame;
  if (hasCapturedFrame) {
    doc["protocol"] = capturedProtocol;
    doc["code"] = capturedCode;
    doc["bits"] = capturedBits;
    String rawArray;
    String out;
    serializeJson(doc, out);
    // ${L.rawInjectComment}
    out.remove(out.length() - 1);
    out += ",\\"raw\\":" + capturedRawJson + "}";
    hasCapturedFrame = false;
    learnModeActive = false;
    server.send(200, "application/json", out);
    return;
  }
  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void handleApConfig() {
  sendCorsHeaders();
  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errNoData}\\"}");
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\\"error\\":\\"${L.errJsonShort}\\"}");
    return;
  }

  if (doc["apSsid"].is<const char*>()) cfg.apSsid = doc["apSsid"].as<String>();
  if (doc["apPassword"].is<const char*>()) cfg.apPass = doc["apPassword"].as<String>();
  if (doc["apHidden"].is<bool>()) cfg.apHidden = doc["apHidden"].as<bool>();
  if (doc["apChannel"].is<uint8_t>()) cfg.apChannel = doc["apChannel"].as<uint8_t>();
  if (doc["apMaxClients"].is<uint8_t>()) cfg.apMaxClients = doc["apMaxClients"].as<uint8_t>();
  if (doc["apIp"].is<const char*>()) cfg.apIp = doc["apIp"].as<String>();
  if (doc["apGateway"].is<const char*>()) cfg.apGateway = doc["apGateway"].as<String>();
  if (doc["apSubnet"].is<const char*>()) cfg.apSubnet = doc["apSubnet"].as<String>();
  if (doc["captivePortal"].is<bool>()) cfg.captivePortal = doc["captivePortal"].as<bool>();
  if (doc["wifiMode"].is<const char*>()) cfg.wifiMode = doc["wifiMode"].as<String>();
  if (doc["staSsid"].is<const char*>()) cfg.staSsid = doc["staSsid"].as<String>();
  if (doc["staPassword"].is<const char*>()) cfg.staPass = doc["staPassword"].as<String>();
  if (doc["mdnsHostname"].is<const char*>()) {
    String h = doc["mdnsHostname"].as<String>();
    h.trim();
    h.toLowerCase();
    h.replace(".local", "");
    h.replace(" ", "-");
    if (h.length() > 0) cfg.mdnsHost = h;
  }
  if (doc["irTxPin"].is<uint8_t>()) cfg.txPin = doc["irTxPin"].as<uint8_t>();
  if (doc["irRxPin"].is<uint8_t>()) cfg.rxPin = doc["irRxPin"].as<uint8_t>();

  saveConfigToFS();
  Serial.println("[CONFIG] ${L.cfgSavedLog}");
  server.send(200, "application/json", "{\\"saved\\":true,\\"rebooting\\":true}");
  delay(400);
  ESP.restart();
}

String mapProtocolName(decode_type_t t) {
  if (t == UNKNOWN) return "RAW";
  return typeToString(t);
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println();
  Serial.println("========================================");
  Serial.println("  ${L.bootTitle}");
  Serial.println("========================================");
  Serial.println("[SYS] Chip ID:       0x" + String(ESP.getChipId(), HEX));
  Serial.println("[SYS] Flash size:    " + String(ESP.getFlashChipRealSize() / 1024) + " KB");
  Serial.println("[SYS] Free Heap:     " + String(ESP.getFreeHeap()) + " B");
  Serial.println("[SYS] Reset reason:  " + ESP.getResetReason());

  pinMode(STATUS_LED_PIN, OUTPUT);
  digitalWrite(STATUS_LED_PIN, HIGH);

  loadConfigFromFS();
  Serial.println("[IR]  TX GPIO:       " + String(cfg.txPin));
  Serial.println("[IR]  RX GPIO:       " + String(cfg.rxPin));
  Serial.println("[IR]  ${L.carrierLabel}       " + String(IR_KHZ) + " kHz");

  irsend = new IRsend(cfg.txPin);
  irsend->begin();

  irrecv = new IRrecv(cfg.rxPin, CAPTURE_BUF_SIZE, IR_TIMEOUT_MS, true);
  irrecv->enableIRIn();

  setupWiFiAP();

  server.on("/", HTTP_GET, []() {
    if (server.arg("config") != "1" && LittleFS.exists("/pilot.html")) {
      handlePilotServe();
    } else {
      server.send_P(200, "text/html", INDEX_HTML);
    }
  });
  server.on("/config", HTTP_GET, []() { server.send_P(200, "text/html", INDEX_HTML); });
  server.on("/pilot", HTTP_GET, handlePilotServe);
  server.on("/api/info", HTTP_GET, handleInfo);
  server.on("/api/send", HTTP_POST, handleSendIR);
  server.on("/api/macro", HTTP_POST, handleMacroPost);
  server.on("/api/learn/start", HTTP_POST, handleLearnStart);
  server.on("/api/learn", HTTP_GET, handleLearnPoll);
  server.on("/api/timer", HTTP_GET, handleTimerGet);
  server.on("/api/timer", HTTP_POST, handleTimerPost);
  server.on("/api/ap-config", HTTP_POST, handleApConfig);
  server.on("/api/pilot", HTTP_POST, handlePilotUploadDone, handlePilotUpload);
  server.on("/api/remotes", HTTP_GET, handleRemotesGet);
  server.on("/api/remotes", HTTP_POST, handleRemotesUploadDone, handleRemotesUpload);
  server.on("/api/pilot/clear", HTTP_POST, handlePilotClear);

  // ${L.corsComment}
  server.on("/api/info", HTTP_OPTIONS, handleOptions);
  server.on("/api/send", HTTP_OPTIONS, handleOptions);
  server.on("/api/macro", HTTP_OPTIONS, handleOptions);
  server.on("/api/learn/start", HTTP_OPTIONS, handleOptions);
  server.on("/api/learn", HTTP_OPTIONS, handleOptions);
  server.on("/api/timer", HTTP_OPTIONS, handleOptions);
  server.on("/api/ap-config", HTTP_OPTIONS, handleOptions);
  server.on("/api/pilot", HTTP_OPTIONS, handleOptions);
  server.on("/api/remotes", HTTP_OPTIONS, handleOptions);
  server.on("/api/pilot/clear", HTTP_OPTIONS, handleOptions);

  httpUpdater.setup(&server, "/update");

  // ${L.captiveComment}
  server.onNotFound([]() {
    if (cfg.captivePortal) {
      server.sendHeader("Location", String("http://") + WiFi.softAPIP().toString(), true);
      server.send(302, "text/plain", "");
    } else {
      server.send(404, "text/plain", "Not Found");
    }
  });

  server.begin();
  if (MDNS.begin(cfg.mdnsHost.c_str())) {
    MDNS.addService("http", "tcp", 80);
    Serial.println("[mDNS] ${L.mdnsAddr} http://" + cfg.mdnsHost + ".local");
  } else {
    Serial.println("[mDNS] ${L.mdnsFail}");
  }
  ArduinoOTA.setHostname(cfg.mdnsHost.c_str());
  ArduinoOTA.begin();
  Serial.println("[OTA] ${L.otaLine}" + cfg.mdnsHost);
  Serial.println("[HTTP] ${L.httpStarted}");
  Serial.println("[HTTP] ${L.httpEndpoints} /, /pilot, /config, /api/info, /api/send, /api/macro, /api/learn, /api/timer, /api/ap-config, /api/pilot, /api/remotes, /api/pilot/clear, /update");
  Serial.println("========================================");
  blinkStatus(2);
}

void loop() {
  if (cfg.captivePortal) {
    dnsServer.processNextRequest();
  }
  MDNS.update();
  ArduinoOTA.handle();
  server.handleClient();

  if (sleepTimerActive && (int32_t)(millis() - sleepTimerDeadlineMs) >= 0) {
    sleepTimerActive = false;
    bool ok = transmitIrSignal(
      sleepTimerProto,
      sleepTimerCode,
      sleepTimerBits,
      sleepTimerRepeat,
      sleepTimerKhz,
      sleepTimerRaw,
      sleepTimerRawLen
    );
    Serial.println(String("[TIMER] ${L.timerExecuted}") + sleepTimerLabel + " (" + (ok ? "OK" : "${L.errorWord}") + ")");
    clearSleepTimerRaw();
    blinkStatus(3);
  }

  // ${L.staDetectComment}
  if (cfg.wifiMode == "AP_STA") {
    bool nowConnected = (WiFi.status() == WL_CONNECTED);
    if (nowConnected && !lastStaConnected) {
      lastStaConnected = true;
      Serial.println();
      Serial.println("[Wi-Fi STA] ${L.staJoined}");
      printStaDetails();
    } else if (!nowConnected && lastStaConnected) {
      lastStaConnected = false;
      Serial.println("[Wi-Fi STA] ${L.staLost}" + wifiStatusToText(WiFi.status()));
    }
  }

  if (learnModeActive && irrecv->decode(&results)) {
    if (results.repeat) {
      irrecv->resume();
      return;
    }
    capturedProtocol = mapProtocolName(results.decode_type);
    capturedCode = "0x" + uint64ToString(results.value, 16);
    capturedBits = results.bits;

    capturedRawJson = "[";
    for (uint16_t i = 1; i < results.rawlen; i++) {
      uint32_t usecs = results.rawbuf[i] * kRawTick;
      capturedRawJson += String(usecs);
      if (i + 1 < results.rawlen) capturedRawJson += ",";
    }
    capturedRawJson += "]";

    String extra = "";
    if (results.decode_type == PIONEER && results.bits == 64) {
      uint32_t hi = (uint32_t)(results.value >> 32);
      uint32_t lo = (uint32_t)(results.value & 0xFFFFFFFFULL);
      if (hi == lo) {
        extra = " | NEC32: 0x" + uint64ToString(hi, 16);
      }
    }
    Serial.println("[IR RX] ${L.irCaptured}" + capturedProtocol + " " + capturedCode + " (" + String(capturedBits) + "b)" + extra);
    hasCapturedFrame = true;
    learnModeActive = false;
    blinkStatus(2);
    irrecv->resume();
  }
}
`;
}

export function exportStandaloneHtml(
  devices: RemoteDevice[],
  config: APConfig,
  macros: IRMacro[] = [],
  options?: { hostedOnEsp?: boolean }
): string {
  const hostedOnEsp = Boolean(options?.hostedOnEsp);
  const payload = JSON.stringify(devices).replace(/</g, '\\u003c');
  const macrosPayload = JSON.stringify(macros).replace(/</g, '\\u003c');
  const safeSsid = config.apSsid.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeIp = config.apIp.replace(/[^0-9.a-zA-Z:-]/g, '');
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<title>Pilot IR — ${safeSsid}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;padding:14px;font-family:system-ui,-apple-system,sans-serif;background:#f4f5f7;color:#18181b}
  .wrap{max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
  .card{background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:12px}
  .bar{display:flex;justify-content:space-between;align-items:center;gap:8px}
  h1{font-size:17px;margin:0;font-weight:700}
  .row{display:flex;gap:8px;align-items:center}
  .row-wrap{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  select,input{width:100%;min-height:40px;padding:8px 10px;border:1px solid #d4d4d8;border-radius:10px;background:#fff;color:#18181b;font-size:13px}
  button{min-height:40px;border:1px solid #e4e4e7;border-radius:12px;background:#fff;color:#18181b;font-weight:600;font-size:12px;cursor:pointer;padding:6px 10px}
  button:active{transform:scale(0.97)}
  button:disabled{opacity:0.4;cursor:default}
  .btn-dark{background:#18181b;color:#fff;border-color:#18181b}
  .btn-accent{background:#ea580c;color:#fff;border-color:#ea580c}
  .btn-danger{background:#fef2f2;color:#dc2626;border-color:#fecaca}
  .btn-muted{background:#f4f4f5;color:#27272a;border-color:#e4e4e7}
  .remote{background:#18181b;border-radius:26px;padding:14px;color:#fff}
  .remote-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid #27272a}
  .grid{display:grid;grid-template-columns:repeat(12,1fr);gap:8px}
  .rbtn{min-height:54px;border:0;border-radius:14px;background:#27272a;color:#f4f4f5;font-weight:600;font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:6px 8px;line-height:1.2;word-break:break-word;gap:3px}
  .rbtn.pwr,.rbtn.c-orange{background:#ea580c;color:#fff}
  .rbtn.c-red{background:#dc2626;color:#fff}
  .rbtn.c-emerald{background:#059669;color:#fff}
  .rbtn.c-blue{background:#2563eb;color:#fff}
  .rbtn.c-violet{background:#7c3aed;color:#fff}
  .rbtn.c-amber{background:#d97706;color:#18181b}
  .rbtn.spc{background:rgba(9,9,11,0.55);border:1px dashed #52525b;color:#a1a1aa}
  .rbtn.sel{box-shadow:0 0 0 2px #fb923c,0 0 0 4px #18181b}
  .rbtn.swap-target{outline:1px dashed #71717a}
  .rbtn.learn-ready,.dual button.learn-ready{box-shadow:0 0 0 1px rgba(16,185,129,0.55)}
  .rbtn.learn-saved,.dual button.learn-saved{box-shadow:0 0 0 2px #34d399;background:#064e3b;color:#ecfdf5}
  .rbtn .code-pill,.dual button .code-pill{font-family:monospace;font-size:9px;color:#fb923c;background:rgba(9,9,11,0.85);padding:1px 5px;border-radius:6px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rbtn svg{width:15px;height:15px;flex-shrink:0}
  .w-quarter{grid-column:span 3}.w-third{grid-column:span 4}.w-half{grid-column:span 6}.w-two_thirds{grid-column:span 8}.w-full{grid-column:span 12}
  .h-compact{min-height:44px}.h-normal{min-height:56px}.h-tall{min-height:70px}.h-double{min-height:122px;grid-row:span 2;height:100%}
  .dual{display:flex;gap:4px;padding:4px;background:#27272a;border-radius:14px;align-items:stretch}
  .dual.v{flex-direction:column}.dual.h{flex-direction:row}
  .dual button{flex:1;min-height:38px;min-width:34px;background:#18181b;color:#fff;border:1px solid #3f3f46;border-radius:10px;padding:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
  .dual span{font-size:10px;color:#a1a1aa;display:flex;align-items:center;justify-content:center;padding:2px 4px;text-align:center}
  .learn-strip{margin-bottom:12px;background:#09090b;border:1px solid #27272a;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px;font-size:12px}
  .editor{margin-top:12px;background:#09090b;border:1px solid #27272a;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:10px}
  .editor label{display:block;font-size:11px;color:#a1a1aa;margin-bottom:4px}
  .editor input,.editor select{background:#18181b;border-color:#3f3f46;color:#fff;min-height:38px;font-size:12px}
  .subbox{background:#18181b;border:1px solid #27272a;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px}
  .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .g3{display:grid;grid-template-columns:2fr 1fr;gap:8px}
  .seg{display:grid;gap:4px;background:#18181b;padding:4px;border-radius:10px}
  .seg5{grid-template-columns:repeat(5,1fr)}.seg4{grid-template-columns:repeat(4,1fr)}.seg3{grid-template-columns:repeat(3,1fr)}.seg2{grid-template-columns:1fr 1fr}
  .seg button{min-height:32px;padding:4px 2px;font-size:11px;border:0;background:transparent;color:#a1a1aa;border-radius:7px}
  .seg button.act{background:#ea580c;color:#fff}
  .swatches{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .sw{min-height:26px;width:26px;padding:0;border-radius:999px;border:2px solid #3f3f46}
  .sw.act{border-color:#fff;box-shadow:0 0 0 2px #ea580c}
  .extras{display:flex;flex-direction:column;gap:8px}
  .mac-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid #e4e4e7;border-radius:12px;background:#fafafa}
  .log{font-size:12px;color:#52525b;padding:0 4px}
  .hidden{display:none}
</style>
</head>
<body>
<div class="wrap">
  <div class="card" style="display:flex;flex-direction:column;gap:8px">
    <div class="bar">
      <h1>Pilot IR${hostedOnEsp ? ' (ESP8266)' : ' (Offline)'}</h1>
      <div class="row" style="gap:8px">
        <span style="font-size:12px;color:#71717a;font-family:monospace">${safeSsid}</span>
        ${hostedOnEsp ? '<a href="/config" style="font-size:11px;font-weight:600;color:#ea580c;text-decoration:none;white-space:nowrap">AP / Config</a>' : ''}
      </div>
    </div>
    <div class="row">
      <input id="ip" value="${hostedOnEsp ? '' : `http://${safeIp}`}" placeholder="http://192.168.4.1" style="flex:1;font-family:monospace">
      <button id="toggleNewDev" type="button" class="btn-muted" style="white-space:nowrap">+ Pilot</button>
    </div>
    <div class="row">
      <select id="dev" style="flex:1"></select>
      <button id="expDevBtn" type="button" class="btn-muted" title="Eksportuj pilota JSON" style="white-space:nowrap">Eksport</button>
      <button id="impDevBtn" type="button" class="btn-muted" title="Importuj pilota JSON" style="white-space:nowrap">Import</button>
      <button id="delDevBtn" type="button" class="btn-danger" style="white-space:nowrap">Usuń</button>
      <input id="impFile" type="file" accept="application/json,.json" style="display:none">
    </div>
    <form id="newDevForm" class="hidden" style="display:none;flex-direction:column;gap:8px;padding-top:8px;border-top:1px solid #f4f4f5">
      <input id="ndName" type="text" placeholder="Nazwa urządzenia (np. Telewizor)" required>
      <div class="g2">
        <select id="ndTpl">
          <option value="tv">Telewizor / Dekoder</option>
          <option value="hifi">Wieża Hi-Fi (4 kol.)</option>
          <option value="ac">Klimatyzacja</option>
          <option value="empty">Pusty pilot</option>
        </select>
        <input id="ndBrand" type="text" placeholder="Marka (opcjonalnie)">
      </div>
      <div class="row">
        <button type="submit" class="btn-dark" style="flex:1">Utwórz pilota</button>
        <button id="cancelNewDev" type="button" class="btn-muted">Anuluj</button>
      </div>
    </form>
  </div>

  <div class="remote">
    <div class="remote-head">
      <div style="min-width:0;flex:1">
        <div id="devTitle" style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
        <div id="devSub" style="font-size:11px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div>
      </div>
      <div class="row" style="gap:6px;flex-shrink:0">
        <button id="learnBtn" type="button" class="btn-muted" style="background:#27272a;color:#f4f4f5;border-color:#3f3f46;min-height:36px;white-space:nowrap">Uczenie IR</button>
        <button id="editBtn" type="button" class="btn-muted" style="background:#27272a;color:#f4f4f5;border-color:#3f3f46;min-height:36px;white-space:nowrap">Edytuj</button>
      </div>
    </div>
    <div id="learnStrip" class="learn-strip hidden" style="display:none"></div>
    <div id="btns" class="grid"></div>
    <div id="editor" class="editor hidden" style="display:none"></div>
  </div>

  <div id="extrasBox" class="extras">
    <div class="row">
      <button id="toggleMacrosBtn" type="button" style="flex:1">Makra (0)</button>
      <button id="toggleTimerBtn" type="button" style="flex:1">Timer uśpienia</button>
    </div>
    <div id="macrosPanel" class="card hidden" style="display:none;flex-direction:column;gap:8px"></div>
    <div id="timerPanel" class="card hidden" style="display:none;flex-direction:column;gap:8px"></div>
  </div>

  <div class="bar" style="padding:0 2px">
    <div id="log" class="log">Gotowy do nadawania.</div>
    <button id="resetBtn" type="button" class="btn-muted" style="min-height:32px;font-size:11px;padding:4px 8px">Resetuj układ</button>
  </div>
</div>
<script>
var SEED=${payload};
var SEED_MACROS=${macrosPayload};
var KEY_DEV='ir_offline_devices_v1';
var KEY_MAC='ir_offline_macros_v1';
var KEY_ACT='ir_offline_active_v1';
var KEY_IP='ir_offline_ip_v1';
var PROTOS=['NEC','SAMSUNG','SONY','RC5','RC6','LG','PANASONIC','PIONEER','JVC','SHARP','DENON','RAW'];
var COLORS=[
  ['default','#27272a','Domyślny'],
  ['orange','#ea580c','Pomarańcz'],
  ['red','#dc2626','Czerwony'],
  ['emerald','#059669','Zielony'],
  ['blue','#2563eb','Niebieski'],
  ['violet','#7c3aed','Fiolet'],
  ['amber','#d97706','Bursztyn']
];
var ICON_PATHS={
  power:'<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
  tv:'<rect width="20" height="15" x="2" y="7" rx="2"/><polyline points="17 2 12 7 7 2"/>',
  radio:'<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><circle cx="12" cy="12" r="2"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  speaker:'<rect width="16" height="20" x="4" y="2" rx="2"/><circle cx="12" cy="14" r="4"/><line x1="12" x2="12.01" y1="6" y2="6"/>',
  lightbulb:'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  disc:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2"/>',
  volume:'<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
  star:'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  flame:'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  play:'<polygon points="6 3 20 12 6 21 6 3"/>',
  pause:'<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  stop:'<rect width="14" height="14" x="5" y="5" rx="2"/>',
  'skip-back':'<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>',
  'skip-forward':'<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.93 4.93l2.12 2.12m9.9 9.9 2.12 2.12M2 12h3m14 0h3M4.93 19.07l2.12-2.12m9.9-9.9 2.12-2.12"/>',
  wifi:'<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" x2="12.01" y1="20" y2="20"/>',
  zap:'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  macro:'<path d="m16 11 5-3v8l-5-3"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/>',
  timer_cancel:'<path d="M10 2h4"/><path d="m2 2 20 20"/><path d="M7.4 7.4A8 8 0 0 0 12 21a8 8 0 0 0 5.6-2.4"/><path d="M12 5a8 8 0 0 1 7.6 10.5"/>'
};
var ICON_LIST=['none','power','tv','radio','speaker','lightbulb','music','disc','volume','star','flame','moon','home','play','pause','stop','skip-back','skip-forward','settings','wifi','zap'];

function clone(x){return JSON.parse(JSON.stringify(x));}
function svgIcon(name){
  var p=ICON_PATHS[name];
  if(!p)return '';
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
}
function loadJson(key,fallback){
  try{var r=localStorage.getItem(key);if(r){var p=JSON.parse(r);if(Array.isArray(p))return p;}}catch(e){}
  return clone(fallback);
}
var devices=loadJson(KEY_DEV,SEED);
if(!devices.length)devices=clone(SEED);
var macros=loadJson(KEY_MAC,SEED_MACROS);
var activeId=localStorage.getItem(KEY_ACT)||devices[0].id;
if(!devices.some(function(d){return d.id===activeId;}))activeId=devices[0].id;

var devSel=document.getElementById('dev');
var ipInput=document.getElementById('ip');
var btnsEl=document.getElementById('btns');
var editorEl=document.getElementById('editor');
var learnStripEl=document.getElementById('learnStrip');
var devTitleEl=document.getElementById('devTitle');
var devSubEl=document.getElementById('devSub');
var logEl=document.getElementById('log');
var learnBtn=document.getElementById('learnBtn');
var editBtn=document.getElementById('editBtn');
var delDevBtn=document.getElementById('delDevBtn');
var newDevForm=document.getElementById('newDevForm');
var macrosPanel=document.getElementById('macrosPanel');
var timerPanel=document.getElementById('timerPanel');
var toggleMacrosBtn=document.getElementById('toggleMacrosBtn');
var toggleTimerBtn=document.getElementById('toggleTimerBtn');
var editMode=false;
var learnMode=false;
var learnListening=false;
var learnTimer=null;
var capturedSig=null;
var hoveredInfo=null;
var hoveredKey=null;
var learnNotice='';
var lastAssignedKey=null;
var selectedBtnId='';
var swapSourceId=null;
var extraTab='none';
var confirmDelId=null;
var runningMacro=false;
var timerMinutes=30;

${hostedOnEsp ? "ipInput.value=location.origin;" : "try{var savedIp=localStorage.getItem(KEY_IP);if(savedIp)ipInput.value=savedIp;}catch(e){}"}
ipInput.onchange=function(){try{localStorage.setItem(KEY_IP,ipInput.value);}catch(e){}};

function saveState(){
  try{
    localStorage.setItem(KEY_DEV,JSON.stringify(devices));
    localStorage.setItem(KEY_MAC,JSON.stringify(macros));
    localStorage.setItem(KEY_ACT,activeId);
  }catch(e){}
}
function getActiveDevice(){
  return devices.find(function(d){return d.id===activeId;})||devices[0];
}
function isNonIrRole(role){
  return role==='spacer'||role==='macro'||role==='timer'||role==='timer_cancel';
}
function baseUrl(){
  return ipInput.value.replace(/\\/+$/,'');
}
async function fire(lbl,sig){
  var url=baseUrl()+'/api/send';
  try{
    var r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sig)});
    logEl.textContent=r.ok?'Wysłano: '+lbl+' ('+sig.code+')':'Błąd HTTP '+r.status;
  }catch(e){
    logEl.textContent='Brak połączenia z '+url+' ('+lbl+': '+sig.code+')';
  }
}
async function runMacro(mac){
  if(!mac||runningMacro||!mac.steps||!mac.steps.length)return;
  runningMacro=true;
  logEl.textContent='Uruchamiam makro: '+mac.name+'...';
  try{
    for(var i=0;i<mac.steps.length;i++){
      var st=mac.steps[i];
      var dev=devices.find(function(x){return x.id===st.deviceId;});
      var btn=dev&&dev.buttons.find(function(x){return x.id===st.buttonId;});
      if(dev&&btn){
        var sig=(st.part==='secondary'&&btn.secondarySignal)?btn.secondarySignal:btn.signal;
        await fire('[Makro] '+btn.label,sig);
      }
      if(i+1<mac.steps.length){
        await new Promise(function(res){setTimeout(res,Math.max(150,st.delayAfterMs||700));});
      }
    }
    logEl.textContent='Zakończono makro: '+mac.name;
  }finally{runningMacro=false;}
}
async function startTimerReq(minutes,targetLabel,sig){
  var url=baseUrl()+'/api/timer';
  var secs=Math.max(1,Math.round(minutes))*60;
  try{
    var body=Object.assign({seconds:secs,label:targetLabel},sig);
    var r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    logEl.textContent=r.ok?'Timer ustawiony na '+minutes+' min → '+targetLabel:'Błąd timera HTTP '+r.status;
  }catch(e){
    logEl.textContent='Brak połączenia z '+url+' (timer '+minutes+' min)';
  }
}
async function cancelTimerReq(){
  var url=baseUrl()+'/api/timer';
  try{
    var r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cancel:true})});
    logEl.textContent=r.ok?'Anulowano timer uśpienia.':'Błąd anulowania timera HTTP '+r.status;
  }catch(e){
    logEl.textContent='Brak połączenia z '+url+' (anuluj sen)';
  }
}
async function handleButtonPress(d,b){
  if(b.role==='macro'){
    var mac=macros.find(function(m){return m.id===b.macroId;});
    if(!mac){logEl.textContent='Brak przypisanego makra — otwórz Edytuj.';return;}
    await runMacro(mac);
    return;
  }
  if(b.role==='timer_cancel'){
    await cancelTimerReq();
    return;
  }
  if(b.role==='timer'){
    var mins=Math.max(1,Math.round(b.timerMinutes||30));
    var tBtn=d.buttons.find(function(x){return x.id===b.timerTargetButtonId;})||d.buttons.find(function(x){return x.role==='power';})||d.buttons.find(function(x){return !isNonIrRole(x.role);});
    if(!tBtn){logEl.textContent='Brak przycisku docelowego dla timera.';return;}
    var sig=(b.timerTargetPart==='secondary'&&tBtn.secondarySignal)?tBtn.secondarySignal:tBtn.signal;
    await startTimerReq(mins,d.name+': '+tBtn.label,sig);
    return;
  }
  await fire(b.label,b.signal);
}
function stopLearnPolling(){
  if(learnTimer){clearInterval(learnTimer);learnTimer=null;}
  learnListening=false;
}
async function startLearnLoop(preserveNotice){
  stopLearnPolling();
  var url=baseUrl();
  learnListening=true;
  if(!preserveNotice)learnNotice='Nasłuch ESP8266... skieruj oryginalny pilot w odbiornik.';
  renderLearnHeaderAndStrip();
  try{
    var start=await fetch(url+'/api/learn/start',{method:'POST'});
    if(!start.ok){learnListening=false;learnNotice='Błąd /api/learn/start ('+start.status+'). Sprawdź IP ESP.';renderLearnHeaderAndStrip();return;}
    var inFlight=false;
    learnTimer=setInterval(async function(){
      if(!learnMode){stopLearnPolling();return;}
      if(inFlight)return;
      inFlight=true;
      try{
        var r=await fetch(url+'/api/learn');
        if(!r.ok)return;
        var d=await r.json();
        if(d&&d.captured){
          stopLearnPolling();
          capturedSig={protocol:d.protocol||'RAW',code:d.code||'0x0',bits:d.bits||32,raw:(d.protocol==='RAW'||(d.bits||0)>64)?d.raw:undefined};
          learnNotice='Kod odebrany — kliknij przycisk na pilocie, aby go nadpisać.';
          logEl.textContent='Odebrano: '+capturedSig.protocol+' '+capturedSig.code;
          renderLearnHeaderAndStrip();
          renderGridOnly();
        }
      }catch(err){}finally{inFlight=false;}
    },800);
  }catch(e){
    learnListening=false;
    learnNotice='Brak połączenia z '+url+' — kliknij Nasłuchuj po połączeniu z ESP.';
    renderLearnHeaderAndStrip();
  }
}
async function learnFromEsp(onDone){
  var url=baseUrl();
  logEl.textContent='Skieruj oryginalny pilot w odbiornik ESP8266...';
  try{
    var start=await fetch(url+'/api/learn/start',{method:'POST'});
    if(!start.ok){logEl.textContent='Błąd /api/learn/start ('+start.status+')';return;}
    var tries=0;
    var timer=setInterval(async function(){
      tries++;
      if(tries>20){clearInterval(timer);logEl.textContent='Przekroczono czas oczekiwania na sygnał IR.';return;}
      try{
        var r=await fetch(url+'/api/learn');
        if(!r.ok)return;
        var d=await r.json();
        if(d&&d.captured){
          clearInterval(timer);
          onDone({protocol:d.protocol||'RAW',code:d.code||'0x0',bits:d.bits||32,raw:(d.protocol==='RAW'||(d.bits||0)>64)?d.raw:undefined});
          logEl.textContent='Przechwycono: '+(d.protocol||'NEC')+' '+(d.code||'0x0');
        }
      }catch(err){}
    },750);
  }catch(e){
    logEl.textContent='Brak połączenia z ESP8266 przy '+url;
  }
}

function renderDevicesSelect(){
  devSel.innerHTML='';
  devices.forEach(function(d){
    var o=document.createElement('option');
    o.value=d.id;
    o.textContent=d.name+(d.brand?' ('+d.brand+')':'');
    if(d.id===activeId)o.selected=true;
    devSel.appendChild(o);
  });
  delDevBtn.disabled=devices.length<=1;
  delDevBtn.textContent=confirmDelId===activeId?'Potwierdź':'Usuń';
}
function renderExtras(){
  toggleMacrosBtn.textContent='Makra ('+macros.length+')';
  toggleMacrosBtn.className=extraTab==='macros'?'btn-dark':'';
  toggleTimerBtn.className=extraTab==='timer'?'btn-dark':'';
  if(extraTab==='macros'){
    macrosPanel.style.display='flex';
    macrosPanel.innerHTML='';
    if(!macros.length){
      var em=document.createElement('div');
      em.style.cssText='font-size:12px;color:#71717a';
      em.textContent='Brak zapisanych makr.';
      macrosPanel.appendChild(em);
    }else{
      macros.forEach(function(m){
        var row=document.createElement('div');row.className='mac-item';
        var info=document.createElement('div');info.style.cssText='min-width:0;flex:1';
        var nm=document.createElement('div');nm.style.cssText='font-size:12px;font-weight:700';nm.textContent=m.name;
        var st=document.createElement('div');st.style.cssText='font-size:11px;color:#71717a';st.textContent=m.steps.length+' krok.';
        info.appendChild(nm);info.appendChild(st);
        var go=document.createElement('button');go.type='button';go.className='btn-dark';go.textContent='Uruchom';
        go.style.minHeight='34px';
        go.onclick=function(){runMacro(m);};
        row.appendChild(info);row.appendChild(go);macrosPanel.appendChild(row);
      });
    }
  }else{
    macrosPanel.style.display='none';
  }
  if(extraTab==='timer'){
    timerPanel.style.display='flex';
    timerPanel.innerHTML='';
    var d=getActiveDevice();
    var tOpts=d.buttons.filter(function(b){return !isNonIrRole(b.role);});
    var sel=document.createElement('select');
    tOpts.forEach(function(b){var o=document.createElement('option');o.value=b.id;o.textContent=d.name+' · '+b.label;if(b.role==='power')o.selected=true;sel.appendChild(o);});
    timerPanel.appendChild(sel);
    var quick=document.createElement('div');quick.className='row';
    [15,30,60,90].forEach(function(m){
      var qb=document.createElement('button');qb.type='button';qb.className='btn-muted';qb.style.flex='1';qb.textContent=m+'m';
      qb.onclick=function(){
        var tb=tOpts.find(function(x){return x.id===sel.value;})||tOpts[0];
        if(tb)startTimerReq(m,d.name+': '+tb.label,tb.signal);
      };
      quick.appendChild(qb);
    });
    timerPanel.appendChild(quick);
    var crow=document.createElement('div');crow.className='row';
    var minIn=document.createElement('input');minIn.type='number';minIn.min=1;minIn.value=timerMinutes;minIn.style.width='84px';
    minIn.onchange=function(){timerMinutes=Math.max(1,Number(minIn.value)||30);};
    var setB=document.createElement('button');setB.type='button';setB.className='btn-accent';setB.style.flex='1';setB.textContent='Ustaw';
    setB.onclick=function(){
      var tb=tOpts.find(function(x){return x.id===sel.value;})||tOpts[0];
      if(tb)startTimerReq(timerMinutes,d.name+': '+tb.label,tb.signal);
    };
    var canB=document.createElement('button');canB.type='button';canB.className='btn-danger';canB.textContent='Anuluj sen';
    canB.onclick=function(){cancelTimerReq();};
    crow.appendChild(minIn);crow.appendChild(setB);crow.appendChild(canB);timerPanel.appendChild(crow);
  }else{
    timerPanel.style.display='none';
  }
}

function createTemplateButtons(tpl,prefix){
  if(tpl==='hifi'){
    var pSeed=SEED.find(function(x){return x.id==='pioneer-xr056';});
    if(pSeed)return clone(pSeed.buttons).map(function(b,i){b.id=prefix+'-b'+i;return b;});
  }
  if(tpl==='ac'){
    return [
      {id:prefix+'-1',label:'Zasilanie',role:'power',width:'full',height:'normal',accent:true,signal:{protocol:'NEC',code:'0xB24D9F60',bits:32}},
      {id:prefix+'-2',label:'Temp',role:'dual',width:'half',height:'tall',dualOrientation:'horizontal',primaryLabel:'-',secondaryLabel:'+',signal:{protocol:'NEC',code:'0xB24D5FA0',bits:32},secondarySignal:{protocol:'NEC',code:'0xB24D7F80',bits:32}},
      {id:prefix+'-3',label:'Tryb',role:'mode',width:'half',height:'tall',signal:{protocol:'NEC',code:'0xB24D1FE0',bits:32}},
      {id:prefix+'-4',label:'Wentylator',role:'fan',width:'half',height:'normal',signal:{protocol:'NEC',code:'0xB24DBF40',bits:32}},
      {id:prefix+'-5',label:'Żaluzje',role:'swing',width:'half',height:'normal',signal:{protocol:'NEC',code:'0xB24D6B94',bits:32}}
    ];
  }
  if(tpl==='empty'){
    return [{id:prefix+'-1',label:'Zasilanie',role:'power',width:'full',height:'normal',accent:true,signal:{protocol:'NEC',code:'0x20DF10EF',bits:32}}];
  }
  return [
    {id:prefix+'-1',label:'Zasilanie',role:'power',width:'third',height:'normal',accent:true,signal:{protocol:'NEC',code:'0x20DF10EF',bits:32}},
    {id:prefix+'-2',label:'Źródło',role:'source',width:'third',height:'normal',signal:{protocol:'NEC',code:'0x20DFD02F',bits:32}},
    {id:prefix+'-3',label:'Wycisz',role:'mute',width:'third',height:'normal',signal:{protocol:'NEC',code:'0x20DF906F',bits:32}},
    {id:prefix+'-4',label:'Głośność',role:'dual',width:'half',height:'double',dualOrientation:'vertical',primaryLabel:'+',secondaryLabel:'-',signal:{protocol:'NEC',code:'0x20DF40BF',bits:32},secondarySignal:{protocol:'NEC',code:'0x20DFC03F',bits:32}},
    {id:prefix+'-5',label:'Kanał',role:'dual',width:'half',height:'double',dualOrientation:'vertical',primaryLabel:'+',secondaryLabel:'-',signal:{protocol:'NEC',code:'0x20DF00FF',bits:32},secondarySignal:{protocol:'NEC',code:'0x20DF807F',bits:32}}
  ];
}

function mkProtoSelect(val,onChange){
  var s=document.createElement('select');
  var list=PROTOS.slice();
  if(val&&list.indexOf(val)<0)list.unshift(val);
  list.forEach(function(p){var o=document.createElement('option');o.value=p;o.textContent=p;if(p===val)o.selected=true;s.appendChild(o);});
  s.onchange=function(){onChange(s.value);};
  return s;
}

function renderEditor(){
  if(!editMode){editorEl.style.display='none';editorEl.innerHTML='';return;}
  editorEl.style.display='flex';
  editorEl.innerHTML='';
  var d=getActiveDevice();
  var idx=d.buttons.findIndex(function(b){return b.id===selectedBtnId;});
  if(idx<0&&d.buttons.length){idx=0;selectedBtnId=d.buttons[0].id;}
  var btn=idx>=0?d.buttons[idx]:null;

  if(btn){
    var top=document.createElement('div');top.className='row';
    if(btn.role==='spacer'){
      var spTag=document.createElement('div');
      spTag.style.cssText='flex:1;padding:8px;border:1px dashed #3f3f46;border-radius:10px;font-size:12px;color:#a1a1aa';
      spTag.textContent='Puste pole (odstęp)';
      top.appendChild(spTag);
    }else{
      var lblIn=document.createElement('input');lblIn.value=btn.label;lblIn.placeholder='Nazwa';lblIn.style.flex='1';
      lblIn.oninput=function(){btn.label=lblIn.value;saveState();renderGridOnly();};
      top.appendChild(lblIn);
    }
    var swapB=document.createElement('button');
    swapB.type='button';
    swapB.className=swapSourceId===btn.id?'btn-accent':'btn-muted';
    if(swapSourceId!==btn.id)swapB.style.cssText='background:#27272a;color:#e4e4e7;border-color:#3f3f46';
    swapB.textContent=swapSourceId===btn.id?'Wybierz cel':'Zamień';
    swapB.onclick=function(){swapSourceId=swapSourceId===btn.id?null:btn.id;render();};
    top.appendChild(swapB);
    var leftB=document.createElement('button');leftB.type='button';leftB.textContent='←';leftB.disabled=idx<=0;
    leftB.style.cssText='background:#27272a;color:#fff;border-color:#3f3f46;min-width:36px';
    leftB.onclick=function(){var t=d.buttons[idx-1];d.buttons[idx-1]=btn;d.buttons[idx]=t;saveState();render();};
    top.appendChild(leftB);
    var rightB=document.createElement('button');rightB.type='button';rightB.textContent='→';rightB.disabled=idx>=d.buttons.length-1;
    rightB.style.cssText='background:#27272a;color:#fff;border-color:#3f3f46;min-width:36px';
    rightB.onclick=function(){var t=d.buttons[idx+1];d.buttons[idx+1]=btn;d.buttons[idx]=t;saveState();render();};
    top.appendChild(rightB);
    editorEl.appendChild(top);

    var wWrap=document.createElement('div');
    var wLbl=document.createElement('label');wLbl.textContent='Szerokość';wWrap.appendChild(wLbl);
    var wSeg=document.createElement('div');wSeg.className='seg seg5';
    [['quarter','1/4'],['third','1/3'],['half','1/2'],['two_thirds','2/3'],['full','1/1']].forEach(function(pair){
      var b=document.createElement('button');b.type='button';b.textContent=pair[1];
      if((btn.width||'third')===pair[0])b.className='act';
      b.onclick=function(){btn.width=pair[0];saveState();render();};
      wSeg.appendChild(b);
    });
    wWrap.appendChild(wSeg);editorEl.appendChild(wWrap);

    var hWrap=document.createElement('div');
    var hLbl=document.createElement('label');hLbl.textContent='Wysokość';hWrap.appendChild(hLbl);
    var hOpts=[['compact','Mały'],['normal','Średni'],['tall','Duży']];
    if(btn.role==='dual')hOpts.push(['double','2×']);
    var hSeg=document.createElement('div');hSeg.className='seg '+(btn.role==='dual'?'seg4':'seg3');
    hOpts.forEach(function(pair){
      var b=document.createElement('button');b.type='button';b.textContent=pair[1];
      if((btn.height||'normal')===pair[0])b.className='act';
      b.onclick=function(){btn.height=pair[0];saveState();render();};
      hSeg.appendChild(b);
    });
    hWrap.appendChild(hSeg);editorEl.appendChild(hWrap);

    if(btn.role!=='spacer'&&btn.role!=='dual'){
      var cWrap=document.createElement('div');
      var cLbl=document.createElement('label');cLbl.textContent='Kolor i ikona';cWrap.appendChild(cLbl);
      var swRow=document.createElement('div');swRow.className='swatches';
      COLORS.forEach(function(c){
        var sw=document.createElement('button');sw.type='button';sw.title=c[2];
        sw.className='sw'+((btn.color||'default')===c[0]?' act':'');
        sw.style.background=c[1];
        sw.onclick=function(){btn.color=c[0]==='default'?undefined:c[0];if(c[0]!=='default')btn.accent=false;saveState();render();};
        swRow.appendChild(sw);
      });
      var icSel=document.createElement('select');icSel.style.cssText='flex:1;min-width:110px;min-height:32px;padding:4px 8px';
      ICON_LIST.forEach(function(ic){
        var o=document.createElement('option');o.value=ic;o.textContent=ic==='none'?'Ikona: domyślna':'Ikona: '+ic;
        if((btn.customIcon||'none')===ic)o.selected=true;icSel.appendChild(o);
      });
      icSel.onchange=function(){btn.customIcon=icSel.value;saveState();renderGridOnly();};
      swRow.appendChild(icSel);cWrap.appendChild(swRow);editorEl.appendChild(cWrap);
    }

    if(btn.role==='macro'){
      var mBox=document.createElement('div');mBox.className='subbox';
      var mLbl=document.createElement('label');mLbl.textContent='Przypisane makro';mBox.appendChild(mLbl);
      if(!macros.length){
        var mEmpty=document.createElement('div');mEmpty.style.cssText='font-size:11px;color:#a1a1aa';mEmpty.textContent='Brak makr w tym pliku.';mBox.appendChild(mEmpty);
      }else{
        var mSel=document.createElement('select');
        macros.forEach(function(m){var o=document.createElement('option');o.value=m.id;o.textContent=m.name+' ('+m.steps.length+' krok.)';if(m.id===btn.macroId)o.selected=true;mSel.appendChild(o);});
        mSel.onchange=function(){btn.macroId=mSel.value;var f=macros.find(function(x){return x.id===mSel.value;});if(f&&!btn.label)btn.label=f.name;saveState();renderGridOnly();};
        mBox.appendChild(mSel);
      }
      editorEl.appendChild(mBox);
    }else if(btn.role==='timer'){
      var tBox=document.createElement('div');tBox.className='subbox';
      var tRow=document.createElement('div');tRow.className='g2';
      var tmIn=document.createElement('input');tmIn.type='number';tmIn.min=1;tmIn.max=1440;tmIn.value=btn.timerMinutes||30;
      tmIn.oninput=function(){btn.timerMinutes=Math.max(1,Number(tmIn.value)||30);saveState();};
      var tgtSel=document.createElement('select');
      d.buttons.filter(function(x){return !isNonIrRole(x.role);}).forEach(function(x){
        var o=document.createElement('option');o.value=x.id;o.textContent=x.label;if(x.id===btn.timerTargetButtonId)o.selected=true;tgtSel.appendChild(o);
      });
      tgtSel.onchange=function(){btn.timerTargetButtonId=tgtSel.value;saveState();};
      tRow.appendChild(tmIn);tRow.appendChild(tgtSel);tBox.appendChild(tRow);
      var tHint=document.createElement('div');tHint.style.cssText='font-size:10px;color:#a1a1aa';tHint.textContent='Lewa: minuty · Prawa: przycisk wysyłany po odliczaniu.';
      tBox.appendChild(tHint);editorEl.appendChild(tBox);
    }else if(btn.role==='timer_cancel'){
      var tcBox=document.createElement('div');tcBox.className='subbox';
      tcBox.style.cssText='font-size:11px;color:#fca5a5';
      tcBox.textContent='Natychmiast zatrzymuje aktywny timer uśpienia w ESP8266.';
      editorEl.appendChild(tcBox);
    }else if(btn.role==='dual'){
      var oriWrap=document.createElement('div');
      var oriLbl=document.createElement('label');oriLbl.textContent='Układ podwójnego';oriWrap.appendChild(oriLbl);
      var oriSeg=document.createElement('div');oriSeg.className='seg seg2';
      [['vertical','Pionowy (góra / dół)'],['horizontal','Poziomy (lewo / prawo)']].forEach(function(pair){
        var b=document.createElement('button');b.type='button';b.textContent=pair[1];
        if((btn.dualOrientation||'vertical')===pair[0])b.className='act';
        b.onclick=function(){btn.dualOrientation=pair[0];saveState();render();};
        oriSeg.appendChild(b);
      });
      oriWrap.appendChild(oriSeg);editorEl.appendChild(oriWrap);

      if(!btn.secondarySignal)btn.secondarySignal={protocol:btn.signal.protocol,code:'0x0',bits:32};
      [{title:'Przycisk 1',isSec:false},{title:'Przycisk 2',isSec:true}].forEach(function(part){
        var sig=part.isSec?btn.secondarySignal:btn.signal;
        var box=document.createElement('div');box.className='subbox';
        var hdr=document.createElement('div');hdr.className='bar';
        var t=document.createElement('span');t.style.cssText='font-size:12px;font-weight:600;color:#f4f4f5';t.textContent=part.title;
        var lrn=document.createElement('button');lrn.type='button';lrn.textContent='Przechwyć z ESP';
        lrn.style.cssText='min-height:30px;padding:4px 8px;font-size:11px;background:#27272a;color:#fb923c;border-color:#3f3f46';
        lrn.onclick=function(){learnFromEsp(function(cap){if(part.isSec)btn.secondarySignal=cap;else btn.signal=cap;saveState();render();});};
        hdr.appendChild(t);hdr.appendChild(lrn);box.appendChild(hdr);
        var r1=document.createElement('div');r1.className='g2';
        var sIn=document.createElement('input');sIn.value=part.isSec?(btn.secondaryLabel||'-'):(btn.primaryLabel||'+');
        sIn.oninput=function(){if(part.isSec)btn.secondaryLabel=sIn.value;else btn.primaryLabel=sIn.value;saveState();renderGridOnly();};
        var pSel=mkProtoSelect(sig.protocol,function(v){sig.protocol=v;saveState();});
        r1.appendChild(sIn);r1.appendChild(pSel);box.appendChild(r1);
        var r2=document.createElement('div');r2.className='g3';
        var cIn=document.createElement('input');cIn.value=sig.code;cIn.style.fontFamily='monospace';
        cIn.oninput=function(){sig.code=cIn.value;saveState();};
        var bIn=document.createElement('input');bIn.type='number';bIn.value=sig.bits||32;bIn.style.fontFamily='monospace';
        bIn.oninput=function(){sig.bits=Number(bIn.value)||32;saveState();};
        r2.appendChild(cIn);r2.appendChild(bIn);box.appendChild(r2);
        editorEl.appendChild(box);
      });
    }else if(btn.role!=='spacer'){
      var boxS=document.createElement('div');boxS.className='subbox';
      var hdrS=document.createElement('div');hdrS.className='bar';
      var tS=document.createElement('span');tS.style.cssText='font-size:12px;font-weight:600;color:#f4f4f5';tS.textContent='Sygnał IR';
      var lrnS=document.createElement('button');lrnS.type='button';lrnS.textContent='Przechwyć z ESP';
      lrnS.style.cssText='min-height:30px;padding:4px 8px;font-size:11px;background:#27272a;color:#fb923c;border-color:#3f3f46';
      lrnS.onclick=function(){learnFromEsp(function(cap){btn.signal=cap;saveState();render();});};
      hdrS.appendChild(tS);hdrS.appendChild(lrnS);boxS.appendChild(hdrS);
      var gS=document.createElement('div');gS.className='g2';
      var pS=mkProtoSelect(btn.signal.protocol,function(v){btn.signal.protocol=v;saveState();});
      var bS=document.createElement('input');bS.type='number';bS.value=btn.signal.bits||32;bS.style.fontFamily='monospace';
      bS.oninput=function(){btn.signal.bits=Number(bS.value)||32;saveState();};
      gS.appendChild(pS);gS.appendChild(bS);boxS.appendChild(gS);
      var cS=document.createElement('input');cS.value=btn.signal.code;cS.style.fontFamily='monospace';cS.placeholder='Kod HEX';
      cS.oninput=function(){btn.signal.code=cS.value;saveState();};
      boxS.appendChild(cS);
      editorEl.appendChild(boxS);
    }
  }

  var actions=document.createElement('div');actions.className='row-wrap';
  function mkAdd(txt,cls,fn){
    var b=document.createElement('button');b.type='button';b.textContent=txt;b.className=cls;b.style.flex='1';b.style.minHeight='34px';b.style.fontSize='11px';
    b.onclick=fn;actions.appendChild(b);
  }
  mkAdd('+ Przycisk','btn-muted',function(){
    var nb={id:'btn-'+Date.now(),label:'Przycisk '+(d.buttons.length+1),role:'custom',width:'third',height:'normal',signal:{protocol:'NEC',code:'0x20DF10EF',bits:32}};
    d.buttons.push(nb);selectedBtnId=nb.id;saveState();render();
  });
  mkAdd('+ Podwójny','btn-muted',function(){
    var nb={id:'dual-'+Date.now(),label:'Kanał',role:'dual',width:'half',height:'tall',dualOrientation:'vertical',primaryLabel:'+',secondaryLabel:'-',signal:{protocol:'NEC',code:'0x20DF00FF',bits:32},secondarySignal:{protocol:'NEC',code:'0x20DF807F',bits:32}};
    d.buttons.push(nb);selectedBtnId=nb.id;saveState();render();
  });
  mkAdd('+ Puste','btn-muted',function(){
    var nb={id:'spc-'+Date.now(),label:'Puste pole',role:'spacer',width:'third',height:'normal',signal:{protocol:'NEC',code:'0x0',bits:0}};
    d.buttons.push(nb);selectedBtnId=nb.id;saveState();render();
  });
  mkAdd('+ Makro','btn-muted',function(){
    var firstM=macros[0];
    var nb={id:'macbtn-'+Date.now(),label:firstM?firstM.name:'Makro',role:'macro',width:'half',height:'normal',color:'violet',macroId:firstM?firstM.id:undefined,signal:{protocol:'NEC',code:'0x0',bits:0}};
    d.buttons.push(nb);selectedBtnId=nb.id;saveState();render();
  });
  mkAdd('+ Timer','btn-muted',function(){
    var pBtn=d.buttons.find(function(x){return x.role==='power';})||d.buttons.find(function(x){return !isNonIrRole(x.role);});
    var nb={id:'tmrbtn-'+Date.now(),label:'Sen 30 min',role:'timer',width:'half',height:'normal',color:'blue',timerMinutes:30,timerTargetButtonId:pBtn?pBtn.id:undefined,signal:{protocol:'NEC',code:'0x0',bits:0}};
    d.buttons.push(nb);selectedBtnId=nb.id;saveState();render();
  });
  mkAdd('+ Anuluj sen','btn-muted',function(){
    var nb={id:'tmrcancel-'+Date.now(),label:'Anuluj sen',role:'timer_cancel',width:'half',height:'normal',color:'red',signal:{protocol:'NEC',code:'0x0',bits:0}};
    d.buttons.push(nb);selectedBtnId=nb.id;saveState();render();
  });
  if(btn&&d.buttons.length>1){
    var del=document.createElement('button');del.type='button';del.textContent='Usuń przycisk';del.className='btn-danger';del.style.minHeight='34px';del.style.fontSize='11px';
    del.onclick=function(){
      d.buttons=d.buttons.filter(function(x){return x.id!==btn.id;});
      selectedBtnId=d.buttons[0]?d.buttons[0].id:'';
      swapSourceId=null;saveState();render();
    };
    actions.appendChild(del);
  }
  editorEl.appendChild(actions);
}

function renderLearnHeaderAndStrip(){
  var d=getActiveDevice();
  if(learnMode){
    if(capturedSig){
      devTitleEl.textContent=d.name+' · Odebrano kod';
      devTitleEl.style.color='#34d399';
      devTitleEl.style.fontSize='12px';
      devSubEl.textContent=capturedSig.protocol+' · '+capturedSig.code+' ('+(capturedSig.bits||32)+'b)';
      devSubEl.style.color='#ffffff';
      devSubEl.style.fontFamily='monospace';
      devSubEl.style.fontSize='13px';
      devSubEl.style.fontWeight='700';
    }else{
      devTitleEl.textContent=d.name+' · Uczenie IR';
      devTitleEl.style.color='#fb923c';
      devTitleEl.style.fontSize='12px';
      devSubEl.textContent=learnListening?'Nasłuch ESP8266... naciśnij pilot':'Gotowy do nasłuchu';
      devSubEl.style.color='#d4d4d8';
      devSubEl.style.fontFamily='inherit';
      devSubEl.style.fontSize='11px';
      devSubEl.style.fontWeight='500';
    }
    learnStripEl.style.display='flex';
    learnStripEl.innerHTML='';
    if(capturedSig){
      var capBar=document.createElement('div');
      capBar.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;background:#022c22;border:1px solid #047857;font-size:12px';
      var capL=document.createElement('span');capL.style.color='#6ee7b7';capL.textContent='Odebrany kod:';
      var capR=document.createElement('strong');capR.style.cssText='font-family:monospace;color:#fff';
      capR.textContent=capturedSig.protocol+' · '+capturedSig.code+' ('+(capturedSig.bits||32)+'b)';
      capBar.appendChild(capL);capBar.appendChild(capR);learnStripEl.appendChild(capBar);
    }
    var top=document.createElement('div');top.className='bar';
    var info=document.createElement('div');info.style.cssText='min-width:0;flex:1;line-height:1.35';
    if(hoveredInfo){
      info.innerHTML='<span style="color:#a1a1aa">Kod przycisku </span><strong style="color:#fff"></strong><span style="color:#a1a1aa">: </span><span style="font-family:monospace;color:#fb923c"></span>';
      info.querySelector('strong').textContent=hoveredInfo.label;
      info.querySelectorAll('span')[2].textContent=hoveredInfo.signal.protocol+' · '+hoveredInfo.signal.code+' ('+(hoveredInfo.signal.bits||32)+'b)';
    }else{
      info.style.color='#d4d4d8';
      info.textContent=learnNotice||(capturedSig?'Kliknij przycisk na pilocie, aby nadpisać jego kod.':'Najedź lub stuknij przycisk, aby podejrzeć kod.');
    }
    var listenB=document.createElement('button');
    listenB.type='button';
    listenB.textContent=learnListening?'Nasłuchuję...':'Nasłuchuj';
    listenB.style.cssText='min-height:30px;padding:4px 9px;font-size:11px;background:#27272a;color:#e4e4e7;border-color:#3f3f46;white-space:nowrap;flex-shrink:0';
    listenB.onclick=function(){startLearnLoop(false);};
    top.appendChild(info);top.appendChild(listenB);learnStripEl.appendChild(top);
  }else{
    devTitleEl.textContent=d.name;
    devTitleEl.style.color='#ffffff';
    devTitleEl.style.fontSize='15px';
    devSubEl.textContent=(d.brand||'')+(d.room?' · '+d.room:'');
    devSubEl.style.color='#a1a1aa';
    devSubEl.style.fontFamily='inherit';
    devSubEl.style.fontSize='11px';
    devSubEl.style.fontWeight='400';
    learnStripEl.style.display='none';
    learnStripEl.innerHTML='';
  }
}

function assignCapturedToButton(btn,part){
  if(isNonIrRole(btn.role))return;
  if(!capturedSig){
    hoveredInfo={label:btn.role==='dual'?(btn.label+' '+(part==='secondary'?(btn.secondaryLabel||'-'):(btn.primaryLabel||'+'))):btn.label,signal:(part==='secondary'&&btn.secondarySignal)?btn.secondarySignal:btn.signal};
    learnNotice='Najpierw odbierz sygnał z ESP8266 (kliknij Nasłuchuj).';
    renderLearnHeaderAndStrip();
    return;
  }
  var sigCopy={protocol:capturedSig.protocol,code:capturedSig.code,bits:capturedSig.bits||32};
  if(capturedSig.raw)sigCopy.raw=capturedSig.raw.slice();
  if(btn.role==='dual'&&part==='secondary')btn.secondarySignal=sigCopy;
  else btn.signal=sigCopy;
  saveState();
  var key=btn.role==='dual'?(btn.id+'::'+part):btn.id;
  var pTxt=btn.role==='dual'?' ('+(part==='secondary'?(btn.secondaryLabel||'-'):(btn.primaryLabel||'+'))+')':'';
  hoveredInfo={label:btn.label+pTxt,signal:sigCopy};
  lastAssignedKey=key;
  setTimeout(function(){lastAssignedKey=null;renderGridOnly();},900);
  learnNotice='Nadpisano: '+btn.label+pTxt+' → '+sigCopy.protocol+' '+sigCopy.code;
  logEl.textContent=learnNotice;
  capturedSig=null;
  renderGridOnly();
  startLearnLoop(true);
}

function setHoverInfo(key,label,signal){
  if(!learnMode)return;
  hoveredKey=key;
  hoveredInfo=key?{label:label,signal:signal}:null;
  renderLearnHeaderAndStrip();
  document.querySelectorAll('[data-code-key]').forEach(function(el){
    el.style.display=(el.getAttribute('data-code-key')===hoveredKey)?'inline-block':'none';
  });
}

function renderGridOnly(){
  var d=getActiveDevice();
  renderLearnHeaderAndStrip();
  btnsEl.innerHTML='';
  d.buttons.forEach(function(b,idx){
    var wCls='w-'+(b.width||'third');
    var hCls='h-'+(b.height||'normal');
    if(b.role==='spacer'&&!editMode){
      var sp=document.createElement('div');sp.className=wCls+' '+hCls;btnsEl.appendChild(sp);return;
    }
    var isDual=b.role==='dual'&&b.secondarySignal;
    if(isDual&&!editMode){
      var box=document.createElement('div');
      box.className='dual '+(b.dualOrientation==='horizontal'?'h':'v')+' '+wCls+(b.height==='double'?' h-double':' '+(b.dualOrientation==='horizontal'?hCls:''));
      function mkHalf(part,lbl,sig){
        var k=b.id+'::'+part;
        var hb=document.createElement('button');hb.type='button';
        if(learnMode&&lastAssignedKey===k)hb.className='learn-saved';
        else if(learnMode&&capturedSig)hb.className='learn-ready';
        if(learnMode&&sig)hb.title=b.label+' '+lbl+': '+sig.protocol+' '+sig.code+' ('+(sig.bits||32)+'b)';
        var sTxt=document.createElement('span');sTxt.style.cssText='font-size:13px;font-weight:700;color:#fff;padding:0';sTxt.textContent=lbl;
        hb.appendChild(sTxt);
        if(learnMode&&sig){
          var cp=document.createElement('span');cp.className='code-pill';cp.setAttribute('data-code-key',k);
          cp.textContent=sig.code;cp.style.display=(hoveredKey===k)?'inline-block':'none';
          hb.appendChild(cp);
          hb.onmouseenter=function(){setHoverInfo(k,b.label+' ('+lbl+')',sig);};
          hb.onmouseleave=function(){setHoverInfo(null,'',null);};
          hb.onfocus=function(){setHoverInfo(k,b.label+' ('+lbl+')',sig);};
        }
        hb.onclick=function(){if(learnMode){assignCapturedToButton(b,part);return;}fire(b.label+' '+lbl,sig);};
        return hb;
      }
      box.appendChild(mkHalf('primary',b.primaryLabel||'+',b.signal));
      var mid=document.createElement('span');mid.textContent=b.label;box.appendChild(mid);
      box.appendChild(mkHalf('secondary',b.secondaryLabel||'-',b.secondarySignal));
      btnsEl.appendChild(box);return;
    }
    var el=document.createElement('button');el.type='button';
    var cls='rbtn '+wCls+' '+(isDual&&b.height==='double'?'h-double':hCls);
    if(b.role==='spacer')cls+=' spc';
    else if(b.color&&b.color!=='default')cls+=' c-'+b.color;
    else if(b.accent||b.role==='power')cls+=' pwr';
    else if(b.role==='macro')cls+=' c-violet';
    else if(b.role==='timer')cls+=' c-blue';
    else if(b.role==='timer_cancel')cls+=' c-red';
    if(editMode&&b.id===selectedBtnId)cls+=' sel';
    if(editMode&&swapSourceId&&swapSourceId!==b.id)cls+=' swap-target';
    var learnable=!isNonIrRole(b.role);
    if(learnMode&&!editMode&&learnable){
      if(lastAssignedKey===b.id)cls+=' learn-saved';
      else if(capturedSig)cls+=' learn-ready';
      el.title=b.label+': '+b.signal.protocol+' '+b.signal.code+' ('+(b.signal.bits||32)+'b)';
    }
    el.className=cls;
    var icName=(b.customIcon&&b.customIcon!=='none')?b.customIcon:(b.role==='macro'||b.role==='timer'||b.role==='timer_cancel'||b.role==='power'?b.role:'');
    if(icName&&ICON_PATHS[icName]&&b.role!=='spacer'){
      var icWrap=document.createElement('span');icWrap.style.cssText='display:inline-flex;align-items:center';icWrap.innerHTML=svgIcon(icName);
      el.appendChild(icWrap);
    }
    var txtSpan=document.createElement('span');
    txtSpan.textContent=isDual?(b.label+' ('+(b.primaryLabel||'+')+'/'+(b.secondaryLabel||'-')+')'):b.label;
    el.appendChild(txtSpan);
    if(learnMode&&!editMode&&learnable){
      var pill=document.createElement('span');pill.className='code-pill';pill.setAttribute('data-code-key',b.id);
      pill.textContent=b.signal.code;pill.style.display=(hoveredKey===b.id)?'inline-block':'none';
      el.appendChild(pill);
      el.onmouseenter=function(){setHoverInfo(b.id,b.label,b.signal);};
      el.onmouseleave=function(){setHoverInfo(null,'',null);};
      el.onfocus=function(){setHoverInfo(b.id,b.label,b.signal);};
    }
    el.onclick=function(){
      if(learnMode&&!editMode){if(learnable)assignCapturedToButton(b,'primary');return;}
      if(!editMode){handleButtonPress(d,b);return;}
      if(swapSourceId){
        if(swapSourceId!==b.id){
          var fromI=d.buttons.findIndex(function(x){return x.id===swapSourceId;});
          if(fromI>=0){var tmp=d.buttons[fromI];d.buttons[fromI]=d.buttons[idx];d.buttons[idx]=tmp;saveState();}
        }
        swapSourceId=null;selectedBtnId=b.id;render();return;
      }
      selectedBtnId=b.id;render();
    };
    btnsEl.appendChild(el);
  });
}

function render(){
  renderDevicesSelect();
  renderGridOnly();
  renderEditor();
  renderExtras();
  learnBtn.textContent=learnMode?'Zakończ':'Uczenie IR';
  learnBtn.style.background=learnMode?'#059669':'#27272a';
  learnBtn.style.color='#fff';
  editBtn.textContent=editMode?'Gotowe':'Edytuj';
  editBtn.style.background=editMode?'#ea580c':'#27272a';
  editBtn.style.color='#fff';
}

devSel.onchange=function(){
  activeId=devSel.value;
  var d=getActiveDevice();
  selectedBtnId=d.buttons[0]?d.buttons[0].id:'';
  swapSourceId=null;confirmDelId=null;hoveredInfo=null;hoveredKey=null;
  saveState();render();
};
learnBtn.onclick=function(){
  if(learnMode){learnMode=false;stopLearnPolling();hoveredInfo=null;hoveredKey=null;render();return;}
  editMode=false;swapSourceId=null;learnMode=true;learnNotice='';render();startLearnLoop();
};
editBtn.onclick=function(){
  learnMode=false;stopLearnPolling();hoveredInfo=null;hoveredKey=null;
  editMode=!editMode;swapSourceId=null;
  if(editMode&&!selectedBtnId){var d=getActiveDevice();if(d.buttons[0])selectedBtnId=d.buttons[0].id;}
  render();
};
toggleMacrosBtn.onclick=function(){extraTab=extraTab==='macros'?'none':'macros';renderExtras();};
toggleTimerBtn.onclick=function(){extraTab=extraTab==='timer'?'none':'timer';renderExtras();};
document.getElementById('toggleNewDev').onclick=function(){
  newDevForm.style.display=newDevForm.style.display==='none'?'flex':'none';
};
document.getElementById('cancelNewDev').onclick=function(){newDevForm.style.display='none';};
newDevForm.onsubmit=function(e){
  e.preventDefault();
  var name=document.getElementById('ndName').value.trim();
  if(!name)return;
  var tpl=document.getElementById('ndTpl').value;
  var brand=document.getElementById('ndBrand').value.trim()||'Własne IR';
  var id='dev-'+Date.now();
  var nd={id:id,name:name,brand:brand,room:'Dom',category:tpl==='ac'?'ac':'tv',buttons:createTemplateButtons(tpl,id)};
  devices.push(nd);activeId=nd.id;selectedBtnId=nd.buttons[0]?nd.buttons[0].id:'';
  document.getElementById('ndName').value='';document.getElementById('ndBrand').value='';
  newDevForm.style.display='none';saveState();render();
};
delDevBtn.onclick=function(){
  if(devices.length<=1)return;
  if(confirmDelId!==activeId){
    confirmDelId=activeId;renderDevicesSelect();
    logEl.textContent='Kliknij ponownie „Potwierdź”, aby usunąć pilota.';
    return;
  }
  confirmDelId=null;
  devices=devices.filter(function(d){return d.id!==activeId;});
  activeId=devices[0].id;selectedBtnId=devices[0].buttons[0]?devices[0].buttons[0].id:'';
  saveState();render();logEl.textContent='Usunięto pilota.';
};
document.getElementById('expDevBtn').onclick=function(){
  var d=getActiveDevice();
  var ref={};d.buttons.forEach(function(b){if(b.role==='macro'&&b.macroId)ref[b.macroId]=true;});
  var bMac=macros.filter(function(m){return ref[m.id];});
  var obj={format:'ir-pilot-remote',version:1,exportedAt:new Date().toISOString(),device:clone(d)};
  if(bMac.length)obj.macros=bMac;
  var slug=(d.name||'pilot').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')||'pilot';
  var blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json;charset=utf-8'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download='pilot_'+slug+'.json';a.click();
  URL.revokeObjectURL(url);
  logEl.textContent='Wyeksportowano pilota: pilot_'+slug+'.json';
};
var impFile=document.getElementById('impFile');
document.getElementById('impDevBtn').onclick=function(){impFile.click();};
impFile.onchange=async function(e){
  var f=e.target.files&&e.target.files[0];impFile.value='';if(!f)return;
  try{
    var p=JSON.parse(await f.text());
    var list=p.device?[p.device]:(Array.isArray(p.devices)?p.devices:(p.name&&Array.isArray(p.buttons)?[p]:[]));
    if(!list.length){logEl.textContent='Nie rozpoznano pliku pilota JSON.';return;}
    var stamp=Date.now();
    var macMap={};
    if(Array.isArray(p.macros)){
      p.macros.forEach(function(m,mi){
        if(!m||!m.id||!m.name)return;
        var nid=macros.some(function(x){return x.id===m.id;})?(m.id+'-imp-'+stamp+'-'+mi):m.id;
        macMap[m.id]=nid;
        macros.push(Object.assign(clone(m),{id:nid}));
      });
    }
    var added=0;
    list.forEach(function(raw,di){
      if(!raw||!raw.name||!Array.isArray(raw.buttons))return;
      var c=clone(raw);
      if(devices.some(function(x){return x.id===c.id;}))c.id=(c.id||'dev')+'-imp-'+stamp+'-'+di;
      c.buttons.forEach(function(b){if(b.role==='macro'&&b.macroId&&macMap[b.macroId])b.macroId=macMap[b.macroId];});
      devices.push(c);activeId=c.id;added++;
    });
    if(!added){logEl.textContent='Brak poprawnych pilotów w pliku JSON.';return;}
    saveState();render();
    logEl.textContent='Zaimportowano '+added+' '+(added===1?'pilota':'pilotów')+'.';
  }catch(err){logEl.textContent='Nie udało się odczytać pliku JSON.';}
};
document.getElementById('resetBtn').onclick=function(){
  devices=clone(SEED);macros=clone(SEED_MACROS);
  activeId=devices[0].id;selectedBtnId=devices[0].buttons[0]?devices[0].buttons[0].id:'';
  swapSourceId=null;confirmDelId=null;saveState();render();
  logEl.textContent='Przywrócono eksportowany układ.';
};

render();
</script>
</body>
</html>`;
}

