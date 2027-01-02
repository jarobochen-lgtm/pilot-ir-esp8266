export function isValidIpv4(ip: string): boolean {
  const trimmed = ip.trim();
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(trimmed);
  if (!match) return false;
  for (let i = 1; i <= 4; i++) {
    const n = Number(match[i]);
    if (Number.isNaN(n) || n < 0 || n > 255) return false;
  }
  return true;
}

export function filterIpv4Input(raw: string): string {
  // Allow only digits and dots; collapse repeated dots; max 4 octets of up to 3 digits.
  let cleaned = raw.replace(/[^0-9.]/g, '').replace(/\.{2,}/g, '.').replace(/^\./, '');
  const parts = cleaned.split('.').slice(0, 4).map((part) => part.slice(0, 3));
  cleaned = parts.join('.');
  return cleaned.slice(0, 15);
}

export function sanitizeIpv4OrFallback(raw: string | undefined, fallback = '192.168.4.1'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  return isValidIpv4(trimmed) ? trimmed : fallback;
}

export function filterEndpointInput(raw: string): string {
  // Strip spaces, diacritics, and any characters not valid in http://ip-or-mdns:port URLs.
  return raw.replace(/\s+/g, '').replace(/[^a-zA-Z0-9.:/_-]/g, '');
}

export function isValidEndpointInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  const candidate =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `http://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const host = parsed.hostname;
  if (!host) return false;

  // If the hostname looks purely numeric/dotted, enforce strict IPv4 octets 0-255.
  if (/^[0-9.]+$/.test(host)) {
    return isValidIpv4(host);
  }

  // Otherwise validate as a standard hostname / mDNS name (e.g. ir-pilot.local or localhost).
  return /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/.test(
    host
  );
}
