import { useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Database,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import { BOARD_PRESETS, DEFAULT_AP_CONFIG } from '../data/presets';
import {
  APConfig,
  AppExperienceMode,
  BoardPresetId,
  ConnectionSettings,
  EspDeviceInfo,
  IrDatabaseSource,
  RemoteDevice,
  RoomConfig,
} from '../types/ir';
import { pushApConfigToEsp } from '../utils/espClient';
import { hapticTest, isHapticsSupported } from '../utils/haptics';
import { isWakeLockSupported } from '../hooks/useWakeLock';
import { DEFAULT_IR_DATABASES, parseDatabaseUrl } from '../utils/irDatabaseClient';
import { sanitizeMdnsHostname } from '../utils/espFirmware';
import { RoomManagerList } from './RoomManager';

interface ApConfigViewProps {
  config: APConfig;
  onChange: (next: APConfig) => void;
  connection: ConnectionSettings;
  espInfo: EspDeviceInfo | null;
  onGoToFirmware: () => void;
  appMode: AppExperienceMode;
  onSwitchAppMode: (mode: AppExperienceMode) => void;
  onOpenConnection: () => void;
  onExportOfflineHtml: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  devices: RemoteDevice[];
  activeDeviceId: string;
  onExportDevice: (deviceId: string) => { ok: boolean; message: string };
  onImportRemoteFile: (file: File) => Promise<{ ok: boolean; message: string }>;
  hapticsEnabled: boolean;
  onToggleHaptics: (enabled: boolean) => void;
  darkMode: boolean;
  onToggleDarkMode: (enabled: boolean) => void;
  editLocked: boolean;
  onToggleEditLocked: (enabled: boolean) => void;
  wakeLockEnabled: boolean;
  onToggleWakeLock: (enabled: boolean) => void;
  irDatabases: IrDatabaseSource[];
  onChangeIrDatabases: (next: IrDatabaseSource[]) => void;
  onOpenDatabaseBrowser: (sourceId?: string) => void;
  roomConfigs: RoomConfig[];
  onSaveRoom: (room: RoomConfig, previousName?: string) => void;
  onDeleteRoom: (roomId: string) => void;
}

export function ApConfigView({
  config,
  onChange,
  connection,
  espInfo,
  onGoToFirmware,
  appMode,
  onSwitchAppMode,
  onOpenConnection,
  onExportOfflineHtml,
  onExportBackup,
  onImportBackup,
  devices,
  activeDeviceId,
  onExportDevice,
  onImportRemoteFile,
  hapticsEnabled,
  onToggleHaptics,
  darkMode,
  onToggleDarkMode,
  editLocked,
  onToggleEditLocked,
  wakeLockEnabled,
  onToggleWakeLock,
  irDatabases,
  onChangeIrDatabases,
  onOpenDatabaseBrowser,
  roomConfigs,
  onSaveRoom,
  onDeleteRoom,
}: ApConfigViewProps) {
  const [showPass, setShowPass] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedExportId, setSelectedExportId] = useState<string>(activeDeviceId);
  const [hapticStatus, setHapticStatus] = useState<string | null>(null);
  const [newDbName, setNewDbName] = useState('');
  const [newDbUrl, setNewDbUrl] = useState('');
  const [dbError, setDbError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const remoteFileInputRef = useRef<HTMLInputElement | null>(null);

  const resolvedExportId = devices.some((d) => d.id === selectedExportId)
    ? selectedExportId
    : devices[0]?.id ?? '';

  const handleBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onImportBackup(file);
    setBackupFeedback({ ok: res.ok, text: res.message });
  };

  const handleRemoteFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onImportRemoteFile(file);
    setBackupFeedback({ ok: res.ok, text: res.message });
  };

  const activeBoard =
    BOARD_PRESETS.find((b) => b.id === config.boardPreset) ?? BOARD_PRESETS[0];

  const handleBoardChange = (boardId: BoardPresetId) => {
    const preset = BOARD_PRESETS.find((b) => b.id === boardId);
    if (!preset) return;
    onChange({
      ...config,
      boardPreset: boardId,
      irTxPin: preset.defaultTxPin,
      irRxPin: preset.defaultRxPin,
      statusLedPin: preset.defaultLedPin,
    });
  };

  const passwordTooShort =
    !config.apOpenNetwork && config.apPassword.trim().length > 0 && config.apPassword.trim().length < 8;

  const handlePushToEsp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordTooShort) {
      setFeedback({
        ok: false,
        text: 'Hasło sieci AP (WPA2) musi mieć co najmniej 8 znaków lub zaznacz sieć otwartą.',
      });
      return;
    }

    setSending(true);
    setFeedback(null);
    const res = await pushApConfigToEsp(connection, config);
    setSending(false);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const pinEntries = Object.entries(activeBoard.pinLabels).map(([num, label]) => ({
    gpio: Number(num),
    label,
  }));

  return (
    <form onSubmit={handlePushToEsp} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 space-y-6">
        {appMode === 'pilot' && (
          <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5 text-zinc-800 dark:text-zinc-200" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Połączenie z modułem ESP8266
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Tryb:{' '}
                  <strong className="text-zinc-800 dark:text-zinc-200">
                    {connection.mode === 'hardware' ? 'Sprzętowy HTTP' : 'Podgląd lokalny'}
                  </strong>{' '}
                  · Adres: <span className="font-mono text-zinc-800 dark:text-zinc-200">{connection.endpointUrl}</span>
                  {espInfo?.staConnected && espInfo.staIp && (
                    <>
                      {' '}· STA: <span className="font-mono text-emerald-700 dark:text-emerald-400">{espInfo.staIp}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenConnection}
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              Zmień / Testuj połączenie
            </button>
          </section>
        )}

        {/* Sekcja 1: Punkt dostępowy SoftAP */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <h1 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              {appMode === 'pilot'
                ? 'Ustawienia sieci Wi-Fi ESP8266 (AP) i sprzętu'
                : 'Konfiguracja ESP8266 w trybie Access Point (AP)'}
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              ESP8266 tworzy własną sieć Wi-Fi. Połącz telefon z tą siecią, aby sterować pilotem bez routera i internetu.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ap-ssid" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Nazwa sieci Wi-Fi (SSID AP)
              </label>
              <input
                id="ap-ssid"
                type="text"
                required
                maxLength={32}
                value={config.apSsid}
                onChange={(e) => onChange({ ...config, apSsid: e.target.value })}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
            </div>

            <div>
              <label htmlFor="ap-pass" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Hasło sieci AP (WPA2, min. 8 znaków)
              </label>
              <div className="relative">
                <input
                  id="ap-pass"
                  type={showPass ? 'text' : 'password'}
                  disabled={config.apOpenNetwork}
                  value={config.apOpenNetwork ? '' : config.apPassword}
                  onChange={(e) => onChange({ ...config, apPassword: e.target.value })}
                  placeholder={config.apOpenNetwork ? 'Sieć otwarta (bez hasła)' : 'Min. 8 znaków'}
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm font-mono border border-zinc-300 rounded-xl disabled:bg-zinc-100 focus:outline-none focus:border-orange-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ukryj hasło' : 'Pokaż hasło'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordTooShort && (
                <p className="text-xs text-red-600 mt-1">
                  ESP8266 wymaga minimum 8 znaków dla WPA2.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ap-ip" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Adres IP modułu (SoftAP)
              </label>
              <input
                id="ap-ip"
                type="text"
                required
                value={config.apIp}
                onChange={(e) =>
                  onChange({
                    ...config,
                    apIp: e.target.value,
                    apGateway: e.target.value,
                  })
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
            </div>

            <div>
              <label htmlFor="ap-channel" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Kanał Wi-Fi (1–13)
              </label>
              <select
                id="ap-channel"
                value={config.apChannel}
                onChange={(e) => onChange({ ...config, apChannel: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {Array.from({ length: 13 }, (_, i) => i + 1).map((ch) => (
                  <option key={ch} value={ch}>
                    Kanał {ch}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ap-clients" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Maks. klientów AP
              </label>
              <select
                id="ap-clients"
                value={config.apMaxClients}
                onChange={(e) => onChange({ ...config, apMaxClients: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'urządzenie' : 'urządzenia'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ap-mdns" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Nazwa mDNS / hosta OTA (bez .local)
              </label>
              <input
                id="ap-mdns"
                type="text"
                maxLength={32}
                placeholder="np. ir-salon"
                value={config.mdnsHostname ?? ''}
                onChange={(e) => onChange({ ...config, mdnsHostname: e.target.value })}
                onBlur={() =>
                  onChange({ ...config, mdnsHostname: sanitizeMdnsHostname(config.mdnsHostname) })
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
              />
            </div>
            <div className="flex flex-col justify-end">
              <div className="min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center text-xs text-zinc-600 dark:text-zinc-400">
                <span>
                  Adres w sieci:{' '}
                  <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                    http://{sanitizeMdnsHostname(config.mdnsHostname)}.local
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-center gap-3 p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              <input
                type="checkbox"
                checked={config.captivePortal}
                onChange={(e) => onChange({ ...config, captivePortal: e.target.checked })}
                className="w-4 h-4 accent-orange-600"
              />
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Captive Portal DNS</span>
            </label>

            <label className="flex items-center gap-3 p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              <input
                type="checkbox"
                checked={config.apOpenNetwork}
                onChange={(e) => onChange({ ...config, apOpenNetwork: e.target.checked })}
                className="w-4 h-4 accent-orange-600"
              />
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Sieć otwarta (bez hasła)</span>
            </label>

            <label className="flex items-center gap-3 p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              <input
                type="checkbox"
                checked={config.apHidden}
                onChange={(e) => onChange({ ...config, apHidden: e.target.checked })}
                className="w-4 h-4 accent-orange-600"
              />
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Ukryj nazwę SSID</span>
            </label>
          </div>
        </section>

        {/* Sekcja 2: Płytka i mapowanie pinów GPIO */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Płytka ESP8266 i mapowanie pinów IR
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Wybierz model płytki lub przypisz własne piny GPIO dla diody nadawczej i odbiornika TSOP.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {BOARD_PRESETS.map((preset) => {
              const selected = config.boardPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleBoardChange(preset.id)}
                  className={`min-h-[56px] p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{preset.name}</div>
                  <div className={`text-[11px] mt-0.5 ${selected ? 'text-zinc-300' : 'text-zinc-500'}`}>
                    {preset.chip}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pin-tx" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Pin nadajnika IR (TX)
              </label>
              <select
                id="pin-tx"
                value={config.irTxPin}
                onChange={(e) => onChange({ ...config, irTxPin: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {pinEntries.map((p) => (
                  <option key={p.gpio} value={p.gpio}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pin-rx" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Pin odbiornika IR (RX)
              </label>
              <select
                id="pin-rx"
                value={config.irRxPin}
                onChange={(e) => onChange({ ...config, irRxPin: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {pinEntries.map((p) => (
                  <option key={p.gpio} value={p.gpio}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ir-freq" className="block text-xs font-medium text-zinc-700 mb-1.5">
                Nośna IR (kHz)
              </label>
              <select
                id="ir-freq"
                value={config.irFrequencyKhz}
                onChange={(e) => onChange({ ...config, irFrequencyKhz: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {[36, 38, 40, 56].map((khz) => (
                  <option key={khz} value={khz}>
                    {khz} kHz
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Sekcja 3: Opcjonalny tryb hybrydowy AP + STA */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Tryb pracy Wi-Fi
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Samodzielny AP działa całkowicie niezależnie. Tryb AP + STA dodatkowo łączy się z routerem domowym.
              </p>
            </div>
            <div className="flex gap-1 p-1 bg-zinc-100 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => onChange({ ...config, wifiMode: 'AP' })}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  config.wifiMode === 'AP' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Tylko AP
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...config, wifiMode: 'AP_STA' })}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  config.wifiMode === 'AP_STA' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                AP + Router (STA)
              </button>
            </div>
          </div>

          {config.wifiMode === 'AP_STA' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Nazwa domowego Wi-Fi (STA SSID)
                </label>
                <input
                  type="text"
                  value={config.staSsid}
                  onChange={(e) => onChange({ ...config, staSsid: e.target.value })}
                  placeholder="Domowe_WiFi"
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Hasło domowego Wi-Fi
                </label>
                <input
                  type="password"
                  value={config.staPassword}
                  onChange={(e) => onChange({ ...config, staPassword: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Prawa kolumna: Podsumowanie AP i wysyłka do ESP8266 */}
      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Podsumowanie konfiguracji AP
          </h2>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">Sieć AP</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">{config.apSsid}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">Zabezpieczenie</span>
              <span className="font-medium text-zinc-900">
                {config.apOpenNetwork ? 'Otwarta' : 'WPA2-PSK'}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">Adres panelu</span>
              <span className="font-mono font-medium text-zinc-900">http://{config.apIp}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">Adres mDNS</span>
              <span className="font-mono font-medium text-zinc-900">
                http://{sanitizeMdnsHostname(config.mdnsHostname)}.local
              </span>
            </div>
            {espInfo?.staConnected && espInfo.staIp && (
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-zinc-500">Adres STA (router)</span>
                <span className="font-mono font-semibold text-emerald-700">
                  http://{espInfo.staIp}
                  {espInfo.staRssi ? ` (${espInfo.staRssi} dBm)` : ''}
                </span>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">Kanał / Klienci</span>
              <span className="font-mono text-zinc-900 tabular-nums">
                CH {config.apChannel} · max {config.apMaxClients}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">IR TX / RX</span>
              <span className="font-mono text-zinc-900">
                GPIO{config.irTxPin} / GPIO{config.irRxPin}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="submit"
              disabled={sending}
              className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-50 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Wysyłanie...' : 'Wyślij konfigurację do ESP8266'}</span>
            </button>

            {appMode === 'studio' ? (
              <>
                <button
                  type="button"
                  onClick={onGoToFirmware}
                  className="w-full min-h-[44px] px-4 py-2 text-sm font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
                >
                  Wygeneruj gotowy kod .ino
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchAppMode('pilot')}
                  className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors cursor-pointer"
                >
                  Przełącz na widok: Sam Pilot
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onExportOfflineHtml}
                  className="w-full min-h-[44px] px-4 py-2 text-sm font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Pobierz pilot offline (HTML)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchAppMode('studio')}
                  className="w-full min-h-[44px] px-4 py-2 text-xs font-medium text-zinc-600 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors cursor-pointer"
                >
                  Otwórz tryb zaawansowany (Studio .ino)
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                onChange(DEFAULT_AP_CONFIG);
                setFeedback(null);
              }}
              className="w-full min-h-[42px] px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Przywróć domyślne ustawienia AP</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Pomieszczenia i moduły ESP8266
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Ustaw osobny adres IP / mDNS dla każdego pokoju. Piloty automatycznie wysyłają kody do ESP8266 przypisanego do ich pomieszczenia.
              </p>
            </div>
            <DoorOpen className="w-4 h-4 text-orange-600 shrink-0 mt-1" />
          </div>
          <RoomManagerList
            roomConfigs={roomConfigs}
            devices={devices}
            connection={connection}
            apIpFallback={config.apIp}
            onSaveRoom={onSaveRoom}
            onDeleteRoom={onDeleteRoom}
          />
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Kopia zapasowa pilotów (JSON)
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Zapisz wszystkie piloty, przyciski i ustawienia do pliku JSON lub przywróć je na innym telefonie.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleBackupFileChange}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onExportBackup();
                setBackupFeedback({ ok: true, text: 'Pobrano plik kopii zapasowej JSON.' });
              }}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Eksportuj</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Importuj</span>
            </button>
          </div>
          <div className="pt-3 border-t border-zinc-100 space-y-2.5">
            <div>
              <div className="text-xs font-semibold text-zinc-900">Pojedynczy pilot z bazy</div>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Wyeksportuj jednego pilota lub zaimportuj plik JSON / Flipper Zero (<span className="font-mono">.ir</span>) bez usuwania obecnych.
              </p>
            </div>
            <input
              ref={remoteFileInputRef}
              type="file"
              accept="application/json,.json,.ir,text/plain"
              onChange={handleRemoteFileChange}
              className="hidden"
            />
            <select
              value={resolvedExportId}
              onChange={(e) => setSelectedExportId(e.target.value)}
              aria-label="Wybierz pilota do eksportu"
              className="w-full min-h-[42px] px-3 py-2 text-xs border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
            >
              {devices.map((dev) => (
                <option key={dev.id} value={dev.id}>
                  {dev.name} ({dev.brand})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!resolvedExportId}
                onClick={() => {
                  const res = onExportDevice(resolvedExportId);
                  setBackupFeedback({ ok: res.ok, text: res.message });
                }}
                className="min-h-[42px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 disabled:opacity-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Eksportuj pilota</span>
              </button>
              <button
                type="button"
                onClick={() => remoteFileInputRef.current?.click()}
                className="min-h-[42px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Importuj pilota</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpenDatabaseBrowser()}
              className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>Pobierz z bazy online (Flipper / GitHub)</span>
            </button>
          </div>
          {backupFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                backupFeedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {backupFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />
              )}
              <span>{backupFeedback.text}</span>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Bazy pilotów IR (online)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Dodaj link do repozytorium GitHub (np. Flipper-IRDB) lub bezpośredniego pliku <span className="font-mono">.ir</span> / <span className="font-mono">.json</span>.
              </p>
            </div>
            <Database className="w-4 h-4 text-orange-600 shrink-0 mt-1" />
          </div>

          <div className="space-y-2">
            {irDatabases.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-1">
                Brak zapisanych baz. Dodaj adres poniżej lub przywróć domyślne.
              </p>
            ) : (
              irDatabases.map((src) => (
                <div
                  key={src.id}
                  className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {src.name}
                    </div>
                    <div className="text-[10.5px] font-mono text-zinc-500 dark:text-zinc-400 truncate" title={src.url}>
                      {src.url}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenDatabaseBrowser(src.id)}
                      className="min-h-[32px] px-2.5 text-[11px] font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg cursor-pointer"
                    >
                      Otwórz
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeIrDatabases(irDatabases.filter((x) => x.id !== src.id))}
                      aria-label={`Usuń bazę ${src.name}`}
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-red-600 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
            <input
              type="text"
              placeholder="Nazwa (np. Moja baza TV)"
              value={newDbName}
              onChange={(e) => {
                setNewDbName(e.target.value);
                setDbError(null);
              }}
              className="w-full min-h-[38px] px-3 text-xs bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
            />
            <input
              type="text"
              placeholder="https://github.com/owner/repo lub .../pilot.ir"
              value={newDbUrl}
              onChange={(e) => {
                setNewDbUrl(e.target.value);
                setDbError(null);
              }}
              className="w-full min-h-[38px] px-3 text-xs font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
            />
            {dbError && <p className="text-[11px] text-red-600 dark:text-red-400">{dbError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const parsed = parseDatabaseUrl(newDbUrl);
                  if (parsed.kind === 'invalid') {
                    setDbError(parsed.error);
                    return;
                  }
                  const fallbackName =
                    parsed.kind === 'github_repo'
                      ? `${parsed.owner}/${parsed.repo}`
                      : parsed.fileName;
                  onChangeIrDatabases([
                    ...irDatabases,
                    {
                      id: `db-${Date.now()}`,
                      name: newDbName.trim() || fallbackName,
                      url: newDbUrl.trim(),
                    },
                  ]);
                  setNewDbName('');
                  setNewDbUrl('');
                  setDbError(null);
                }}
                className="flex-1 min-h-[38px] px-3 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Dodaj bazę</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeIrDatabases(DEFAULT_IR_DATABASES)}
                title="Przywróć domyślne bazy Flipper-IRDB"
                className="min-h-[38px] px-3 text-xs font-medium text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                Domyślne
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Preferencje i aktualizacja OTA
          </h2>
          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Wibracje (haptyka)</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Krótki puls przy wysyłaniu i dłuższy po odebraniu kodu IR.
                </div>
              </div>
              <input
                type="checkbox"
                checked={hapticsEnabled}
                onChange={(e) => onToggleHaptics(e.target.checked)}
                className="w-4 h-4 accent-orange-600 shrink-0"
              />
            </label>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 min-w-0">
                {hapticStatus ??
                  (isHapticsSupported()
                    ? 'Przeglądarka zgłasza obsługę wibracji.'
                    : 'To urządzenie lub przeglądarka (np. iPhone/Safari lub komputer) nie obsługuje wibracji w przeglądarce.')}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!isHapticsSupported()) {
                    setHapticStatus('Brak obsługi wibracji w tej przeglądarce (np. iOS/Safari lub PC).');
                    return;
                  }
                  const ok = hapticTest();
                  setHapticStatus(
                    ok
                      ? 'Wysłano testowy puls — jeśli nic nie czujesz, sprawdź tryb cichy, oszczędzanie baterii lub uprawnienie VIBRATE w APK.'
                      : 'System zablokował wibrację (tryb cichy lub oszczędzanie baterii).'
                  );
                }}
                className="min-h-[34px] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                Testuj
              </button>
            </div>
          </div>
          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Tryb nocny (Dark Mode)</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Ciemne tło aplikacji wygodniejsze wieczorem.</div>
              </div>
              <input
                type="checkbox"
                checked={darkMode}
                onChange={(e) => onToggleDarkMode(e.target.checked)}
                className="w-4 h-4 accent-orange-600 shrink-0"
              />
            </label>
            <label className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Blokada edycji (tryb domownika)</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Ukrywa przyciski Edytuj i Uczenie IR na pilocie.</div>
              </div>
              <input
                type="checkbox"
                checked={editLocked}
                onChange={(e) => onToggleEditLocked(e.target.checked)}
                className="w-4 h-4 accent-orange-600 shrink-0"
              />
            </label>
            <label className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Podtrzymanie ekranu (Wake Lock)</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isWakeLockSupported()
                    ? 'Ekran telefonu nie gaśnie podczas korzystania z pilota.'
                    : 'Ta przeglądarka nie zgłasza obsługi blokady wygaszania ekranu.'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={wakeLockEnabled}
                onChange={(e) => onToggleWakeLock(e.target.checked)}
                className="w-4 h-4 accent-orange-600 shrink-0"
              />
            </label>
          </div>
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1.5 text-xs">
            <div className="font-semibold text-zinc-900 dark:text-zinc-100">Aktualizacja firmware ESP8266 (OTA)</div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Wgraj plik <span className="font-mono">.bin</span> przez przeglądarkę bez kabla USB pod adresem{' '}
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
                {connection.endpointUrl.replace(/\/+$/, '')}/update
              </span>{' '}
              (lub z Arduino IDE przez sieć{' '}
              <span className="font-mono">{sanitizeMdnsHostname(config.mdnsHostname)}</span>).
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
