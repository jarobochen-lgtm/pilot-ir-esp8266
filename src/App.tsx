import { useEffect, useState } from 'react';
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
  IRProtocol,
  RemoteButton,
  RemoteDevice,
  TransmissionEntry,
} from './types/ir';
import { pingEsp8266, sendIrSignal } from './utils/espClient';
import { exportStandaloneHtml } from './utils/espFirmware';
import { AppTab, TopBar } from './components/TopBar';
import { RemoteView } from './components/RemoteView';
import { LearnView } from './components/LearnView';
import { ApConfigView } from './components/ApConfigView';
import { FirmwareView } from './components/FirmwareView';
import { ConnectionModal } from './components/ConnectionModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SimulatorView } from './components/SimulatorView';

const STORAGE_KEYS = {
  devices: 'ir_studio_devices_v1',
  apConfig: 'ir_studio_ap_config_v1',
  connection: 'ir_studio_connection_v1',
  activeDeviceId: 'ir_studio_active_device_v1',
  appMode: 'ir_studio_app_mode_v1',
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
  const [initialState] = useState(() => loadInitialDevices());
  const [appMode, setAppMode] = useState<AppExperienceMode>(() => detectInitialAppMode());
  const [activeTab, setActiveTab] = useState<AppTab>('remote');
  const [devices, setDevices] = useState<RemoteDevice[]>(initialState.devices);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(initialState.activeId);
  const [apConfig, setApConfig] = useState<APConfig>(() =>
    loadFromStorage(STORAGE_KEYS.apConfig, DEFAULT_AP_CONFIG)
  );
  const [connection, setConnection] = useState<ConnectionSettings>(() =>
    loadFromStorage(STORAGE_KEYS.connection, DEFAULT_CONNECTION_SETTINGS)
  );

  const [espInfo, setEspInfo] = useState<EspDeviceInfo | null>(null);
  const [isConnOpen, setIsConnOpen] = useState(false);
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
    const html = exportStandaloneHtml(devices, apConfig);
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
      version: 1,
      exportedAt: new Date().toISOString(),
      devices,
      activeDeviceId,
      apConfig,
      connection,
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
      };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.devices) || parsed.devices.length === 0) {
        return { ok: false, message: 'Nieprawidłowy plik kopii — brak listy pilotów.' };
      }
      const validDevices = parsed.devices.filter((d): d is RemoteDevice => {
        if (!d || typeof d !== 'object') return false;
        const rec = d as Record<string, unknown>;
        return typeof rec.id === 'string' && typeof rec.name === 'string' && Array.isArray(rec.buttons);
      });
      if (validDevices.length === 0) {
        return { ok: false, message: 'Plik kopii nie zawiera poprawnych urządzeń.' };
      }
      setDevices(validDevices);
      const nextActive =
        typeof parsed.activeDeviceId === 'string' &&
        validDevices.some((d) => d.id === parsed.activeDeviceId)
          ? parsed.activeDeviceId
          : validDevices[0].id;
      setActiveDeviceId(nextActive);
      if (parsed.apConfig && typeof parsed.apConfig === 'object') {
        setApConfig((prev) => ({ ...prev, ...(parsed.apConfig as Partial<APConfig>) }));
      }
      if (parsed.connection && typeof parsed.connection === 'object') {
        setConnection((prev) => ({ ...prev, ...(parsed.connection as Partial<ConnectionSettings>) }));
      }
      return {
        ok: true,
        message: `Zaimportowano ${validDevices.length} ${validDevices.length === 1 ? 'pilota' : 'pilotów'} i ustawienia.`,
      };
    } catch {
      return { ok: false, message: 'Nie udało się odczytać pliku JSON.' };
    }
  };

  useEffect(() => {
    if (connection.mode !== 'hardware') {
      setEspInfo(null);
      return;
    }
    let cancelled = false;
    pingEsp8266(connection).then((res) => {
      if (cancelled) return;
      if (res.ok && res.info) {
        setEspInfo(res.info);
      } else {
        setEspInfo(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [connection.mode, connection.endpointUrl, connection.timeoutMs]);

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
    const res = await sendIrSignal(connection, button.signal);
    const entry: TransmissionEntry = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('pl-PL'),
      deviceName: device.name,
      buttonLabel: button.label,
      signal: button.signal,
      target: connection.endpointUrl,
      ok: res.ok,
      note: res.note,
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
      : 'Połącz z ESP';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-zinc-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenConnection={() => setIsConnOpen(true)}
        connectionLabel={connectionButtonLabel}
        appMode={appMode}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
        {activeTab === 'remote' && (
          <RemoteView
            devices={devices}
            activeDeviceId={activeDeviceId}
            onSelectDevice={setActiveDeviceId}
            onAddDevice={handleAddDevice}
            onDeleteDevice={handleDeleteDevice}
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
          />
        )}

        {activeTab === 'learn' && (
          <LearnView
            devices={devices}
            connection={connection}
            onAssignSignal={handleAssignLearnedSignal}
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
          />
        )}

        {appMode === 'studio' && activeTab === 'firmware' && (
          <FirmwareView
            apConfig={apConfig}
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

      <OfflineIndicator />
    </div>
  );
}
