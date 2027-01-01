import { IRMacro, RemoteButton, RemoteDevice } from '../types/ir';
import { parseFlipperIrFile } from './irFormats';

export interface SingleRemoteExportPayload {
  format: 'ir-pilot-remote';
  version: 1;
  exportedAt: string;
  device: RemoteDevice;
  macros?: IRMacro[];
}

export interface ParsedRemoteImport {
  devices: RemoteDevice[];
  macros: IRMacro[];
  source: 'single' | 'backup';
}

function slugifyFileName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized || 'pilot';
}

function isValidButton(raw: unknown): raw is RemoteButton {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== 'string' || typeof rec.label !== 'string' || typeof rec.role !== 'string') {
    return false;
  }
  if (!rec.signal || typeof rec.signal !== 'object') return false;
  const sig = rec.signal as Record<string, unknown>;
  return typeof sig.protocol === 'string' && typeof sig.code === 'string';
}

function isValidDevice(raw: unknown): raw is RemoteDevice {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== 'string' || typeof rec.name !== 'string' || !Array.isArray(rec.buttons)) {
    return false;
  }
  return rec.buttons.every(isValidButton);
}

function isValidMacro(raw: unknown): raw is IRMacro {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Record<string, unknown>;
  return typeof rec.id === 'string' && typeof rec.name === 'string' && Array.isArray(rec.steps);
}

function cloneDevice(device: RemoteDevice): RemoteDevice {
  return {
    ...device,
    brand: device.brand || 'Własne IR',
    room: device.room || 'Dom',
    category: device.category || 'custom',
    acState: device.acState ? { ...device.acState } : undefined,
    buttons: device.buttons.map((b) => ({
      ...b,
      signal: {
        ...b.signal,
        raw: b.signal.raw ? [...b.signal.raw] : undefined,
      },
      secondarySignal: b.secondarySignal
        ? {
            ...b.secondarySignal,
            raw: b.secondarySignal.raw ? [...b.secondarySignal.raw] : undefined,
          }
        : undefined,
    })),
  };
}

