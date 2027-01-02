import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_AP_CONFIG,
  DEFAULT_CONNECTION_SETTINGS,
  INITIAL_DEVICES,
  PIONEER_CU_XR056_DEVICE,
} from './data/presets';
import {
  APConfig,
  AppExperienceMode,
  ConnectionSettings,
  EspDeviceInfo,
  FavoriteRef,
  IRMacro,
  IRProtocol,
  IrDatabaseSource,
  RemoteButton,
  RemoteDevice,
  RoomConfig,
  TransmissionEntry,
} from './types/ir';
import { DEFAULT_IR_DATABASES } from './utils/irDatabaseClient';
import {
  pingEsp8266,
  resolveRoomConnection,
  sendEspMacro,
  sendIrSignal,
} from './utils/espClient';
import { useWakeLock } from './hooks/useWakeLock';
import { exportStandaloneHtml } from './utils/espFirmware';
import {
  exportSingleDevice,
  mergeImportedDevices,
  parseImportedDevicesFile,
} from './utils/deviceTransfer';
import { hapticMacro, hapticSend } from './utils/haptics';
import { AppTab, TopBar } from './components/TopBar';
import { RemoteView } from './components/RemoteView';
import { LearnView } from './components/LearnView';
import { ApConfigView } from './components/ApConfigView';
import { FirmwareView } from './components/FirmwareView';
import { ConnectionModal } from './components/ConnectionModal';
import { DatabaseImportModal } from './components/DatabaseImportModal';
import { ImportRemoteModal } from './components/ImportRemoteModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SimulatorView } from './components/SimulatorView';
import { sanitizeIpv4OrFallback } from './utils/networkValidation';
import { useI18n } from './i18n';

const STORAGE_KEYS = {
  devices: 'ir_studio_devices_v1',
  apConfig: 'ir_studio_ap_config_v1',
  connection: 'ir_studio_connection_v1',
  activeDeviceId: 'ir_studio_active_device_v1',
  appMode: 'ir_studio_app_mode_v1',
  macros: 'ir_studio_macros_v1',
  haptics: 'ir_studio_haptics_v1',
  darkMode: 'ir_studio_dark_v1',
  favorites: 'ir_studio_favorites_v1',
  editLocked: 'ir_studio_lock_v1',
  wakeLock: 'ir_studio_wakelock_v1',
  irDatabases: 'ir_studio_databases_v1',
  rooms: 'ir_studio_rooms_v1',
};

function detectInitialAppMode(): AppExperienceMode {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') === 'remote') return 'pilot';
    if (params.get('app') === 'studio') return 'studio';
    if (window.matchMedia('(display-mode: standalone)').matches) {
      return 'pilot';
    }
    const saved = window.localStorage.getItem(STORAGE_KEYS.appMode);
    if (saved === 'pilot' || saved === 'studio') return saved;
    const win = window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    };
    if (win.Capacitor?.isNativePlatform?.()) {
      return 'pilot';
    }
  } catch {
    // ignore
  }
  return 'studio';
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PIONEER_SEED_KEY = 'ir_studio_pioneer_seeded_v1';
const PIONEER_CODES_V2_KEY = 'ir_studio_pioneer_codes_v2';

function loadInitialDevices(): { devices: RemoteDevice[]; activeId: string } {
  let storedDevices = loadFromStorage<RemoteDevice[]>(STORAGE_KEYS.devices, INITIAL_DEVICES);
  const storedActiveId = loadFromStorage<string>(STORAGE_KEYS.activeDeviceId, INITIAL_DEVICES[0].id);
  try {
    if (!window.localStorage.getItem(PIONEER_SEED_KEY)) {
      window.localStorage.setItem(PIONEER_SEED_KEY, '1');
      window.localStorage.setItem(PIONEER_CODES_V2_KEY, '1');
      const hasPioneer = storedDevices.some((d) => d.id === PIONEER_CU_XR056_DEVICE.id);
      const merged = hasPioneer ? storedDevices : [PIONEER_CU_XR056_DEVICE, ...storedDevices];
      return { devices: merged, activeId: PIONEER_CU_XR056_DEVICE.id };
    }
    if (!window.localStorage.getItem(PIONEER_CODES_V2_KEY)) {
      window.localStorage.setItem(PIONEER_CODES_V2_KEY, '1');
      storedDevices = storedDevices.map((d) =>
        d.id === PIONEER_CU_XR056_DEVICE.id ? PIONEER_CU_XR056_DEVICE : d
      );
      return { devices: storedDevices, activeId: storedActiveId };
    }
  } catch {
    // ignore storage errors
  }
  return { devices: storedDevices, activeId: storedActiveId };
}

