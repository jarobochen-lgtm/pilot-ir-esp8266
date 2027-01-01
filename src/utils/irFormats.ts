import { ButtonRole, IRProtocol, IRSignal, RemoteButton, RemoteDevice } from '../types/ir';

/**
 * Parse a Pronto HEX string (e.g. "0000 006D 0022 0002 ...") into an IRSignal with RAW timings (µs).
 */
export function parseProntoHex(input: string): { ok: true; signal: IRSignal } | { ok: false; error: string } {
  const tokens = input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (tokens.length < 6) {
    return { ok: false, error: 'Kod Pronto HEX jest za krótki (min. 6 słów 4-znakowych).' };
  }
  const words: number[] = [];
  for (const t of tokens) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(t)) {
      return { ok: false, error: `Nieprawidłowa wartość HEX w Pronto: „${t}”.` };
    }
    words.push(parseInt(t, 16));
  }
  if (words[0] !== 0x0000) {
    return { ok: false, error: 'Obsługiwany jest standardowy format Pronto „0000 ...” (learned code).' };
  }
  const freqDivider = words[1];
  const oncePairs = words[2];
  const repeatPairs = words[3];
  if (freqDivider === 0) {
    return { ok: false, error: 'Nieprawidłowa częstotliwość nośna w kodzie Pronto.' };
  }
  const freqKhz = Math.round(1000000 / (freqDivider * 0.241246) / 1000);
  const unitUs = freqDivider * 0.241246;
  const body = words.slice(4);
  const expectedPairs = oncePairs > 0 ? oncePairs : repeatPairs;
  if (expectedPairs === 0 || body.length < expectedPairs * 2) {
    return { ok: false, error: 'Brak pełnych par impulsów w kodzie Pronto HEX.' };
  }
  const raw = body
    .slice(0, expectedPairs * 2)
    .map((w) => Math.max(10, Math.round(w * unitUs)));

  return {
    ok: true,
    signal: {
      protocol: 'RAW',
      code: `PRONTO-${raw.length}p`,
      bits: raw.length,
      frequencyKhz: Math.min(60, Math.max(30, freqKhz || 38)),
      raw,
    },
  };
}

function guessRoleFromLabel(name: string): ButtonRole {
  const n = name.toLowerCase();
  if (/power|standby|pwr|on\/off|zasil/.test(n)) return 'power';
  if (/mute|wycis/.test(n)) return 'mute';
  if (/vol.*(\+|up)|volume.*up/.test(n)) return 'vol_up';
  if (/vol.*(-|down|dn)|volume.*down/.test(n)) return 'vol_down';
  if (/(ch|prog).*(\+|up)/.test(n)) return 'ch_up';
  if (/(ch|prog).*(-|down|dn)/.test(n)) return 'ch_down';
  if (/^(up|góra|gora)$/.test(n)) return 'up';
  if (/^(down|dół|dol)$/.test(n)) return 'down';
  if (/^(left|lewo)$/.test(n)) return 'left';
  if (/^(right|prawo)$/.test(n)) return 'right';
  if (/^(ok|enter|select)$/.test(n)) return 'ok';
  if (/menu/.test(n)) return 'menu';
  if (/back|return|exit|wstecz/.test(n)) return 'back';
  if (/source|input|hdmi|aux|źródło/.test(n)) return 'source';
  if (/info|disp/.test(n)) return 'info';
  if (/play|pause/.test(n)) return 'play_pause';
  if (/stop/.test(n)) return 'stop';
  if (/prev|rew/.test(n)) return 'prev';
  if (/next|ff/.test(n)) return 'next';
  return 'custom';
}

function bitReverse8(n: number): number {
  let out = 0;
  for (let i = 0; i < 8; i++) {
    out = (out << 1) | ((n >> i) & 1);
  }
  return out & 0xff;
}

function parseHexBytes(field: string): number[] {
  return field
    .trim()
    .split(/\s+/)
    .filter((x) => /^[0-9a-fA-F]{1,2}$/.test(x))
    .map((x) => parseInt(x, 16));
}

