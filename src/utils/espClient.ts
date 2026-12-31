import { APConfig, CapturedSignal, ConnectionSettings, EspDeviceInfo, IRSignal } from '../types/ir';

function normalizeBaseUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return 'http://192.168.4.1';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function pingEsp8266(
  settings: ConnectionSettings
): Promise<{ ok: boolean; info?: EspDeviceInfo; error?: string }> {
  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/info`, { method: 'GET' }, settings.timeoutMs);
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const info = (await res.json()) as EspDeviceInfo;
    return { ok: true, info };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? `Przekroczono czas oczekiwania (${settings.timeoutMs} ms)`
        : 'Brak odpowiedzi z modułu ESP8266 (sprawdź połączenie Wi-Fi z siecią AP lub adres IP)';
    return { ok: false, error: msg };
  }
}

export async function sendIrSignal(
  settings: ConnectionSettings,
  signal: IRSignal
): Promise<{ ok: boolean; note: string }> {
  if (settings.mode === 'preview') {
    return {
      ok: true,
      note: 'Wysłano w trybie podglądu (bez połączenia z płytką)',
    };
  }

  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/send`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          protocol: signal.protocol,
          code: signal.code,
          bits: signal.bits,
          repeat: signal.repeat ?? 1,
          khz: signal.frequencyKhz ?? 38,
          raw: signal.raw ?? [],
        }),
      },
      settings.timeoutMs
    );

    if (!res.ok) {
      return { ok: false, note: `Błąd ESP8266: HTTP ${res.status}` };
    }
    return { ok: true, note: `Nadano przez ${baseUrl}` };
  } catch (err) {
    const note =
      err instanceof Error && err.name === 'AbortError'
        ? 'Przekroczono limit czasu połączenia z ESP8266'
        : 'Nie można połączyć się z ESP8266 w sieci lokalnej';
    return { ok: false, note };
  }
}

export async function startIrLearning(
  settings: ConnectionSettings
): Promise<{ ok: boolean; error?: string }> {
  if (settings.mode === 'preview') {
    return { ok: true };
  }

  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/learn/start`,
      { method: 'POST' },
      settings.timeoutMs
    );
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return { ok: true };
  } catch {
    return { ok: false, error: 'Brak połączenia z ESP8266' };
  }
}

export async function pollIrLearning(
  settings: ConnectionSettings
): Promise<{ ok: boolean; data?: CapturedSignal; error?: string }> {
  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/learn`, { method: 'GET' }, settings.timeoutMs);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = (await res.json()) as CapturedSignal;
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Błąd odczytu z ESP8266' };
  }
}

export async function pushApConfigToEsp(
  settings: ConnectionSettings,
  config: APConfig
): Promise<{ ok: boolean; message: string }> {
  if (settings.mode === 'preview') {
    return {
      ok: true,
      message:
        'Zapisano profil AP lokalnie. W trybie sprzętowym ustawienia zostaną wysłane do ESP8266 i zapisane w pamięci LittleFS.',
    };
  }

  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/ap-config`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apSsid: config.apSsid,
          apPassword: config.apOpenNetwork ? '' : config.apPassword,
          apHidden: config.apHidden,
          apChannel: config.apChannel,
          apMaxClients: config.apMaxClients,
          apIp: config.apIp,
          apGateway: config.apGateway,
          apSubnet: config.apSubnet,
          captivePortal: config.captivePortal,
          wifiMode: config.wifiMode,
          staSsid: config.staSsid,
          staPassword: config.staPassword,
          irTxPin: config.irTxPin,
          irRxPin: config.irRxPin,
          statusLedPin: config.statusLedPin,
        }),
      },
      settings.timeoutMs
    );
    if (!res.ok) {
      return { ok: false, message: `ESP8266 odrzucił konfigurację (HTTP ${res.status})` };
    }
    return {
      ok: true,
      message: 'Konfiguracja AP zapisana w ESP8266. Moduł zrestartuje punkt dostępowy.',
    };
  } catch {
    return {
      ok: false,
      message: 'Nie udało się wysłać konfiguracji — sprawdź, czy telefon jest połączony z AP ESP8266.',
    };
  }
}
