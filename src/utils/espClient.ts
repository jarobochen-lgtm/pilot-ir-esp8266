import {
  APConfig,
  CapturedSignal,
  ConnectionSettings,
  EspDeviceInfo,
  EspTimerStatus,
  IRSignal,
  RemoteDevice,
  RoomConfig,
} from '../types/ir';

export function normalizeEndpointUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return 'http://192.168.4.1';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

const normalizeBaseUrl = normalizeEndpointUrl;

export function findRoomConfig(rooms: RoomConfig[], roomName?: string): RoomConfig | undefined {
  const target = (roomName ?? '').trim().toLowerCase();
  if (!target) return undefined;
  return rooms.find((r) => r.name.trim().toLowerCase() === target);
}

export function resolveRoomConnection(
  baseConnection: ConnectionSettings,
  rooms: RoomConfig[],
  roomName?: string
): ConnectionSettings {
  const room = findRoomConfig(rooms, roomName);
  const customUrl = room?.endpointUrl.trim();
  if (!customUrl) {
    return baseConnection;
  }
  return {
    ...baseConnection,
    endpointUrl: normalizeEndpointUrl(customUrl),
    strictEndpoint: true,
  };
}

function getCandidateUrls(
  primaryUrl: string,
  apIpFallback = '192.168.4.1',
  strictEndpoint = false
): string[] {
  const primary = normalizeBaseUrl(primaryUrl);
  if (strictEndpoint) {
    return [primary];
  }
  const candidates = [primary, 'http://ir-pilot.local', `http://${apIpFallback}`];
  return Array.from(new Set(candidates.map((u) => normalizeBaseUrl(u))));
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

async function fetchWithFallback(
  settings: ConnectionSettings,
  path: string,
  options: RequestInit,
  apIpFallback = '192.168.4.1'
): Promise<{ res: Response; baseUrl: string; switched: boolean }> {
  const urls = getCandidateUrls(settings.endpointUrl, apIpFallback, settings.strictEndpoint);
  let lastError: unknown = null;

  for (let i = 0; i < urls.length; i++) {
    const baseUrl = urls[i];
    const timeout = i === 0 ? settings.timeoutMs : Math.min(settings.timeoutMs, 1500);
    try {
      const res = await fetchWithTimeout(`${baseUrl}${path}`, options, timeout);
      return { res, baseUrl, switched: i > 0 };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Brak odpowiedzi z ESP8266');
}

export async function pingEsp8266(
  settings: ConnectionSettings,
  apIpFallback = '192.168.4.1'
): Promise<{ ok: boolean; info?: EspDeviceInfo; resolvedUrl?: string; error?: string }> {
  try {
    const { res, baseUrl, switched } = await fetchWithFallback(
      settings,
      '/api/info',
      { method: 'GET' },
      apIpFallback
    );
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const info = (await res.json()) as EspDeviceInfo;
    return { ok: true, info, resolvedUrl: switched ? baseUrl : undefined };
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
  signal: IRSignal,
  apIpFallback = '192.168.4.1'
): Promise<{
  ok: boolean;
  note: string;
  noteKey?: 'esp.previewNote' | 'esp.httpError' | 'esp.autoSwitched' | 'esp.sentVia' | 'esp.timeout' | 'esp.unreachable';
  noteVars?: Record<string, string | number>;
  resolvedUrl?: string;
}> {
  if (settings.mode === 'preview') {
    return {
      ok: true,
      note: 'Wysłano w trybie podglądu (bez połączenia z płytką)',
      noteKey: 'esp.previewNote',
    };
  }

  try {
    const { res, baseUrl, switched } = await fetchWithFallback(
      settings,
      '/api/send',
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
      apIpFallback
    );

    if (!res.ok) {
      return {
        ok: false,
        note: `Błąd ESP8266: HTTP ${res.status}`,
        noteKey: 'esp.httpError',
        noteVars: { status: res.status },
      };
    }
    return {
      ok: true,
      note: switched ? `Auto-przełączono na ${baseUrl}` : `Nadano przez ${baseUrl}`,
      noteKey: switched ? 'esp.autoSwitched' : 'esp.sentVia',
      noteVars: { url: baseUrl },
      resolvedUrl: switched ? baseUrl : undefined,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const note = isTimeout
      ? 'Przekroczono limit czasu połączenia z ESP8266'
      : 'Nie można połączyć się z ESP8266 w sieci lokalnej';
    return {
      ok: false,
      note,
      noteKey: isTimeout ? 'esp.timeout' : 'esp.unreachable',
    };
  }
}

export interface EspMacroStepPayload {
  signal: IRSignal;
  delayAfterMs: number;
}

export async function sendEspMacro(
  settings: ConnectionSettings,
  steps: EspMacroStepPayload[],
  apIpFallback = '192.168.4.1'
): Promise<{ ok: boolean; executed?: number; resolvedUrl?: string }> {
  if (settings.mode === 'preview' || steps.length === 0) {
    return { ok: false };
  }
  try {
    const totalDelay = steps.reduce((acc, s, i) => (i + 1 < steps.length ? acc + Math.min(5000, Math.max(150, s.delayAfterMs)) : acc), 0);
    const dynamicSettings: ConnectionSettings = {
      ...settings,
      timeoutMs: Math.max(settings.timeoutMs, totalDelay + 2500),
    };
    const { res, baseUrl, switched } = await fetchWithFallback(
      dynamicSettings,
      '/api/macro',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          steps: steps.slice(0, 16).map((s) => ({
            protocol: s.signal.protocol,
            code: s.signal.code,
            bits: s.signal.bits,
            repeat: s.signal.repeat ?? 1,
            khz: s.signal.frequencyKhz ?? 38,
            raw: s.signal.raw ?? [],
            delayAfterMs: Math.min(5000, Math.max(150, s.delayAfterMs)),
          })),
        }),
      },
      apIpFallback
    );
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { ok?: boolean; executed?: number };
    return { ok: !!data.ok, executed: data.executed, resolvedUrl: switched ? baseUrl : undefined };
  } catch {
    return { ok: false };
  }
}

export async function startIrLearning(
  settings: ConnectionSettings,
  apIpFallback = '192.168.4.1'
): Promise<{ ok: boolean; resolvedUrl?: string; error?: string }> {
  if (settings.mode === 'preview') {
    return { ok: true };
  }

  try {
    const { res, baseUrl, switched } = await fetchWithFallback(
      settings,
      '/api/learn/start',
      { method: 'POST' },
      apIpFallback
    );
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return { ok: true, resolvedUrl: switched ? baseUrl : undefined };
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

export async function getEspTimer(
  settings: ConnectionSettings,
  apIpFallback = '192.168.4.1'
): Promise<{ ok: boolean; status?: EspTimerStatus; resolvedUrl?: string }> {
  if (settings.mode === 'preview') {
    return { ok: true, status: { active: false, remainingSec: 0 } };
  }
  try {
    const { res, baseUrl, switched } = await fetchWithFallback(
      settings,
      '/api/timer',
      { method: 'GET' },
      apIpFallback
    );
    if (!res.ok) return { ok: false };
    const status = (await res.json()) as EspTimerStatus;
    return { ok: true, status, resolvedUrl: switched ? baseUrl : undefined };
  } catch {
    return { ok: false };
  }
}

export async function setEspTimer(
  settings: ConnectionSettings,
  delaySec: number,
  label: string,
  signal: IRSignal,
  apIpFallback = '192.168.4.1'
): Promise<{ ok: boolean; status?: EspTimerStatus; error?: string; resolvedUrl?: string }> {
  if (settings.mode === 'preview') {
    return {
      ok: true,
      status: {
        active: true,
        remainingSec: delaySec,
        label,
        protocol: signal.protocol,
        code: signal.code,
      },
    };
  }
  try {
    const { res, baseUrl, switched } = await fetchWithFallback(
      settings,
      '/api/timer',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delaySec,
          label,
          protocol: signal.protocol,
          code: signal.code,
          bits: signal.bits,
          repeat: signal.repeat ?? 1,
          khz: signal.frequencyKhz ?? 38,
          raw: signal.raw ?? [],
        }),
      },
      apIpFallback
    );
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const status = (await res.json()) as EspTimerStatus;
    return { ok: true, status, resolvedUrl: switched ? baseUrl : undefined };
  } catch {
    return { ok: false, error: 'Brak połączenia z ESP8266' };
  }
}

export async function cancelEspTimer(
  settings: ConnectionSettings,
  apIpFallback = '192.168.4.1'
): Promise<{ ok: boolean; resolvedUrl?: string }> {
  if (settings.mode === 'preview') return { ok: true };
  try {
    const { res, baseUrl, switched } = await fetchWithFallback(
      settings,
      '/api/timer',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancel: true }),
      },
      apIpFallback
    );
    return { ok: res.ok, resolvedUrl: switched ? baseUrl : undefined };
  } catch {
    return { ok: false };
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
          mdnsHostname: (config.mdnsHostname ?? '').trim(),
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

export type EspWebRemoteTarget = 'html' | 'json' | 'all';

export function buildCompactRemotesPayload(devices: RemoteDevice[]): string {
  const slim = devices.map((d) => ({
    id: d.id,
    name: d.name,
    brand: d.brand,
    room: d.room,
    buttons: d.buttons
      .filter((b) => b.role !== 'spacer' && b.role !== 'macro' && b.role !== 'timer' && b.role !== 'timer_cancel')
      .map((b) =>
        b.role === 'dual'
          ? {
              l: b.label,
              r: 'd',
              c: b.color && b.color !== 'default' ? b.color : undefined,
              pl: b.primaryLabel || '+',
              sl: b.secondaryLabel || '-',
              s1: { p: b.signal.protocol, c: b.signal.code, b: b.signal.bits, k: b.signal.frequencyKhz, w: b.signal.raw },
              s2: b.secondarySignal
                ? {
                    p: b.secondarySignal.protocol,
                    c: b.secondarySignal.code,
                    b: b.secondarySignal.bits,
                    k: b.secondarySignal.frequencyKhz,
                    w: b.secondarySignal.raw,
                  }
                : undefined,
            }
          : {
              l: b.label,
              c: b.color && b.color !== 'default' ? b.color : undefined,
              s1: { p: b.signal.protocol, c: b.signal.code, b: b.signal.bits, k: b.signal.frequencyKhz, w: b.signal.raw },
            }
      ),
  }));
  return JSON.stringify(slim);
}

async function uploadMultipartToEsp(
  baseUrl: string,
  path: string,
  fieldName: string,
  fileName: string,
  content: string,
  mimeType: string,
  timeoutMs: number
): Promise<{ ok: boolean; status?: number; bytes: number }> {
  const blob = new Blob([content], { type: mimeType });
  const form = new FormData();
  form.append(fieldName, blob, fileName);

  const res = await fetchWithTimeout(
    `${baseUrl}${path}`,
    { method: 'POST', body: form },
    Math.max(timeoutMs, 15000)
  );
  return { ok: res.ok, status: res.status, bytes: blob.size };
}

export async function uploadPilotHtmlToEsp(
  settings: ConnectionSettings,
  htmlContent: string
): Promise<{ ok: boolean; bytes: number; status?: number; preview?: boolean }> {
  const bytes = new Blob([htmlContent], { type: 'text/html;charset=utf-8' }).size;
  if (settings.mode === 'preview') {
    return { ok: true, bytes, preview: true };
  }
  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    return await uploadMultipartToEsp(
      baseUrl,
      '/api/pilot',
      'file',
      'pilot.html',
      htmlContent,
      'text/html;charset=utf-8',
      settings.timeoutMs
    );
  } catch {
    return { ok: false, bytes };
  }
}

export async function uploadRemotesJsonToEsp(
  settings: ConnectionSettings,
  devices: RemoteDevice[]
): Promise<{ ok: boolean; bytes: number; status?: number; preview?: boolean }> {
  const jsonContent = buildCompactRemotesPayload(devices);
  const bytes = new Blob([jsonContent], { type: 'application/json;charset=utf-8' }).size;
  if (settings.mode === 'preview') {
    return { ok: true, bytes, preview: true };
  }
  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    return await uploadMultipartToEsp(
      baseUrl,
      '/api/remotes',
      'file',
      'remotes.json',
      jsonContent,
      'application/json;charset=utf-8',
      settings.timeoutMs
    );
  } catch {
    return { ok: false, bytes };
  }
}

export async function clearEspWebRemote(
  settings: ConnectionSettings,
  target: EspWebRemoteTarget = 'all'
): Promise<{ ok: boolean; status?: number; preview?: boolean }> {
  if (settings.mode === 'preview') {
    return { ok: true, preview: true };
  }
  const baseUrl = normalizeBaseUrl(settings.endpointUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/pilot/clear`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      },
      settings.timeoutMs
    );
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false };
  }
}