function mapFlipperProtocol(
  protoRaw: string,
  addrBytes: number[],
  cmdBytes: number[]
): { protocol: IRProtocol; code: string; bits: number } {
  const p = protoRaw.trim().toUpperCase();
  const a0 = addrBytes[0] ?? 0;
  const a1 = addrBytes[1] ?? (~a0 & 0xff);
  const c0 = cmdBytes[0] ?? 0;
  const c1 = cmdBytes[1] ?? (~c0 & 0xff);

  const toHex = (val: number, len: number) =>
    `0x${(val >>> 0).toString(16).toUpperCase().padStart(len, '0')}`;

  if (p === 'NEC' || p === 'NECEXT' || p === 'NEC42' || p === 'NEC42EXT') {
    const val =
      ((bitReverse8(a0) << 24) |
        (bitReverse8(p === 'NEC' ? ~a0 & 0xff : a1) << 16) |
        (bitReverse8(c0) << 8) |
        bitReverse8(p === 'NEC' ? ~c0 & 0xff : c1)) >>>
      0;
    return { protocol: 'NEC', code: toHex(val, 8), bits: 32 };
  }
  if (p === 'SAMSUNG32' || p === 'SAMSUNG') {
    const val =
      ((bitReverse8(a0) << 24) |
        (bitReverse8(a0) << 16) |
        (bitReverse8(c0) << 8) |
        bitReverse8(~c0 & 0xff)) >>>
      0;
    return { protocol: 'SAMSUNG', code: toHex(val, 8), bits: 32 };
  }
  if (p === 'SIRC' || p === 'SIRC15' || p === 'SIRC20') {
    const bits = p === 'SIRC15' ? 15 : p === 'SIRC20' ? 20 : 12;
    const addr = a0 | (a1 << 8);
    const val = ((c0 & 0x7f) << (bits - 7)) | (addr & ((1 << (bits - 7)) - 1));
    return { protocol: 'SONY', code: toHex(val, Math.ceil(bits / 4)), bits };
  }
  if (p === 'RC5' || p === 'RC5X') {
    const val = ((a0 & 0x1f) << 6) | (c0 & 0x3f);
    return { protocol: 'RC5', code: toHex(val, 3), bits: 12 };
  }
  if (p === 'RC6') {
    const val = ((a0 & 0xff) << 8) | (c0 & 0xff);
    return { protocol: 'RC6', code: toHex(val, 4), bits: 20 };
  }
  if (p === 'KASEIKYO') {
    const combined =
      addrBytes
        .slice(0, 4)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('') +
      cmdBytes
        .slice(0, 2)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    return { protocol: 'PANASONIC', code: `0x${combined.toUpperCase()}`, bits: 48 };
  }

  const fallback =
    [...addrBytes, ...cmdBytes].map((b) => b.toString(16).padStart(2, '0')).join('') || '0';
  return { protocol: p || 'NEC', code: `0x${fallback.toUpperCase()}`, bits: 32 };
}

/**
 * Parse a Flipper Zero `.ir` text file into a RemoteDevice ready for import.
 */
export function parseFlipperIrFile(
  content: string,
  fileName: string
): { ok: true; device: RemoteDevice } | { ok: false; error: string } {
  const blocks = content.split(/\r?\n#\s*\r?\n/);
  const buttons: RemoteButton[] = [];
  const stamp = Date.now();

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split(/\r?\n/);
    const map: Record<string, string> = {};
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const sep = line.indexOf(':');
      if (sep <= 0) continue;
      const key = line.slice(0, sep).trim().toLowerCase();
      const val = line.slice(sep + 1).trim();
      map[key] = val;
    }
    const name = map['name'];
    const type = map['type'];
    if (!name || !type) continue;

    const role = guessRoleFromLabel(name);
    if (type === 'parsed' && map['protocol']) {
      const addrBytes = parseHexBytes(map['address'] ?? '');
      const cmdBytes = parseHexBytes(map['command'] ?? '');
      const mapped = mapFlipperProtocol(map['protocol'], addrBytes, cmdBytes);
      buttons.push({
        id: `flp-${stamp}-${buttons.length}`,
        label: name,
        role,
        width: role === 'power' ? 'full' : 'third',
        height: 'normal',
        accent: role === 'power',
        signal: mapped,
      });
    } else if (type === 'raw' && map['data']) {
      const raw = map['data']
        .split(/\s+/)
        .map((n) => Number(n))
        .filter((n) => Number.isFinite(n) && n > 0 && n < 65000);
      if (raw.length >= 2) {
        const freqHz = Number(map['frequency']) || 38000;
        buttons.push({
          id: `flp-${stamp}-${buttons.length}`,
          label: name,
          role,
          width: role === 'power' ? 'full' : 'third',
          height: 'normal',
          accent: role === 'power',
          signal: {
            protocol: 'RAW',
            code: `RAW-${raw.length}p`,
            bits: raw.length,
            frequencyKhz: Math.round(freqHz / 1000),
            raw,
          },
        });
      }
    }
  }

  if (buttons.length === 0) {
    return {
      ok: false,
      error: 'Plik .ir nie zawiera rozpoznanych komend Flipper Zero (type: parsed / raw).',
    };
  }

  const cleanName = fileName
    .replace(/\.ir$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    ok: true,
    device: {
      id: `flipper-${stamp}`,
      name: cleanName || 'Pilot Flipper .ir',
      brand: 'Flipper IRDB',
      room: 'Import',
      category: 'custom',
      buttons,
    },
  };
}
