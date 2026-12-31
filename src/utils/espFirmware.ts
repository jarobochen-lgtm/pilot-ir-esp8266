import { APConfig, RemoteDevice } from '../types/ir';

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

export function generateEsp8266Firmware(config: APConfig): string {
  const apSsid = escapeCppString(config.apSsid || 'ESP-IR-Pilot');
  const apPass = config.apOpenNetwork ? '' : escapeCppString(config.apPassword || 'pilot1234');
  const staSsid = escapeCppString(config.staSsid || '');
  const staPass = escapeCppString(config.staPassword || '');
  const apIpList = ipToCommaList(config.apIp, '192, 168, 4, 1');
  const apGwList = ipToCommaList(config.apGateway, '192, 168, 4, 1');
  const apSubList = ipToCommaList(config.apSubnet, '255, 255, 255, 0');

  return `/*
 * IR Studio — Firmware ESP8266 (Tryb Access Point + API REST + Captive Portal)
 * Wygenerowano automatycznie dla konfiguracji:
 *   Tryb Wi-Fi: ${config.wifiMode === 'AP_STA' ? 'WIFI_AP_STA (AP + Domowe Wi-Fi)' : 'WIFI_AP (Samodzielny Punkt Dostępowy)'}
 *   SSID AP:    ${config.apSsid}
 *   IP AP:      ${config.apIp}
 *   IR TX Pin:  GPIO${config.irTxPin}
 *   IR RX Pin:  GPIO${config.irRxPin}
 *
 * Wymagane biblioteki (Arduino Library Manager):
 *   1. IRremoteESP8266 (>= 2.8.6) by crankyoldgit
 *   2. ArduinoJson (>= 6.21 lub 7.x) by Benoit Blanchon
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

// Domyślne ustawienia sprzętowe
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

// Prosty panel awaryjny serwowany prosto z ESP8266 (http://${config.apIp})
const char INDEX_HTML[] PROGMEM = R"rawliteral(
<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8">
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
</style></head><body><div class="box">
<h1>ESP8266 Pilot IR — Tryb AP</h1>
<p>Moduł działa jako punkt dostępowy. Użyj aplikacji IR Studio lub zapisz nową konfigurację AP poniżej.</p>
<div id="netInfo" style="margin:0 0 14px;padding:10px 12px;background:#f4f4f5;border:1px solid #e4e4e7;border-radius:10px;font-size:12px;font-family:monospace;line-height:1.5;color:#27272a">Odczyt informacji sieciowych...</div>
<form id="f">
<label>Nazwa sieci AP (SSID)</label><input id="ssid" value="${apSsid}" required>
<label>Hasło AP (min. 8 znaków lub puste = otwarta)</label><input id="pass" type="password" value="${apPass}">
<label>Kanał Wi-Fi (1-13)</label><input id="ch" type="number" min="1" max="13" value="${config.apChannel}">
<button type="submit">Zapisz konfigurację AP i zrestartuj</button>
</form>
<button class="btn-accent" onclick="testSend()">Wyślij testowy sygnał NEC (Power)</button>
<a href="/update" style="display:block;text-align:center;margin-top:10px;padding:10px;border:1px solid #d4d4d8;border-radius:10px;color:#27272a;text-decoration:none;font-size:13px;font-weight:600">Aktualizacja firmware przez Wi-Fi (OTA)</a>
<p id="msg" style="margin-top:12px;font-size:13px"></p>
<script>
(async function(){
  try{
    const r=await fetch('/api/info');
    if(!r.ok)return;
    const d=await r.json();
    let txt='AP: http://'+d.ip;
    if(d.staConnected&&d.staIp)txt+='\\nSTA: http://'+d.staIp+' ('+d.staRssi+' dBm)';
    if(d.mdns)txt+='\\nmDNS: http://'+d.mdns;
    const el=document.getElementById('netInfo');
    el.style.whiteSpace='pre-line';
    el.textContent=txt;
  }catch(e){}
})();
async function testSend(){
  const r=await fetch('/api/send',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({protocol:'NEC',code:'0x20DF10EF',bits:32,repeat:1})});
  document.getElementById('msg').textContent=r.ok?'Wysłano testowy sygnał IR!':'Błąd wysyłania';
}
document.getElementById('f').onsubmit=async(e)=>{e.preventDefault();
  const body={apSsid:ssid.value,apPassword:pass.value,apChannel:parseInt(ch.value,10)||6};
  const r=await fetch('/api/ap-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  document.getElementById('msg').textContent=r.ok?'Zapisano! Połącz się ponownie z siecią AP.':'Błąd zapisu';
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
  doc["txPin"] = cfg.txPin;
  doc["rxPin"] = cfg.rxPin;

  serializeJson(doc, f);
  f.close();
}

String wifiStatusToText(wl_status_t st) {
  switch (st) {
    case WL_CONNECTED: return "Polaczono";
    case WL_NO_SSID_AVAIL: return "Nie znaleziono sieci (sprawdz SSID i czy to 2.4 GHz)";
    case WL_WRONG_PASSWORD: return "Bledne haslo Wi-Fi";
    case WL_CONNECT_FAILED: return "Polaczenie odrzucone";
    case WL_CONNECTION_LOST: return "Utracono polaczenie";
    case WL_DISCONNECTED: return "Rozlaczono";
    case WL_IDLE_STATUS: return "Oczekiwanie (idle)";
    default: return "Kod statusu: " + String(st);
  }
}

void printStaDetails() {
  Serial.println("----------------------------------------");
  Serial.println("[Wi-Fi STA] Status:  POLACZONO");
  Serial.println("[Wi-Fi STA] SSID:    " + WiFi.SSID());
  Serial.println("[Wi-Fi STA] IP:      " + WiFi.localIP().toString());
  Serial.println("[Wi-Fi STA] Maska:   " + WiFi.subnetMask().toString());
  Serial.println("[Wi-Fi STA] Brama:   " + WiFi.gatewayIP().toString());
  Serial.println("[Wi-Fi STA] DNS:     " + WiFi.dnsIP().toString());
  Serial.println("[Wi-Fi STA] Sygnal:  " + String(WiFi.RSSI()) + " dBm");
  Serial.println("[Wi-Fi STA] MAC:     " + WiFi.macAddress());
  Serial.println("[Wi-Fi STA] Pilot:   http://" + WiFi.localIP().toString());
  Serial.println("[Wi-Fi STA] mDNS:    http://ir-pilot.local");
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
  Serial.println("[Wi-Fi] Tryb:        " + cfg.wifiMode);
  Serial.println(String("[Wi-Fi AP] Start:    ") + (apOk ? "OK" : "BLAD"));
  Serial.println("[Wi-Fi AP] SSID:     " + cfg.apSsid + (cfg.apHidden ? " (ukryta)" : ""));
  Serial.println(String("[Wi-Fi AP] Haslo:    ") + (passPtr ? "WPA2 (min. 8 znakow)" : "Brak (siec otwarta)"));
  Serial.println("[Wi-Fi AP] Kanal:    " + String(cfg.apChannel));
  Serial.println("[Wi-Fi AP] IP:       " + WiFi.softAPIP().toString());
  Serial.println("[Wi-Fi AP] Brama:    " + gateway.toString());
  Serial.println("[Wi-Fi AP] Maska:    " + subnet.toString());
  Serial.println("[Wi-Fi AP] MAC:      " + WiFi.softAPmacAddress());
  Serial.println(String("[Wi-Fi AP] Portal:   ") + (cfg.captivePortal ? "WL" : "WYL"));
  Serial.println("----------------------------------------");

  if (cfg.captivePortal) {
    dnsServer.start(53, "*", localIp);
  }

  if (cfg.wifiMode == "AP_STA") {
    if (cfg.staSsid.length() == 0) {
      Serial.println("[Wi-Fi STA] Brak ustawionego SSID domowego Wi-Fi.");
      return;
    }

    Serial.print("[Wi-Fi STA] Laczenie z siecia \\"" + cfg.staSsid + "\\"");
    WiFi.begin(cfg.staSsid.c_str(), cfg.staPass.c_str());

    const uint8_t maxAttempts = 30; // ok. 15 s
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
      Serial.println("[Wi-Fi STA] Nie udalo sie polaczyc: " + wifiStatusToText(WiFi.status()));
      Serial.println("[Wi-Fi STA] Tryb AP nadal dziala pod: http://" + WiFi.softAPIP().toString());
      Serial.println("[Wi-Fi STA] Modul bedzie probowal polaczyc sie w tle...");
    }
  }
}

void handleOptions() {
  sendCorsHeaders();
  server.send(204);
}

void handleInfo() {
  sendCorsHeaders();
  bool staConnected = (WiFi.status() == WL_CONNECTED);
  JsonDocument doc;
  doc["chipId"] = String(ESP.getChipId(), HEX);
  doc["mode"] = cfg.wifiMode;
  doc["apSsid"] = cfg.apSsid;
  doc["ip"] = WiFi.softAPIP().toString();
  doc["staConnected"] = staConnected;
  doc["staIp"] = staConnected ? WiFi.localIP().toString() : "";
  doc["staRssi"] = staConnected ? WiFi.RSSI() : 0;
  doc["mdns"] = "ir-pilot.local";
  doc["txPin"] = cfg.txPin;
  doc["rxPin"] = cfg.rxPin;
  doc["uptimeSec"] = millis() / 1000;
  doc["freeHeap"] = ESP.getFreeHeap();

  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

bool transmitIrSignal(const String& proto, const String& codeStr, uint16_t bits, uint16_t repeat, uint16_t khz, const uint16_t* rawBuf, uint16_t rawLen) {
  uint64_t codeVal = strtoull(codeStr.c_str(), nullptr, 16);
  bool sent = false;
  decode_type_t protoType = strToDecodeType(proto.c_str());

  // Uniwersalne nadawanie każdego rozpoznanego protokołu <= 64 bit
  if (proto != "RAW" && protoType != UNKNOWN && !hasACState(protoType) && bits <= 64) {
    uint16_t sendBits = bits;
    if (protoType == PIONEER && sendBits <= 32 && codeVal <= 0xFFFFFFFFULL) {
      codeVal = (codeVal << 32) | codeVal;
      sendBits = 64;
    }
    sent = irsend->send(protoType, codeVal, sendBits, repeat);
  }

  // Fallback: RAW, nieznane protokoły lub długie ramki klimatyzacji (>64 bit)
  if (!sent && rawBuf != nullptr && rawLen > 0 && rawLen <= 1024) {
    irsend->sendRaw(const_cast<uint16_t*>(rawBuf), rawLen, khz);
    sent = true;
  }
  return sent;
}

void handleSendIR() {
  sendCorsHeaders();
  if (!server.hasArg("plain")) {
    server.send(400, "application/json", "{\\"error\\":\\"Brak danych JSON\\"}");
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\\"error\\":\\"Nieprawidłowy JSON\\"}");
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
    Serial.println("[IR TX] Nieobslugiwany sygnal (brak RAW lub nieznany protokol): " + proto + " " + codeStr);
    server.send(400, "application/json", "{\\"ok\\":false,\\"error\\":\\"Nieobslugiwany protokol lub brak danych RAW\\"}");
    return;
  }

  Serial.println("[IR TX] Wyslano: " + proto + " " + codeStr + " (" + String(bits) + "b)");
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
    server.send(400, "application/json", "{\\"error\\":\\"Brak danych\\"}");
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\\"error\\":\\"Nieprawidlowy JSON\\"}");
    return;
  }

  if (doc["cancel"] | false) {
    sleepTimerActive = false;
    clearSleepTimerRaw();
    Serial.println("[TIMER] Anulowano timer uspienia");
    server.send(200, "application/json", "{\\"ok\\":true,\\"active\\":false,\\"remainingSec\\":0}");
    return;
  }

  uint32_t delaySec = doc["delaySec"] | 0;
  if (delaySec < 5 || delaySec > 86400) {
    server.send(400, "application/json", "{\\"error\\":\\"Zakres czasu: 5s - 24h\\"}");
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
  Serial.println("[TIMER] Ustawiono na " + String(delaySec) + "s -> " + sleepTimerLabel + " (" + sleepTimerProto + " " + sleepTimerCode + ")");
  handleTimerGet();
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
    // Wstrzykujemy tablicę raw bezpośrednio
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
    server.send(400, "application/json", "{\\"error\\":\\"Brak danych\\"}");
    return;
  }

  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\\"error\\":\\"Błąd JSON\\"}");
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
  if (doc["irTxPin"].is<uint8_t>()) cfg.txPin = doc["irTxPin"].as<uint8_t>();
  if (doc["irRxPin"].is<uint8_t>()) cfg.rxPin = doc["irRxPin"].as<uint8_t>();

  saveConfigToFS();
  Serial.println("[CONFIG] Zapisano nowa konfiguracje Wi-Fi/AP. Restart ESP8266...");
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
  Serial.println("  IR Studio — ESP8266 Pilot IR");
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
  Serial.println("[IR]  Nosna:         " + String(IR_KHZ) + " kHz");

  irsend = new IRsend(cfg.txPin);
  irsend->begin();

  irrecv = new IRrecv(cfg.rxPin, CAPTURE_BUF_SIZE, IR_TIMEOUT_MS, true);
  irrecv->enableIRIn();

  setupWiFiAP();

  server.on("/", HTTP_GET, []() { server.send_P(200, "text/html", INDEX_HTML); });
  server.on("/api/info", HTTP_GET, handleInfo);
  server.on("/api/send", HTTP_POST, handleSendIR);
  server.on("/api/learn/start", HTTP_POST, handleLearnStart);
  server.on("/api/learn", HTTP_GET, handleLearnPoll);
  server.on("/api/timer", HTTP_GET, handleTimerGet);
  server.on("/api/timer", HTTP_POST, handleTimerPost);
  server.on("/api/ap-config", HTTP_POST, handleApConfig);

  // Obsługa CORS preflight (OPTIONS)
  server.on("/api/info", HTTP_OPTIONS, handleOptions);
  server.on("/api/send", HTTP_OPTIONS, handleOptions);
  server.on("/api/learn/start", HTTP_OPTIONS, handleOptions);
  server.on("/api/learn", HTTP_OPTIONS, handleOptions);
  server.on("/api/timer", HTTP_OPTIONS, handleOptions);
  server.on("/api/ap-config", HTTP_OPTIONS, handleOptions);

  httpUpdater.setup(&server, "/update");

  // Captive Portal — przekierowanie nieznanych adresów na panel
  server.onNotFound([]() {
    if (cfg.captivePortal) {
      server.sendHeader("Location", String("http://") + WiFi.softAPIP().toString(), true);
      server.send(302, "text/plain", "");
    } else {
      server.send(404, "text/plain", "Not Found");
    }
  });

  server.begin();
  if (MDNS.begin("ir-pilot")) {
    MDNS.addService("http", "tcp", 80);
    Serial.println("[mDNS] Adres: http://ir-pilot.local");
  } else {
    Serial.println("[mDNS] Blad startu mDNS");
  }
  ArduinoOTA.setHostname("ir-pilot");
  ArduinoOTA.begin();
  Serial.println("[OTA] Aktualizacja HTTP: /update | ArduinoOTA: ir-pilot");
  Serial.println("[HTTP] Serwer uruchomiony na porcie 80");
  Serial.println("[HTTP] Endpointy: /api/info, /api/send, /api/learn, /api/timer, /api/ap-config, /update");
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
    Serial.println(String("[TIMER] Wykonano: ") + sleepTimerLabel + " (" + (ok ? "OK" : "BLAD") + ")");
    clearSleepTimerRaw();
    blinkStatus(3);
  }

  // Wykrycie pozniejszego polaczenia lub rozlaczenia z routerem (STA)
  if (cfg.wifiMode == "AP_STA") {
    bool nowConnected = (WiFi.status() == WL_CONNECTED);
    if (nowConnected && !lastStaConnected) {
      lastStaConnected = true;
      Serial.println();
      Serial.println("[Wi-Fi STA] Polaczono z routerem!");
      printStaDetails();
    } else if (!nowConnected && lastStaConnected) {
      lastStaConnected = false;
      Serial.println("[Wi-Fi STA] Utracono polaczenie: " + wifiStatusToText(WiFi.status()));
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
    Serial.println("[IR RX] Przechwycono: " + capturedProtocol + " " + capturedCode + " (" + String(capturedBits) + "b)" + extra);
    hasCapturedFrame = true;
    learnModeActive = false;
    blinkStatus(2);
    irrecv->resume();
  }
}
`;
}