export default function App() {
  const { lang, t, tPlural } = useI18n();
  const [initialState] = useState(() => loadInitialDevices());
  const [appMode, setAppMode] = useState<AppExperienceMode>(() => detectInitialAppMode());
  const [activeTab, setActiveTab] = useState<AppTab>('remote');
  const [devices, setDevices] = useState<RemoteDevice[]>(initialState.devices);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(initialState.activeId);
  const [apConfig, setApConfig] = useState<APConfig>(() => {
    const raw = loadFromStorage(STORAGE_KEYS.apConfig, DEFAULT_AP_CONFIG);
    const apIp = sanitizeIpv4OrFallback(raw.apIp, DEFAULT_AP_CONFIG.apIp);
    const apGateway = sanitizeIpv4OrFallback(raw.apGateway, apIp);
    const apSubnet = sanitizeIpv4OrFallback(raw.apSubnet, DEFAULT_AP_CONFIG.apSubnet);
    return { ...raw, apIp, apGateway, apSubnet };
  });
  const [connection, setConnection] = useState<ConnectionSettings>(() =>
    loadFromStorage(STORAGE_KEYS.connection, DEFAULT_CONNECTION_SETTINGS)
  );
  const [macros, setMacros] = useState<IRMacro[]>(() =>
    loadFromStorage<IRMacro[]>(STORAGE_KEYS.macros, [])
  );
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.haptics, true)
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.darkMode, false)
  );
  const [favorites, setFavorites] = useState<FavoriteRef[]>(() =>
    loadFromStorage<FavoriteRef[]>(STORAGE_KEYS.favorites, [])
  );
  const [editLocked, setEditLocked] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.editLocked, false)
  );
  const [wakeLockEnabled, setWakeLockEnabled] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.wakeLock, false)
  );
  const wakeLockActive = useWakeLock(wakeLockEnabled);
  const [irDatabases, setIrDatabases] = useState<IrDatabaseSource[]>(() =>
    loadFromStorage<IrDatabaseSource[]>(STORAGE_KEYS.irDatabases, DEFAULT_IR_DATABASES)
  );
  const [roomConfigs, setRoomConfigs] = useState<RoomConfig[]>(() => {
    const stored = loadFromStorage<RoomConfig[] | null>(STORAGE_KEYS.rooms, null);
    if (Array.isArray(stored)) return stored;
    const names = Array.from(
      new Set(initialState.devices.map((d) => d.room.trim()).filter(Boolean))
    );
    return names.map((name, idx) => ({
      id: `room-init-${idx}`,
      name,
      endpointUrl: '',
    }));
  });
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const [dbModalSourceId, setDbModalSourceId] = useState<string | null>(null);
  const [runningMacroId, setRunningMacroId] = useState<string | null>(null);
  const macroAbortRef = useRef(false);

  const [espInfo, setEspInfo] = useState<EspDeviceInfo | null>(null);
  const [isConnOpen, setIsConnOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    devices: RemoteDevice[];
    macros: IRMacro[];
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [logs, setLogs] = useState<TransmissionEntry[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.appMode, appMode);
    } catch {
      // ignore
    }
  }, [appMode]);

  const handleSwitchAppMode = (nextMode: AppExperienceMode) => {
    setAppMode(nextMode);
    if (nextMode === 'pilot' && (activeTab === 'firmware' || activeTab === 'simulator')) {
      setActiveTab('remote');
    }
  };

  const handleExportOfflineHtml = () => {
    const html = exportStandaloneHtml(devices, apConfig, macros);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pilot_ir_offline.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = () => {
    const backup = {
      version: 3,
      exportedAt: new Date().toISOString(),
      devices,
      activeDeviceId,
      apConfig,
      connection,
      macros,
      hapticsEnabled,
      darkMode,
      favorites,
      editLocked,
      wakeLockEnabled,
      irDatabases,
      rooms: roomConfigs,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ir_pilot_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File): Promise<{ ok: boolean; message: string }> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        devices?: unknown;
        activeDeviceId?: unknown;
        apConfig?: unknown;
        connection?: unknown;
        macros?: unknown;
        hapticsEnabled?: unknown;
      };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.devices) || parsed.devices.length === 0) {
        return { ok: false, message: t('msg.backupInvalid') };
      }
      const validDevices = parsed.devices.filter((d): d is RemoteDevice => {
        if (!d || typeof d !== 'object') return false;
        const rec = d as Record<string, unknown>;
        return typeof rec.id === 'string' && typeof rec.name === 'string' && Array.isArray(rec.buttons);
      });
      if (validDevices.length === 0) {
        return { ok: false, message: t('msg.backupNoDevices') };
      }
      setDevices(validDevices);
      const nextActive =
        typeof parsed.activeDeviceId === 'string' &&
        validDevices.some((d) => d.id === parsed.activeDeviceId)
          ? parsed.activeDeviceId
          : validDevices[0].id;
      setActiveDeviceId(nextActive);
      if (parsed.apConfig && typeof parsed.apConfig === 'object') {
        const incoming = parsed.apConfig as Partial<APConfig>;
        setApConfig((prev) => {
          const merged = { ...prev, ...incoming };
          const apIp = sanitizeIpv4OrFallback(merged.apIp, DEFAULT_AP_CONFIG.apIp);
          const apGateway = sanitizeIpv4OrFallback(merged.apGateway, apIp);
          const apSubnet = sanitizeIpv4OrFallback(merged.apSubnet, DEFAULT_AP_CONFIG.apSubnet);
          return { ...merged, apIp, apGateway, apSubnet };
        });
      }
      if (parsed.connection && typeof parsed.connection === 'object') {
        setConnection((prev) => ({ ...prev, ...(parsed.connection as Partial<ConnectionSettings>) }));
      }
      if (Array.isArray(parsed.macros)) {
        setMacros(parsed.macros as IRMacro[]);
      }
      if (typeof parsed.hapticsEnabled === 'boolean') {
        setHapticsEnabled(parsed.hapticsEnabled);
      }
      const extra = parsed as Record<string, unknown>;
      if (typeof extra.darkMode === 'boolean') setDarkMode(extra.darkMode);
      if (Array.isArray(extra.favorites)) setFavorites(extra.favorites as FavoriteRef[]);
      if (typeof extra.editLocked === 'boolean') setEditLocked(extra.editLocked);
      if (typeof extra.wakeLockEnabled === 'boolean') setWakeLockEnabled(extra.wakeLockEnabled);
      if (Array.isArray(extra.irDatabases)) setIrDatabases(extra.irDatabases as IrDatabaseSource[]);
      if (Array.isArray(extra.rooms)) setRoomConfigs(extra.rooms as RoomConfig[]);
      return {
        ok: true,
        message: t('msg.backupImported', {
          remotes: tPlural('plural.remote', validDevices.length),
        }),
      };
    } catch {
      return { ok: false, message: t('msg.backupReadError') };
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const applyImportedDevices = (selectedDevices: RemoteDevice[], bundledMacros: IRMacro[]) => {
    const merged = mergeImportedDevices(devices, macros, selectedDevices, bundledMacros);
    setDevices(merged.nextDevices);
    if (merged.addedMacrosCount > 0) {
      setMacros(merged.nextMacros);
    }
    if (merged.addedDevices[0]) {
      setActiveDeviceId(merged.addedDevices[0].id);
    }
    const count = merged.addedDevices.length;
    const macroNote =
      merged.addedMacrosCount > 0
        ? t('msg.importedMacrosSuffix', {
            macros: tPlural('plural.macro', merged.addedMacrosCount),
          })
        : '';
    return count === 1
      ? t('msg.importedOne', { name: merged.addedDevices[0].name, macros: macroNote })
      : t('msg.importedMany', {
          remotes: tPlural('plural.remote', count),
          macros: macroNote,
        });
  };

  const handleExportDevice = (deviceId: string): { ok: boolean; message: string } => {
    const target = devices.find((d) => d.id === deviceId);
    if (!target) {
      return { ok: false, message: t('msg.exportNotFound') };
    }
    const fileName = exportSingleDevice(target, macros);
    return { ok: true, message: t('msg.exported', { name: target.name, file: fileName }) };
  };

  const handleImportRemoteFile = async (file: File): Promise<{ ok: boolean; message: string }> => {
    const parsed = await parseImportedDevicesFile(file);
    if (!parsed.ok) {
      return { ok: false, message: parsed.error };
    }
    if (parsed.data.devices.length === 1) {
      const msg = applyImportedDevices(parsed.data.devices, parsed.data.macros);
      return { ok: true, message: msg };
    }
    setPendingImport({
      fileName: file.name,
      devices: parsed.data.devices,
      macros: parsed.data.macros,
    });
    return { ok: true, message: t('msg.pickRemotesFromFile') };
  };

  const handleOpenDatabaseBrowser = (sourceId?: string) => {
    setDbModalSourceId(sourceId ?? null);
    setIsDbModalOpen(true);
  };

  const handleAppendButtons = (
    targetDeviceId: string,
    buttonsToAdd: RemoteButton[],
    sourceName: string
  ) => {
    const stamp = Date.now();
    const cloned = buttonsToAdd.map((b, idx) => ({
      ...b,
      id: `impbtn-${stamp}-${idx}`,
      signal: { ...b.signal, raw: b.signal.raw ? [...b.signal.raw] : undefined },
      secondarySignal: b.secondarySignal
        ? {
            ...b.secondarySignal,
            raw: b.secondarySignal.raw ? [...b.secondarySignal.raw] : undefined,
          }
        : undefined,
    }));
    setDevices((prev) =>
      prev.map((dev) =>
        dev.id === targetDeviceId ? { ...dev, buttons: [...dev.buttons, ...cloned] } : dev
      )
    );
    const targetName = devices.find((d) => d.id === targetDeviceId)?.name ?? '';
    showToast(
      t('msg.appendedCodes', {
        codes: tPlural('plural.code', cloned.length),
        source: sourceName,
        target: targetName,
      })
    );
  };

  const handleResolvedEndpoint = useCallback((url: string) => {
    setConnection((prev) =>
      prev.endpointUrl === url ? prev : { ...prev, endpointUrl: url }
    );
  }, []);

  useEffect(() => {
    if (connection.mode !== 'hardware') {
      setEspInfo(null);
      return;
    }
    let cancelled = false;
    pingEsp8266(connection, apConfig.apIp).then((res) => {
      if (cancelled) return;
      if (res.resolvedUrl) {
        handleResolvedEndpoint(res.resolvedUrl);
      }
      if (res.ok && res.info) {
        setEspInfo(res.info);
      } else {
        setEspInfo(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [connection.mode, connection.endpointUrl, connection.timeoutMs, apConfig.apIp, handleResolvedEndpoint]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.devices, JSON.stringify(devices));
  }, [devices]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.activeDeviceId, JSON.stringify(activeDeviceId));
  }, [activeDeviceId]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.apConfig, JSON.stringify(apConfig));
  }, [apConfig]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.connection, JSON.stringify(connection));
  }, [connection]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.macros, JSON.stringify(macros));
  }, [macros]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.haptics, JSON.stringify(hapticsEnabled));
  }, [hapticsEnabled]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.darkMode, JSON.stringify(darkMode));
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.editLocked, JSON.stringify(editLocked));
  }, [editLocked]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.wakeLock, JSON.stringify(wakeLockEnabled));
  }, [wakeLockEnabled]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.irDatabases, JSON.stringify(irDatabases));
  }, [irDatabases]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.rooms, JSON.stringify(roomConfigs));
  }, [roomConfigs]);

  const handleSaveRoom = (room: RoomConfig, previousName?: string) => {
    setRoomConfigs((prev) => {
      const exists = prev.some((r) => r.id === room.id);
      if (exists) {
        return prev.map((r) => (r.id === room.id ? room : r));
      }
      const sameNameIdx = prev.findIndex(
        (r) => r.name.trim().toLowerCase() === (previousName ?? room.name).trim().toLowerCase()
      );
      if (sameNameIdx >= 0) {
        return prev.map((r, i) => (i === sameNameIdx ? room : r));
      }
      return [...prev, room];
    });
    if (previousName && previousName.trim() !== room.name.trim()) {
      const oldLower = previousName.trim().toLowerCase();
      setDevices((prev) =>
        prev.map((d) =>
          d.room.trim().toLowerCase() === oldLower ? { ...d, room: room.name.trim() } : d
        )
      );
      showToast(t('msg.roomRenamed', { old: previousName, name: room.name }));
    } else {
      showToast(
        room.endpointUrl.trim()
          ? t('msg.roomSavedWithUrl', { name: room.name, url: room.endpointUrl })
          : t('msg.roomSaved', { name: room.name })
      );
    }
  };

  const handleDeleteRoom = (roomId: string) => {
    const target = roomConfigs.find((r) => r.id === roomId);
    setRoomConfigs((prev) => prev.filter((r) => r.id !== roomId));
    if (target) {
      showToast(t('msg.roomDeleted', { name: target.name }));
    }
  };

  const handleAddDevice = (device: RemoteDevice) => {
    setDevices((prev) => [...prev, device]);
  };

  const handleDeleteDevice = (id: string) => {
    setDevices((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (activeDeviceId === id && next[0]) {
        setActiveDeviceId(next[0].id);
      }
      return next;
    });
  };

  const handleDuplicateDevice = (id: string) => {
    const src = devices.find((d) => d.id === id);
    if (!src) return;
    const stamp = Date.now();
    const copy: RemoteDevice = {
      ...src,
      id: `dev-copy-${stamp}`,
      name: `${src.name} (${t('msg.copySuffix')})`,
      acState: src.acState ? { ...src.acState } : undefined,
      buttons: src.buttons.map((b, idx) => ({
        ...b,
        id: `b-${stamp}-${idx}`,
        signal: { ...b.signal, raw: b.signal.raw ? [...b.signal.raw] : undefined },
        secondarySignal: b.secondarySignal
          ? {
              ...b.secondarySignal,
              raw: b.secondarySignal.raw ? [...b.secondarySignal.raw] : undefined,
            }
          : undefined,
      })),
    };
    setDevices((prev) => [...prev, copy]);
    setActiveDeviceId(copy.id);
  };

  const isPresetDevice = (id: string) => INITIAL_DEVICES.some((d) => d.id === id);

  const handleResetDevice = (id: string) => {
    const preset = INITIAL_DEVICES.find((d) => d.id === id);
    if (!preset) return;
    const clonedPreset: RemoteDevice = JSON.parse(JSON.stringify(preset));
    setDevices((prev) => prev.map((d) => (d.id === id ? clonedPreset : d)));
  };

  const handleUpdateDevice = (
    deviceId: string,
    patch: Partial<Pick<RemoteDevice, 'name' | 'brand' | 'room' | 'category'>>
  ) => {
    setDevices((prev) =>
      prev.map((d) => {
        if (d.id !== deviceId) return d;
        const nextCat = patch.category ?? d.category;
        return {
          ...d,
          ...patch,
          acState:
            nextCat === 'ac'
              ? d.acState ?? { power: true, temp: 22, mode: 'Chłodzenie', fan: 'Auto', swing: false }
              : undefined,
        };
      })
    );
  };

  const handleSaveMacro = (macro: IRMacro) => {
    setMacros((prev) =>
      prev.some((m) => m.id === macro.id)
        ? prev.map((m) => (m.id === macro.id ? macro : m))
        : [...prev, macro]
    );
  };

  const handleDeleteMacro = (id: string) => {
    setMacros((prev) => prev.filter((m) => m.id !== id));
  };

  const handleStopMacro = () => {
    macroAbortRef.current = true;
    setRunningMacroId(null);
  };

  const handleReorderDevices = (fromIndex: number, toIndex: number) => {
    setDevices((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleToggleFavorite = (
    deviceId: string,
    buttonId: string,
    part?: 'primary' | 'secondary'
  ) => {
    setFavorites((prev) => {
      const idx = prev.findIndex(
        (f) => f.deviceId === deviceId && f.buttonId === buttonId && (f.part ?? 'primary') === (part ?? 'primary')
      );
      if (idx >= 0) {
        return prev.filter((_, i) => i !== idx);
      }
      return [...prev, { id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, deviceId, buttonId, part }];
    });
  };

  const handleRunMacro = async (macro: IRMacro) => {
    if (runningMacroId || macro.steps.length === 0) return;
    macroAbortRef.current = false;
    setRunningMacroId(macro.id);
    hapticMacro(hapticsEnabled);
    try {
      const resolvedSteps = macro.steps
        .map((step) => {
          const dev = devices.find((d) => d.id === step.deviceId);
          const btn = dev?.buttons.find((b) => b.id === step.buttonId);
          if (!dev || !btn) return null;
          const isSec = step.part === 'secondary' && !!btn.secondarySignal;
          const sig = isSec ? btn.secondarySignal! : btn.signal;
          const lbl =
            btn.role === 'dual'
              ? `${btn.label} ${isSec ? btn.secondaryLabel || '-' : btn.primaryLabel || '+'}`
              : btn.label;
          return { dev, btn, sig, lbl, delayAfterMs: step.delayAfterMs };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (resolvedSteps.length === 0) return;

      // Try single-request hardware execution on ESP8266 (/api/macro) only when all steps target the same ESP
      const uniqueTargets = Array.from(
        new Set(
          resolvedSteps.map(
            (s) => resolveRoomConnection(connection, roomConfigs, s.dev.room).endpointUrl
          )
        )
      );
      if (connection.mode === 'hardware' && uniqueTargets.length === 1 && resolvedSteps.length <= 16) {
        const macroConn = resolveRoomConnection(connection, roomConfigs, resolvedSteps[0].dev.room);
        const hw = await sendEspMacro(
          macroConn,
          resolvedSteps.map((s) => ({ signal: s.sig, delayAfterMs: s.delayAfterMs })),
          apConfig.apIp
        );
        if (hw.resolvedUrl && !macroConn.strictEndpoint) handleResolvedEndpoint(hw.resolvedUrl);
        if (hw.ok) {
          setLogs((prev) => [
            {
              id: `tx-${Date.now()}`,
              timestamp: new Date().toLocaleTimeString(
                ({ pl: 'pl-PL', en: 'en-US', de: 'de-DE', fr: 'fr-FR', uk: 'uk-UA' } as const)[lang]
              ),
              deviceName: t('msg.macroLogDevice', { room: resolvedSteps[0].dev.room }),
              buttonLabel: macro.name,
              signal: resolvedSteps[0].sig,
              target: hw.resolvedUrl ?? macroConn.endpointUrl,
              ok: true,
              note: t('msg.macroLogNote', {
                steps: tPlural('plural.step', hw.executed ?? resolvedSteps.length),
              }),
            },
            ...prev,
          ].slice(0, 30));
          return;
        }
      }

      // Fallback: sequential HTTP sends from client
      for (let i = 0; i < resolvedSteps.length; i++) {
        if (macroAbortRef.current) break;
        const s = resolvedSteps[i];
        await handleSendButton(s.dev, {
          ...s.btn,
          label: `[${t('msg.macroPrefix')}] ${s.lbl}`,
          signal: s.sig,
        });
        if (i + 1 < resolvedSteps.length && !macroAbortRef.current) {
          await new Promise<void>((resolve) =>
            window.setTimeout(resolve, Math.max(150, s.delayAfterMs))
          );
        }
      }
    } finally {
      macroAbortRef.current = false;
      setRunningMacroId(null);
    }
  };

  const handleUpdateButton = (deviceId: string, updated: RemoteButton) => {
    setDevices((prev) =>
      prev.map((dev) =>
        dev.id !== deviceId
          ? dev
          : {
              ...dev,
              buttons: dev.buttons.map((b) => (b.id === updated.id ? updated : b)),
            }
      )
    );
  };

  const handleAddButton = (deviceId: string, button: RemoteButton) => {
    setDevices((prev) =>
      prev.map((dev) =>
        dev.id !== deviceId ? dev : { ...dev, buttons: [...dev.buttons, button] }
      )
    );
  };

  const handleDeleteButton = (deviceId: string, buttonId: string) => {
    setDevices((prev) =>
      prev.map((dev) =>
        dev.id !== deviceId
          ? dev
          : { ...dev, buttons: dev.buttons.filter((b) => b.id !== buttonId) }
      )
    );
  };

  const handleReorderButtons = (deviceId: string, fromIndex: number, toIndex: number) => {
    setDevices((prev) =>
      prev.map((dev) => {
        if (dev.id !== deviceId) return dev;
        const next = [...dev.buttons];
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= next.length ||
          toIndex >= next.length ||
          fromIndex === toIndex
        ) {
          return dev;
        }
        [next[fromIndex], next[toIndex]] = [next[toIndex], next[fromIndex]];
        return { ...dev, buttons: next };
      })
    );
  };

  const handleUpdateAcState = (
    deviceId: string,
    patch: Partial<NonNullable<RemoteDevice['acState']>>
  ) => {
    setDevices((prev) =>
      prev.map((dev) =>
        dev.id !== deviceId || !dev.acState
          ? dev
          : { ...dev, acState: { ...dev.acState, ...patch } }
      )
    );
  };

  const handleSendButton = async (device: RemoteDevice, button: RemoteButton) => {
    hapticSend(hapticsEnabled);
    const targetConn = resolveRoomConnection(connection, roomConfigs, device.room);
    const res = await sendIrSignal(targetConn, button.signal, apConfig.apIp);
    if (res.resolvedUrl && !targetConn.strictEndpoint) {
      handleResolvedEndpoint(res.resolvedUrl);
    }
    const targetUrl = res.resolvedUrl ?? targetConn.endpointUrl;
    const entry: TransmissionEntry = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString(
        ({ pl: 'pl-PL', en: 'en-US', de: 'de-DE', fr: 'fr-FR', uk: 'uk-UA' } as const)[lang]
      ),
      deviceName: device.name,
      buttonLabel: button.label,
      signal: button.signal,
      target: targetUrl,
      ok: res.ok,
      note: res.noteKey ? t(res.noteKey, res.noteVars) : res.note,
    };
    setLogs((prev) => [entry, ...prev].slice(0, 30));
  };

  const handleAssignLearnedSignal = (
    deviceId: string,
    targetButtonId: string | 'new',
    newButtonLabel: string,
    signal: { protocol: IRProtocol; code: string; bits: number; raw?: number[] }
  ) => {
    setDevices((prev) =>
      prev.map((dev) => {
        if (dev.id !== deviceId) return dev;
        if (targetButtonId === 'new') {
          const added: RemoteButton = {
            id: `btn-${Date.now()}`,
            label: newButtonLabel,
            role: 'custom',
            signal,
          };
          return { ...dev, buttons: [...dev.buttons, added] };
        }
        if (targetButtonId.endsWith('::secondary')) {
          const realId = targetButtonId.slice(0, -'::secondary'.length);
          return {
            ...dev,
            buttons: dev.buttons.map((b) =>
              b.id === realId ? { ...b, secondarySignal: signal } : b
            ),
          };
        }
        const realId = targetButtonId.endsWith('::primary')
          ? targetButtonId.slice(0, -'::primary'.length)
          : targetButtonId;
        return {
          ...dev,
          buttons: dev.buttons.map((b) =>
            b.id === realId ? { ...b, signal } : b
          ),
        };
      })
    );
  };

  const connectionButtonLabel =
    connection.mode === 'hardware'
      ? espInfo?.staConnected && espInfo.staIp
        ? `ESP · ${espInfo.staIp}`
        : espInfo
          ? `ESP · ${espInfo.ip}`
          : `ESP · ${connection.endpointUrl.replace(/^https?:\/\//, '')}`
      : t('app.connectEsp');

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenConnection={() => setIsConnOpen(true)}
        connectionLabel={connectionButtonLabel}
        appMode={appMode}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
        {activeTab === 'remote' && (
          <RemoteView
            devices={devices}
            activeDeviceId={activeDeviceId}
            onSelectDevice={setActiveDeviceId}
            onAddDevice={handleAddDevice}
            onUpdateDevice={handleUpdateDevice}
            onDeleteDevice={handleDeleteDevice}
            onReorderDevices={handleReorderDevices}
            onUpdateButton={handleUpdateButton}
            onAddButton={handleAddButton}
            onDeleteButton={handleDeleteButton}
            onReorderButtons={handleReorderButtons}
            onUpdateAcState={handleUpdateAcState}
            onSendButton={handleSendButton}
            connection={connection}
            apConfig={apConfig}
            logs={logs}
            onClearLogs={() => setLogs([])}
            appMode={appMode}
            onSwitchAppMode={handleSwitchAppMode}
            onAssignSignal={handleAssignLearnedSignal}
            macros={macros}
            onSaveMacro={handleSaveMacro}
            onDeleteMacro={handleDeleteMacro}
            onRunMacro={handleRunMacro}
            runningMacroId={runningMacroId}
            onStopMacro={handleStopMacro}
            onDuplicateDevice={handleDuplicateDevice}
            onResetDevice={handleResetDevice}
            isPresetDevice={isPresetDevice}
            onExportDevice={handleExportDevice}
            onImportRemoteFile={handleImportRemoteFile}
            onOpenDatabaseBrowser={() => handleOpenDatabaseBrowser()}
            hapticsEnabled={hapticsEnabled}
            onResolvedEndpoint={handleResolvedEndpoint}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            editLocked={editLocked}
            onToggleEditLocked={() => setEditLocked((v) => !v)}
            wakeLockActive={wakeLockActive}
            roomConfigs={roomConfigs}
            onSaveRoom={handleSaveRoom}
            onDeleteRoom={handleDeleteRoom}
          />
        )}

        {activeTab === 'learn' && (
          <LearnView
            devices={devices}
            roomConfigs={roomConfigs}
            connection={connection}
            onAssignSignal={handleAssignLearnedSignal}
            hapticsEnabled={hapticsEnabled}
          />
        )}

        {activeTab === 'ap' && (
          <ApConfigView
            config={apConfig}
            onChange={setApConfig}
            connection={connection}
            espInfo={espInfo}
            onGoToFirmware={() => setActiveTab('firmware')}
            appMode={appMode}
            onSwitchAppMode={handleSwitchAppMode}
            onOpenConnection={() => setIsConnOpen(true)}
            onExportOfflineHtml={handleExportOfflineHtml}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            devices={devices}
            activeDeviceId={activeDeviceId}
            onExportDevice={handleExportDevice}
            onImportRemoteFile={handleImportRemoteFile}
            hapticsEnabled={hapticsEnabled}
            onToggleHaptics={setHapticsEnabled}
            darkMode={darkMode}
            onToggleDarkMode={setDarkMode}
            editLocked={editLocked}
            onToggleEditLocked={setEditLocked}
            wakeLockEnabled={wakeLockEnabled}
            onToggleWakeLock={setWakeLockEnabled}
            irDatabases={irDatabases}
            onChangeIrDatabases={setIrDatabases}
            onOpenDatabaseBrowser={handleOpenDatabaseBrowser}
            roomConfigs={roomConfigs}
            onSaveRoom={handleSaveRoom}
            onDeleteRoom={handleDeleteRoom}
          />
        )}

        {appMode === 'studio' && activeTab === 'firmware' && (
          <FirmwareView
            apConfig={apConfig}
            onChangeApConfig={setApConfig}
            roomConfigs={roomConfigs}
            onGoToApConfig={() => setActiveTab('ap')}
          />
        )}

        {appMode === 'studio' && activeTab === 'simulator' && (
          <SimulatorView
            devices={devices}
            activeDeviceId={activeDeviceId}
            onSelectDevice={setActiveDeviceId}
            onSendButton={handleSendButton}
            onUpdateAcState={handleUpdateAcState}
            onUpdateButton={handleUpdateButton}
            onAddButton={handleAddButton}
            onDeleteButton={handleDeleteButton}
            onReorderButtons={handleReorderButtons}
            apConfig={apConfig}
            connection={connection}
            logs={logs}
          />
        )}
      </main>

      <ConnectionModal
        isOpen={isConnOpen}
        onClose={() => setIsConnOpen(false)}
        settings={connection}
        onSaveSettings={setConnection}
        espInfo={espInfo}
        onUpdateEspInfo={setEspInfo}
        apIpFallback={apConfig.apIp}
      />

      <ImportRemoteModal
        isOpen={!!pendingImport}
        devices={pendingImport?.devices ?? []}
        fileName={pendingImport?.fileName ?? ''}
        onClose={() => setPendingImport(null)}
        onConfirm={(selected) => {
          if (!pendingImport) return;
          const msg = applyImportedDevices(selected, pendingImport.macros);
          setPendingImport(null);
          showToast(msg);
        }}
      />

      <DatabaseImportModal
        isOpen={isDbModalOpen}
        sources={irDatabases}
        initialSourceId={dbModalSourceId}
        activeDevice={devices.find((d) => d.id === activeDeviceId) ?? devices[0] ?? null}
        onImportDevices={(selectedDevices, bundledMacros) => {
          const msg = applyImportedDevices(selectedDevices, bundledMacros);
          showToast(msg);
        }}
        onAppendButtons={handleAppendButtons}
        onOpenSettings={() => setActiveTab('ap')}
        onClose={() => setIsDbModalOpen(false)}
      />

      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] px-4 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