export function exportSingleDevice(device: RemoteDevice, allMacros: IRMacro[]): string {
  const referencedMacroIds = new Set(
    device.buttons
      .filter((b) => b.role === 'macro' && typeof b.macroId === 'string')
      .map((b) => b.macroId as string)
  );
  const bundledMacros = allMacros.filter((m) => referencedMacroIds.has(m.id));

  const payload: SingleRemoteExportPayload = {
    format: 'ir-pilot-remote',
    version: 1,
    exportedAt: new Date().toISOString(),
    device: cloneDevice(device),
    ...(bundledMacros.length > 0 ? { macros: bundledMacros } : {}),
  };

  const fileName = `pilot_${slugifyFileName(device.name)}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return fileName;
}

export async function parseImportedDevicesFile(
  file: File
): Promise<{ ok: true; data: ParsedRemoteImport } | { ok: false; error: string }> {
  try {
    const text = await file.text();
    return parseImportedDevicesText(text, file.name);
  } catch {
    return { ok: false, error: 'Nie udało się odczytać pliku.' };
  }
}

export function parseImportedDevicesText(
  text: string,
  fileName: string
): { ok: true; data: ParsedRemoteImport } | { ok: false; error: string } {
  try {
    // Format 0: Flipper Zero .ir file
    if (
      fileName.toLowerCase().endsWith('.ir') ||
      /Filetype:\s*(?:Flipper\s+)?IR/i.test(text)
    ) {
      const flp = parseFlipperIrFile(text, fileName);
      if (!flp.ok) {
        return { ok: false, error: flp.error };
      }
      return {
        ok: true,
        data: {
          devices: [flp.device],
          macros: [],
          source: 'single',
        },
      };
    }

    const parsed = JSON.parse(text) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Nieprawidłowa zawartość pliku JSON.' };
    }

    const validMacros = Array.isArray(parsed.macros)
      ? parsed.macros.filter(isValidMacro)
      : [];

    // Format 1: Single remote export wrapper
    if (parsed.device && isValidDevice(parsed.device)) {
      return {
        ok: true,
        data: {
          devices: [cloneDevice(parsed.device)],
          macros: validMacros,
          source: 'single',
        },
      };
    }

    // Format 2: Full backup JSON with devices[]
    if (Array.isArray(parsed.devices)) {
      const validDevices = parsed.devices.filter(isValidDevice).map(cloneDevice);
      if (validDevices.length === 0) {
        return { ok: false, error: 'Plik bazy nie zawiera poprawnych pilotów IR.' };
      }
      return {
        ok: true,
        data: {
          devices: validDevices,
          macros: validMacros,
          source: validDevices.length === 1 ? 'single' : 'backup',
        },
      };
    }

    // Format 3: Raw single RemoteDevice object
    if (isValidDevice(parsed)) {
      return {
        ok: true,
        data: {
          devices: [cloneDevice(parsed)],
          macros: [],
          source: 'single',
        },
      };
    }

    return {
      ok: false,
      error: 'Nie rozpoznano formatu pilota IR. Wybierz plik JSON wyeksportowany z aplikacji.',
    };
  } catch {
    return { ok: false, error: 'Nie udało się odczytać pliku JSON.' };
  }
}

export function mergeImportedDevices(
  existingDevices: RemoteDevice[],
  existingMacros: IRMacro[],
  selectedDevices: RemoteDevice[],
  bundledMacros: IRMacro[]
): {
  nextDevices: RemoteDevice[];
  nextMacros: IRMacro[];
  addedDevices: RemoteDevice[];
  addedMacrosCount: number;
} {
  const usedDeviceIds = new Set(existingDevices.map((d) => d.id));
  const usedMacroIds = new Set(existingMacros.map((m) => m.id));
  const deviceIdMap = new Map<string, string>();
  const buttonIdMap = new Map<string, string>();
  const macroIdMap = new Map<string, string>();
  const stamp = Date.now();

  const addedDevices: RemoteDevice[] = selectedDevices.map((src, dIdx) => {
    let nextDevId = src.id;
    let suffix = 1;
    while (usedDeviceIds.has(nextDevId)) {
      nextDevId = `${src.id}-imp-${stamp}-${dIdx}-${suffix++}`;
    }
    usedDeviceIds.add(nextDevId);
    deviceIdMap.set(src.id, nextDevId);

    const isDuplicateId = nextDevId !== src.id;
    const devButtons = src.buttons.map((b, bIdx) => {
      const nextBtnId = isDuplicateId ? `b-${stamp}-${dIdx}-${bIdx}` : b.id;
      buttonIdMap.set(`${src.id}::${b.id}`, nextBtnId);
      return {
        ...b,
        id: nextBtnId,
        signal: { ...b.signal, raw: b.signal.raw ? [...b.signal.raw] : undefined },
        secondarySignal: b.secondarySignal
          ? {
              ...b.secondarySignal,
              raw: b.secondarySignal.raw ? [...b.secondarySignal.raw] : undefined,
            }
          : undefined,
      };
    });

    // Remap internal timerTargetButtonId references within the same device
    const remappedButtons = devButtons.map((b) => {
      if (b.timerTargetButtonId) {
        const mappedTarget = buttonIdMap.get(`${src.id}::${b.timerTargetButtonId}`);
        if (mappedTarget) {
          return { ...b, timerTargetButtonId: mappedTarget };
        }
      }
      return b;
    });

    return {
      ...src,
      id: nextDevId,
      name:
        isDuplicateId && existingDevices.some((d) => d.name === src.name)
          ? `${src.name} (import)`
          : src.name,
      buttons: remappedButtons,
    };
  });

  // Collect macro IDs referenced by selected devices
  const neededMacroIds = new Set<string>();
  addedDevices.forEach((dev) => {
    dev.buttons.forEach((btn) => {
      if (btn.role === 'macro' && btn.macroId) {
        neededMacroIds.add(btn.macroId);
      }
    });
  });

  const addedMacros: IRMacro[] = [];
  bundledMacros.forEach((m, mIdx) => {
    if (!neededMacroIds.has(m.id)) return;
    if (usedMacroIds.has(m.id)) {
      // Avoid overwriting an existing macro with the same ID if definitions differ
      const existing = existingMacros.find((em) => em.id === m.id);
      if (existing && JSON.stringify(existing.steps) === JSON.stringify(m.steps)) {
        macroIdMap.set(m.id, m.id);
        return;
      }
    }
    let nextMacroId = m.id;
    let suffix = 1;
    while (usedMacroIds.has(nextMacroId)) {
      nextMacroId = `${m.id}-imp-${stamp}-${mIdx}-${suffix++}`;
    }
    usedMacroIds.add(nextMacroId);
    macroIdMap.set(m.id, nextMacroId);
    addedMacros.push({
      ...m,
      id: nextMacroId,
      steps: m.steps.map((s, sIdx) => ({
        ...s,
        id: `st-${stamp}-${mIdx}-${sIdx}`,
        deviceId: deviceIdMap.get(s.deviceId) ?? s.deviceId,
        buttonId: buttonIdMap.get(`${s.deviceId}::${s.buttonId}`) ?? s.buttonId,
      })),
    });
  });

  // Remap macroId references on imported buttons
  const finalAddedDevices = addedDevices.map((dev) => ({
    ...dev,
    buttons: dev.buttons.map((b) =>
      b.role === 'macro' && b.macroId && macroIdMap.has(b.macroId)
        ? { ...b, macroId: macroIdMap.get(b.macroId) }
        : b
    ),
  }));

  return {
    nextDevices: [...existingDevices, ...finalAddedDevices],
    nextMacros: [...existingMacros, ...addedMacros],
    addedDevices: finalAddedDevices,
    addedMacrosCount: addedMacros.length,
  };
}