export function exportStandaloneHtml(devices: RemoteDevice[], config: APConfig): string {
  const payload = JSON.stringify(devices).replace(/</g, '\\u003c');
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
  .rbtn{min-height:54px;border:0;border-radius:14px;background:#27272a;color:#f4f4f5;font-weight:600;font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:6px 8px;line-height:1.2;word-break:break-word;gap:2px}
  .rbtn.pwr{background:#ea580c;color:#fff}
  .rbtn.spc{background:rgba(9,9,11,0.55);border:1px dashed #52525b;color:#a1a1aa}
  .rbtn.sel{box-shadow:0 0 0 2px #fb923c,0 0 0 4px #18181b}
  .rbtn.swap-target{outline:1px dashed #71717a}
  .rbtn.learn-ready,.dual button.learn-ready{box-shadow:0 0 0 1px rgba(16,185,129,0.55)}
  .rbtn.learn-saved,.dual button.learn-saved{box-shadow:0 0 0 2px #34d399;background:#064e3b;color:#ecfdf5}
  .rbtn .code-pill,.dual button .code-pill{font-family:monospace;font-size:9px;color:#fb923c;background:rgba(9,9,11,0.85);padding:1px 5px;border-radius:6px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .w-quarter{grid-column:span 3}.w-third{grid-column:span 4}.w-half{grid-column:span 6}.w-two_thirds{grid-column:span 8}.w-full{grid-column:span 12}
  .h-compact{min-height:44px}.h-normal{min-height:56px}.h-tall{min-height:70px}.h-double{min-height:122px;grid-row:span 2;height:100%}
  .dual{display:flex;gap:4px;padding:4px;background:#27272a;border-radius:14px;align-items:stretch}
  .dual.v{flex-direction:column}.dual.h{flex-direction:row}
  .dual button{flex:1;min-height:38px;min-width:34px;background:#18181b;color:#fff;border:1px solid #3f3f46;border-radius:10px;padding:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
  .dual span{font-size:10px;color:#a1a1aa;display:flex;align-items:center;justify-content:center;padding:2px 4px;text-align:center}
  .learn-strip{margin-bottom:12px;background:#09090b;border:1px solid #27272a;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:8px;font-size:12px}
  .learn-chips{display:flex;flex-wrap:wrap;gap:4px;padding-top:6px;border-top:1px solid #27272a;align-items:center}
  .learn-chip{min-height:26px;padding:3px 7px;border-radius:8px;background:#27272a;color:#e4e4e7;border:1px solid #3f3f46;font-size:10px}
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
  .log{font-size:12px;color:#52525b;padding:0 4px}
  .muted{font-size:11px;color:#a1a1aa}
  .hidden{display:none}
</style>
</head>
<body>
<div class="wrap">
  <div class="card" style="display:flex;flex-direction:column;gap:8px">
    <div class="bar">
      <h1>Pilot IR (Offline)</h1>
      <span style="font-size:12px;color:#71717a;font-family:monospace">${safeSsid}</span>
    </div>
    <div class="row">
      <input id="ip" value="http://${safeIp}" placeholder="http://192.168.4.1" style="flex:1;font-family:monospace">
      <button id="toggleNewDev" type="button" class="btn-muted" style="white-space:nowrap">+ Urządzenie</button>
    </div>
    <div class="row">
      <select id="dev" style="flex:1"></select>
      <button id="delDevBtn" type="button" class="btn-danger" style="white-space:nowrap">Usuń</button>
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

  <div class="bar" style="padding:0 2px">
    <div id="log" class="log">Gotowy do nadawania.</div>
    <button id="resetBtn" type="button" class="btn-muted" style="min-height:32px;font-size:11px;padding:4px 8px">Resetuj układ</button>
  </div>
</div>
<script>
var SEED=${payload};
var KEY_DEV='ir_offline_devices_v1';
var KEY_ACT='ir_offline_active_v1';
var KEY_IP='ir_offline_ip_v1';
var PROTOS=['NEC','SAMSUNG','SONY','RC5','RC6','LG','PANASONIC','PIONEER','RAW'];

function clone(x){return JSON.parse(JSON.stringify(x));}
function loadDevices(){
  try{var r=localStorage.getItem(KEY_DEV);if(r){var p=JSON.parse(r);if(Array.isArray(p)&&p.length)return p;}}catch(e){}
  return clone(SEED);
}
var devices=loadDevices();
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

try{var savedIp=localStorage.getItem(KEY_IP);if(savedIp)ipInput.value=savedIp;}catch(e){}
ipInput.onchange=function(){try{localStorage.setItem(KEY_IP,ipInput.value);}catch(e){}};

function saveState(){
  try{
    localStorage.setItem(KEY_DEV,JSON.stringify(devices));
    localStorage.setItem(KEY_ACT,activeId);
  }catch(e){}
}
function getActiveDevice(){
  return devices.find(function(d){return d.id===activeId;})||devices[0];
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
function stopLearnPolling(){
  if(learnTimer){clearInterval(learnTimer);learnTimer=null;}
  learnListening=false;
}
async function startLearnLoop(preserveNotice){
  stopLearnPolling();
  var url=baseUrl();
  learnListening=true;
  if(!preserveNotice){
    learnNotice='Nasłuch ESP8266... skieruj oryginalny pilot w odbiornik.';
  }
  renderLearnHeaderAndStrip();
  try{
    var start=await fetch(url+'/api/learn/start',{method:'POST'});
    if(!start.ok){
      learnListening=false;
      learnNotice='Błąd /api/learn/start ('+start.status+'). Sprawdź IP ESP.';
      renderLearnHeaderAndStrip();
      return;
    }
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

    // Szerokość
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

    // Wysokość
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

    if(btn.role==='dual'){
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
      [
        {title:'Przycisk 1',isSec:false},
        {title:'Przycisk 2',isSec:true}
      ].forEach(function(part){
        var sig=part.isSec?btn.secondarySignal:btn.signal;
        var box=document.createElement('div');box.className='subbox';
        var hdr=document.createElement('div');hdr.className='bar';
        var t=document.createElement('span');t.style.cssText='font-size:12px;font-weight:600;color:#f4f4f5';t.textContent=part.title;
        var lrn=document.createElement('button');lrn.type='button';lrn.textContent='Przechwyć z ESP';
        lrn.style.cssText='min-height:30px;padding:4px 8px;font-size:11px;background:#27272a;color:#fb923c;border-color:#3f3f46';
        lrn.onclick=function(){learnFromEsp(function(cap){
          if(part.isSec)btn.secondarySignal=cap;else btn.signal=cap;
          saveState();render();
        });};
        hdr.appendChild(t);hdr.appendChild(lrn);box.appendChild(hdr);

        var r1=document.createElement('div');r1.className='g2';
        var sIn=document.createElement('input');sIn.value=part.isSec?(btn.secondaryLabel||'-'):(btn.primaryLabel||'+');
        sIn.placeholder='Symbol';
        sIn.oninput=function(){if(part.isSec)btn.secondaryLabel=sIn.value;else btn.primaryLabel=sIn.value;saveState();renderGridOnly();};
        var pSel=mkProtoSelect(sig.protocol,function(v){sig.protocol=v;saveState();});
        r1.appendChild(sIn);r1.appendChild(pSel);box.appendChild(r1);

        var r2=document.createElement('div');r2.className='g3';
        var cIn=document.createElement('input');cIn.value=sig.code;cIn.style.fontFamily='monospace';cIn.placeholder='0x...';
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

      var cS=document.createElement('input');cS.value=btn.signal.code;cS.style.fontFamily='monospace';cS.placeholder='Kod HEX (np. 0x20DF10EF)';
      cS.oninput=function(){btn.signal.code=cS.value;saveState();};
      boxS.appendChild(cS);

      var accBtn=document.createElement('button');accBtn.type='button';
      var isAcc=btn.accent!==undefined?btn.accent:(btn.role==='power');
      accBtn.textContent=isAcc?'Kolor wyróżniony: WŁ':'Wyróżnij przycisk kolorem';
      accBtn.style.cssText=isAcc?'background:#431407;color:#fb923c;border-color:#ea580c':'background:#27272a;color:#d4d4d8;border-color:#3f3f46';
      accBtn.onclick=function(){btn.accent=!isAcc;saveState();render();};
      boxS.appendChild(accBtn);
      editorEl.appendChild(boxS);
    }
  }

  // Pasek szybkiego dodawania i usuwania
  var actions=document.createElement('div');actions.className='row-wrap';
  function mkAdd(txt,cls,fn){
    var b=document.createElement('button');b.type='button';b.textContent=txt;b.className=cls;b.style.flex='1';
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
  if(btn&&d.buttons.length>1){
    var del=document.createElement('button');del.type='button';del.textContent='Usuń';del.className='btn-danger';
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
  if(!capturedSig){
    hoveredInfo={label:btn.role==='dual'?(btn.label+' '+(part==='secondary'?(btn.secondaryLabel||'-'):(btn.primaryLabel||'+'))):btn.label,signal:(part==='secondary'&&btn.secondarySignal)?btn.secondarySignal:btn.signal};
    learnNotice='Najpierw odbierz sygnał z ESP8266 (kliknij Nasłuchuj).';
    renderLearnHeaderAndStrip();
    return;
  }
  var sigCopy={protocol:capturedSig.protocol,code:capturedSig.code,bits:capturedSig.bits||32};
  if(capturedSig.raw)sigCopy.raw=capturedSig.raw.slice();
  if(btn.role==='dual'&&part==='secondary'){
    btn.secondarySignal=sigCopy;
  }else{
    btn.signal=sigCopy;
  }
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
      var sp=document.createElement('div');
      sp.className=wCls+' '+hCls;
      btnsEl.appendChild(sp);
      return;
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
        hb.onclick=function(){
          if(learnMode){assignCapturedToButton(b,part);return;}
          fire(b.label+' '+lbl,sig);
        };
        return hb;
      }

      var b1=mkHalf('primary',b.primaryLabel||'+',b.signal);
      var mid=document.createElement('span');mid.textContent=b.label;
      var b2=mkHalf('secondary',b.secondaryLabel||'-',b.secondarySignal);
      box.appendChild(b1);box.appendChild(mid);box.appendChild(b2);
      btnsEl.appendChild(box);
      return;
    }
    var el=document.createElement('button');el.type='button';
    var cls='rbtn '+wCls+' '+(isDual&&b.height==='double'?'h-double':hCls);
    if(b.role==='spacer')cls+=' spc';
    else if(b.accent||b.role==='power')cls+=' pwr';
    if(editMode&&b.id===selectedBtnId)cls+=' sel';
    if(editMode&&swapSourceId&&swapSourceId!==b.id)cls+=' swap-target';
    if(learnMode&&!editMode&&b.role!=='spacer'){
      if(lastAssignedKey===b.id)cls+=' learn-saved';
      else if(capturedSig)cls+=' learn-ready';
      el.title=b.label+': '+b.signal.protocol+' '+b.signal.code+' ('+(b.signal.bits||32)+'b)';
    }
    el.className=cls;
    var txtSpan=document.createElement('span');
    txtSpan.textContent=isDual?(b.label+' ('+(b.primaryLabel||'+')+'/'+(b.secondaryLabel||'-')+')'):b.label;
    el.appendChild(txtSpan);
    if(learnMode&&!editMode&&b.role!=='spacer'){
      var pill=document.createElement('span');pill.className='code-pill';pill.setAttribute('data-code-key',b.id);
      pill.textContent=b.signal.code;pill.style.display=(hoveredKey===b.id)?'inline-block':'none';
      el.appendChild(pill);
      el.onmouseenter=function(){setHoverInfo(b.id,b.label,b.signal);};
      el.onmouseleave=function(){setHoverInfo(null,'',null);};
      el.onfocus=function(){setHoverInfo(b.id,b.label,b.signal);};
    }
    el.onclick=function(){
      if(learnMode&&!editMode){assignCapturedToButton(b,'primary');return;}
      if(!editMode){fire(b.label,b.signal);return;}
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
  swapSourceId=null;
  hoveredInfo=null;hoveredKey=null;
  saveState();
  render();
};
learnBtn.onclick=function(){
  if(learnMode){
    learnMode=false;
    stopLearnPolling();
    hoveredInfo=null;hoveredKey=null;
    render();
    return;
  }
  editMode=false;
  swapSourceId=null;
  learnMode=true;
  learnNotice='';
  render();
  startLearnLoop();
};
editBtn.onclick=function(){
  learnMode=false;
  stopLearnPolling();
  hoveredInfo=null;hoveredKey=null;
  editMode=!editMode;
  swapSourceId=null;
  if(editMode&&!selectedBtnId){var d=getActiveDevice();if(d.buttons[0])selectedBtnId=d.buttons[0].id;}
  render();
};
document.getElementById('toggleNewDev').onclick=function(){
  var show=newDevForm.style.display==='none';
  newDevForm.style.display=show?'flex':'none';
};
document.getElementById('cancelNewDev').onclick=function(){
  newDevForm.style.display='none';
};
newDevForm.onsubmit=function(e){
  e.preventDefault();
  var name=document.getElementById('ndName').value.trim();
  if(!name)return;
  var tpl=document.getElementById('ndTpl').value;
  var brand=document.getElementById('ndBrand').value.trim()||'Własne IR';
  var id='dev-'+Date.now();
  var nd={id:id,name:name,brand:brand,room:'Dom',category:tpl==='ac'?'ac':'tv',buttons:createTemplateButtons(tpl,id)};
  devices.push(nd);
  activeId=nd.id;
  selectedBtnId=nd.buttons[0]?nd.buttons[0].id:'';
  document.getElementById('ndName').value='';
  document.getElementById('ndBrand').value='';
  newDevForm.style.display='none';
  saveState();
  render();
};
delDevBtn.onclick=function(){
  if(devices.length<=1)return;
  devices=devices.filter(function(d){return d.id!==activeId;});
  activeId=devices[0].id;
  selectedBtnId=devices[0].buttons[0]?devices[0].buttons[0].id:'';
  saveState();
  render();
};
document.getElementById('resetBtn').onclick=function(){
  devices=clone(SEED);
  activeId=devices[0].id;
  selectedBtnId=devices[0].buttons[0]?devices[0].buttons[0].id:'';
  swapSourceId=null;
  saveState();
  render();
  logEl.textContent='Przywrócono eksportowany układ.';
};

render();
</script>
</body>
</html>`;
}
