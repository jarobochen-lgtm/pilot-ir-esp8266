import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Database,
  DoorOpen,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Plus,
  RefreshCw,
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
  IRMacro,
  IrDatabaseSource,
  RemoteDevice,
  RoomConfig,
} from '../types/ir';
import {
  buildCompactRemotesPayload,
  clearEspWebRemote,
  pingEsp8266,
  pushApConfigToEsp,
  uploadPilotHtmlToEsp,
  uploadRemotesJsonToEsp,
} from '../utils/espClient';
import { hapticTest, isHapticsSupported } from '../utils/haptics';
import { isWakeLockSupported } from '../hooks/useWakeLock';
import { DEFAULT_IR_DATABASES, parseDatabaseUrl } from '../utils/irDatabaseClient';
import { exportStandaloneHtml, sanitizeMdnsHostname } from '../utils/espFirmware';
import { filterIpv4Input, isValidIpv4 } from '../utils/networkValidation';
import {
  type AppUpdateResult,
  checkForAppUpdate,
  RELEASES_PAGE_URL,
} from '../utils/appUpdater';
import { RoomManagerList } from './RoomManager';
import { APP_VERSION, useI18n } from '../i18n';

interface ApConfigViewProps {
  config: APConfig;
  onChange: (next: APConfig) => void;
  connection: ConnectionSettings;
  espInfo: EspDeviceInfo | null;
  onUpdateEspInfo?: (info: EspDeviceInfo | null) => void;
  onGoToFirmware: () => void;
  appMode: AppExperienceMode;
  onSwitchAppMode: (mode: AppExperienceMode) => void;
  onOpenConnection: () => void;
  onExportOfflineHtml: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  devices: RemoteDevice[];
  macros: IRMacro[];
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
  onUpdateEspInfo,
  onGoToFirmware,
  appMode,
  onSwitchAppMode,
  onOpenConnection,
  onExportOfflineHtml,
  onExportBackup,
  onImportBackup,
  devices,
  macros,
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
  const { t, lang, setLang, languages } = useI18n();
  const [showPass, setShowPass] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedExportId, setSelectedExportId] = useState<string>(activeDeviceId);
  const [hapticStatus, setHapticStatus] = useState<string | null>(null);
  const [newDbName, setNewDbName] = useState('');
  const [newDbUrl, setNewDbUrl] = useState('');
  const [dbError, setDbError] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<AppUpdateResult | null>(null);
  const [webRemoteFormat, setWebRemoteFormat] = useState<'html' | 'json'>('html');
  const [webRemoteScope, setWebRemoteScope] = useState<'all' | 'selected'>('all');
  const [selectedWebIds, setSelectedWebIds] = useState<string[]>(() =>
    activeDeviceId ? [activeDeviceId] : devices[0] ? [devices[0].id] : []
  );
  const [includeMacrosInHtml, setIncludeMacrosInHtml] = useState(true);
  const [webRemoteBusy, setWebRemoteBusy] = useState<'none' | 'upload' | 'clear'>('none');
  const [webRemoteFeedback, setWebRemoteFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const remoteFileInputRef = useRef<HTMLInputElement | null>(null);

  const espBaseUrl = connection.endpointUrl.replace(/\/+$/, '');
  const formatKb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

  const selectedValidWebDevices = useMemo(
    () => devices.filter((d) => selectedWebIds.includes(d.id)),
    [devices, selectedWebIds]
  );

  const targetWebDevices = useMemo(
    () => (webRemoteScope === 'all' ? devices : selectedValidWebDevices),
    [webRemoteScope, devices, selectedValidWebDevices]
  );

  const estimatedWebBytes = useMemo(() => {
    if (targetWebDevices.length === 0) return 0;
    const payload =
      webRemoteFormat === 'html'
        ? exportStandaloneHtml(
            targetWebDevices,
            config,
            includeMacrosInHtml ? macros : [],
            { hostedOnEsp: true }
          )
        : buildCompactRemotesPayload(targetWebDevices);
    return new Blob([payload]).size;
  }, [targetWebDevices, webRemoteFormat, config, includeMacrosInHtml, macros]);

  const toggleWebDevice = (deviceId: string) => {
    setSelectedWebIds((prev) =>
      prev.includes(deviceId) ? prev.filter((id) => id !== deviceId) : [...prev, deviceId]
    );
  };

  const refreshEspInfoSilently = async () => {
    if (connection.mode !== 'hardware' || !onUpdateEspInfo) return;
    const ping = await pingEsp8266(connection, config.apIp);
    if (ping.ok && ping.info) onUpdateEspInfo(ping.info);
  };

  const handleUploadWebRemote = async () => {
    if (targetWebDevices.length === 0) {
      setWebRemoteFeedback({ ok: false, text: t('ap.webRemoteNoSelected') });
      return;
    }
    setWebRemoteBusy('upload');
    setWebRemoteFeedback(null);
    const targetLabel = webRemoteFormat === 'html' ? '/pilot.html' : '/remotes.json';
    const res =
      webRemoteFormat === 'html'
        ? await uploadPilotHtmlToEsp(
            connection,
            exportStandaloneHtml(
              targetWebDevices,
              config,
              includeMacrosInHtml ? macros : [],
              { hostedOnEsp: true }
            )
          )
        : await uploadRemotesJsonToEsp(connection, targetWebDevices);
    setWebRemoteBusy('none');
    if (!res.ok) {
      setWebRemoteFeedback({ ok: false, text: t('ap.webRemoteUploadErr') });
      return;
    }
    const sizeLabel = formatKb(res.bytes);
    setWebRemoteFeedback({
      ok: true,
      text: res.preview
        ? t('ap.webRemoteUploadPreview', { target: targetLabel, size: sizeLabel })
        : t('ap.webRemoteUploadOk', { target: targetLabel, size: sizeLabel }),
    });
    if (!res.preview) {
      await refreshEspInfoSilently();
    }
  };

  const handleClearWebRemote = async () => {
    setWebRemoteBusy('clear');
    setWebRemoteFeedback(null);
    const target = webRemoteFormat === 'html' ? 'html' : 'json';
    const targetLabel = target === 'html' ? '/pilot.html' : '/remotes.json';
    const res = await clearEspWebRemote(connection, target);
    setWebRemoteBusy('none');
    if (!res.ok) {
      setWebRemoteFeedback({ ok: false, text: t('ap.webRemoteClearErr') });
      return;
    }
    setWebRemoteFeedback({
      ok: true,
      text: res.preview
        ? t('ap.webRemoteClearPreview')
        : t('ap.webRemoteClearOk', { target: targetLabel }),
    });
    if (!res.preview) {
      await refreshEspInfoSilently();
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateResult(null);
    const result = await checkForAppUpdate(APP_VERSION);
    setUpdateResult(result);
    setCheckingUpdate(false);
  };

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
  const apIpInvalid = !isValidIpv4(config.apIp);

  const handlePushToEsp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordTooShort) {
      setFeedback({
        ok: false,
        text: t('ap.passValidationErr'),
      });
      return;
    }
    if (apIpInvalid) {
      setFeedback({
        ok: false,
        text: t('ap.ipInvalid'),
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
                  {t('ap.connTitle')}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t('ap.connMode')}:{' '}
                  <strong className="text-zinc-800 dark:text-zinc-200">
                    {connection.mode === 'hardware' ? t('ap.connModeHw') : t('ap.connModePreview')}
                  </strong>{' '}
                  · {t('ap.connAddr')}: <span className="font-mono text-zinc-800 dark:text-zinc-200">{connection.endpointUrl}</span>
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
              {t('ap.connBtn')}
            </button>
          </section>
        )}

        {/* Sekcja 1: Punkt dostępowy SoftAP */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <h1 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              {appMode === 'pilot' ? t('ap.titlePilot') : t('ap.titleStudio')}
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {t('ap.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ap-ssid" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t('ap.ssidLabel')}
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
              <label htmlFor="ap-pass" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t('ap.passLabel')}
              </label>
              <div className="relative">
                <input
                  id="ap-pass"
                  type={showPass ? 'text' : 'password'}
                  disabled={config.apOpenNetwork}
                  value={config.apOpenNetwork ? '' : config.apPassword}
                  onChange={(e) => onChange({ ...config, apPassword: e.target.value })}
                  placeholder={config.apOpenNetwork ? t('ap.passOpenPlaceholder') : t('ap.passMinPlaceholder')}
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-sm font-mono border border-zinc-300 rounded-xl disabled:bg-zinc-100 focus:outline-none focus:border-orange-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? t('ap.passHide') : t('ap.passShow')}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordTooShort && (
                <p className="text-xs text-red-600 mt-1">
                  {t('ap.passTooShort')}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ap-ip" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t('ap.ipLabel')}
              </label>
              <input
                id="ap-ip"
                type="text"
                inputMode="decimal"
                maxLength={15}
                autoComplete="off"
                spellCheck={false}
                required
                value={config.apIp}
                aria-invalid={apIpInvalid}
                onChange={(e) => {
                  const filtered = filterIpv4Input(e.target.value);
                  onChange({
                    ...config,
                    apIp: filtered,
                    apGateway: filtered,
                  });
                }}
                className={`w-full min-h-[44px] px-3.5 py-2 text-sm font-mono border rounded-xl focus:outline-none ${
                  apIpInvalid
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-zinc-300 focus:border-orange-600'
                }`}
              />
              {apIpInvalid && (
                <p className="text-xs text-red-600 mt-1">{t('ap.ipInvalid')}</p>
              )}
            </div>

            <div>
              <label htmlFor="ap-channel" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t('ap.channelLabel')}
              </label>
              <select
                id="ap-channel"
                value={config.apChannel}
                onChange={(e) => onChange({ ...config, apChannel: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {Array.from({ length: 13 }, (_, i) => i + 1).map((ch) => (
                  <option key={ch} value={ch}>
                    CH {ch}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ap-clients" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t('ap.maxClientsLabel')}
              </label>
              <select
                id="ap-clients"
                value={config.apMaxClients}
                onChange={(e) => onChange({ ...config, apMaxClients: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ap-mdns" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                {t('ap.mdnsLabel')}
              </label>
              <input
                id="ap-mdns"
                type="text"
                maxLength={32}
                placeholder="ir-salon"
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
                  {t('ap.mdnsPreview')}:{' '}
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
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{t('ap.captivePortal')}</span>
            </label>

            <label className="flex items-center gap-3 p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              <input
                type="checkbox"
                checked={config.apOpenNetwork}
                onChange={(e) => onChange({ ...config, apOpenNetwork: e.target.checked })}
                className="w-4 h-4 accent-orange-600"
              />
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{t('ap.openNetwork')}</span>
            </label>

            <label className="flex items-center gap-3 p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
              <input
                type="checkbox"
                checked={config.apHidden}
                onChange={(e) => onChange({ ...config, apHidden: e.target.checked })}
                className="w-4 h-4 accent-orange-600"
              />
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{t('ap.hiddenSsid')}</span>
            </label>
          </div>
        </section>

        {/* Sekcja 2: Płytka i mapowanie pinów GPIO */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="pb-4 border-b border-zinc-100 dark:border-zinc-800">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t('ap.boardTitle')}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {t('ap.boardSubtitle')}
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
                  <div className="text-xs font-semibold">
                    {preset.id === 'custom' ? t('ap.boardCustomName') : preset.name}
                  </div>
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
                {t('ap.pinTxLabel')}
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
                {t('ap.pinRxLabel')}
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
                {t('ap.irFreqLabel')}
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
                {t('ap.wifiModeTitle')}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t('ap.wifiModeSubtitle')}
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
                {t('ap.wifiModeApOnly')}
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...config, wifiMode: 'AP_STA' })}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                  config.wifiMode === 'AP_STA' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                {t('ap.wifiModeApSta')}
              </button>
            </div>
          </div>

          {config.wifiMode === 'AP_STA' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {t('ap.staSsidLabel')}
                </label>
                <input
                  type="text"
                  value={config.staSsid}
                  onChange={(e) => onChange({ ...config, staSsid: e.target.value })}
                  placeholder={t('ap.staSsidPlaceholder')}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {t('ap.staPassLabel')}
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
            {t('ap.summaryTitle')}
          </h2>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{t('ap.summarySsid')}</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">{config.apSsid}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{t('ap.summarySec')}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {config.apOpenNetwork ? t('ap.summaryOpen') : 'WPA2-PSK'}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{t('ap.summaryPanelAddr')}</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">http://{config.apIp}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{t('ap.summaryMdns')}</span>
              <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                http://{sanitizeMdnsHostname(config.mdnsHostname)}.local
              </span>
            </div>
            {espInfo?.staConnected && espInfo.staIp && (
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">{t('ap.summarySta')}</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  http://{espInfo.staIp}
                  {espInfo.staRssi ? ` (${espInfo.staRssi} dBm)` : ''}
                </span>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">{t('ap.summaryChClients')}</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100 tabular-nums">
                CH {config.apChannel} · max {config.apMaxClients}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500 dark:text-zinc-400">IR TX / RX</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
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
              <span>{sending ? t('ap.pushing') : t('ap.pushBtn')}</span>
            </button>

            {appMode === 'studio' ? (
              <>
                <button
                  type="button"
                  onClick={onGoToFirmware}
                  className="w-full min-h-[44px] px-4 py-2 text-sm font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
                >
                  {t('ap.genFirmwareBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchAppMode('pilot')}
                  className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors cursor-pointer"
                >
                  {t('ap.switchToPilot')}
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
                  <span>{t('ap.exportHtmlBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchAppMode('studio')}
                  className="w-full min-h-[44px] px-4 py-2 text-xs font-medium text-zinc-600 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl transition-colors cursor-pointer"
                >
                  {t('ap.switchToStudio')}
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
              <span>{t('ap.resetDefaults')}</span>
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
                {t('ap.roomsTitle')}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {t('ap.roomsSubtitle')}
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
              {t('ap.backupTitle')}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {t('ap.backupSubtitle')}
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
                setBackupFeedback({ ok: true, text: t('ap.backupDownloaded') });
              }}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{t('ap.export')}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>{t('ap.import')}</span>
            </button>
          </div>
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
            <div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('ap.singleRemoteTitle')}</div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t('ap.singleRemoteSubtitle')}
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
              aria-label={t('ap.exportRemote')}
              className="w-full min-h-[42px] px-3 py-2 text-xs border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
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
                <span>{t('ap.exportRemote')}</span>
              </button>
              <button
                type="button"
                onClick={() => remoteFileInputRef.current?.click()}
                className="min-h-[42px] px-3 py-2 text-xs font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>{t('ap.importRemote')}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onOpenDatabaseBrowser()}
              className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>{t('ap.downloadOnlineDb')}</span>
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
                {t('ap.webRemoteTitle')}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {t('ap.webRemoteSubtitle')}
              </p>
            </div>
            <Globe className="w-4 h-4 text-orange-600 shrink-0 mt-1" />
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
              {t('ap.webRemoteFormatLabel')}
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setWebRemoteFormat('html')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  webRemoteFormat === 'html'
                    ? 'border-orange-600 bg-orange-50/70 dark:bg-orange-950/30'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('ap.webRemoteFormatHtml')}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                  {t('ap.webRemoteFormatHtmlHint')}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setWebRemoteFormat('json')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  webRemoteFormat === 'json'
                    ? 'border-orange-600 bg-orange-50/70 dark:bg-orange-950/30'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('ap.webRemoteFormatJson')}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                  {t('ap.webRemoteFormatJsonHint')}
                </div>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
            <div className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
              {t('ap.webRemoteScopeLabel')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setWebRemoteScope('all')}
                className={`min-h-[36px] px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                  webRemoteScope === 'all'
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                {t('ap.webRemoteScopeAll', { count: devices.length })}
              </button>
              <button
                type="button"
                onClick={() => setWebRemoteScope('selected')}
                className={`min-h-[36px] px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                  webRemoteScope === 'selected'
                    ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                }`}
              >
                {t('ap.webRemoteScopeSelected', { count: selectedValidWebDevices.length })}
              </button>
            </div>

            {webRemoteScope === 'selected' && (
              <div className="max-h-44 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950">
                {devices.map((dev) => {
                  const checked = selectedWebIds.includes(dev.id);
                  const btnCount = dev.buttons.filter((b) => b.role !== 'spacer').length;
                  return (
                    <label
                      key={dev.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-zinc-100/80 dark:hover:bg-zinc-900"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWebDevice(dev.id)}
                          className="w-3.5 h-3.5 accent-orange-600 shrink-0"
                        />
                        <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                          {dev.name}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                        {dev.brand} · {t('ap.webRemoteButtonsCount', { count: btnCount })}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {webRemoteFormat === 'html' && (
              <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                <span className="text-xs text-zinc-700 dark:text-zinc-300">
                  {t('ap.webRemoteIncludeMacros')} ({macros.length})
                </span>
                <input
                  type="checkbox"
                  checked={includeMacrosInHtml}
                  onChange={(e) => setIncludeMacrosInHtml(e.target.checked)}
                  className="w-4 h-4 accent-orange-600 shrink-0"
                />
              </label>
            )}
          </div>

          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1 text-[11px] font-mono text-zinc-700 dark:text-zinc-300">
            <div>{t('ap.webRemoteEstimatedSize', { size: formatKb(estimatedWebBytes) })}</div>
            {espInfo?.fsTotalBytes ? (
              <div>
                {t('ap.webRemoteFsStatus', {
                  used: Math.round((espInfo.fsUsedBytes ?? 0) / 1024),
                  total: Math.round(espInfo.fsTotalBytes / 1024),
                })}
              </div>
            ) : null}
            {espInfo?.hasPilotHtml ? (
              <div className="text-emerald-700 dark:text-emerald-400">
                {t('ap.webRemoteCurrentHtml', { size: formatKb(espInfo.pilotHtmlBytes ?? 0) })}
              </div>
            ) : null}
            {espInfo?.hasRemotesJson ? (
              <div className="text-emerald-700 dark:text-emerald-400">
                {t('ap.webRemoteCurrentJson', { size: formatKb(espInfo.remotesJsonBytes ?? 0) })}
              </div>
            ) : null}
          </div>

          {connection.mode === 'preview' && (
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {t('ap.webRemotePreviewWarning')}
            </div>
          )}

          {estimatedWebBytes > 200 * 1024 && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-900 dark:text-amber-300 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{t('ap.webRemoteSizeWarning')}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={webRemoteBusy !== 'none' || targetWebDevices.length === 0}
              onClick={handleUploadWebRemote}
              className="flex-1 min-h-[42px] px-3 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:opacity-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>
                {webRemoteBusy === 'upload' ? t('ap.webRemoteUploading') : t('ap.webRemoteUploadBtn')}
              </span>
            </button>
            <button
              type="button"
              disabled={webRemoteBusy !== 'none'}
              onClick={handleClearWebRemote}
              className="min-h-[42px] px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-50 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {webRemoteBusy === 'clear' ? t('ap.webRemoteClearing') : t('ap.webRemoteClearBtn')}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={`${espBaseUrl}/pilot`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg flex items-center justify-center gap-1.5"
            >
              <span>{t('ap.webRemoteOpenPilot')}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={`${espBaseUrl}/config`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg flex items-center justify-center gap-1.5"
            >
              <span>{t('ap.webRemoteOpenConfig')}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
            {t('ap.webRemoteFlashHint')}
          </p>

          {webRemoteFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                webRemoteFeedback.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
              }`}
            >
              {webRemoteFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700 dark:text-red-400" />
              )}
              <span>{webRemoteFeedback.text}</span>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('ap.dbTitle')}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {t('ap.dbSubtitle')}
              </p>
            </div>
            <Database className="w-4 h-4 text-orange-600 shrink-0 mt-1" />
          </div>

          <div className="space-y-2">
            {irDatabases.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-1">
                {t('ap.dbEmpty')}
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
                      {t('ap.dbOpen')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeIrDatabases(irDatabases.filter((x) => x.id !== src.id))}
                      aria-label={`${t('app.delete')} ${src.name}`}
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
              placeholder={t('ap.dbNamePlaceholder')}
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
                <span>{t('ap.dbAdd')}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeIrDatabases(DEFAULT_IR_DATABASES)}
                title={t('ap.dbDefaults')}
                className="min-h-[38px] px-3 text-xs font-medium text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                {t('ap.dbDefaults')}
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {t('ap.prefsTitle')}
          </h2>

          {/* Language selector (v0.1.2) */}
          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span>{t('ap.langTitle')}</span>
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t('ap.langSubtitle', { version: `v${APP_VERSION}` })}
                </div>
              </div>
              <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md shrink-0">
                v{APP_VERSION}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {languages.map((item) => {
                const selected = lang === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLang(item.code)}
                    className={`min-h-[38px] px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {item.nativeName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* App update checker (GitHub Releases) */}
          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('ap.updateTitle')}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {t('ap.updateSubtitle', { version: `v${APP_VERSION}` })}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCheckUpdate}
                disabled={checkingUpdate}
                className="shrink-0 min-h-[34px] px-3 py-1.5 text-[11px] font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white rounded-lg flex items-center gap-1.5 disabled:opacity-60 cursor-pointer transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                <span>{checkingUpdate ? t('ap.updateChecking') : t('ap.updateCheck')}</span>
              </button>
            </div>

            {updateResult && updateResult.status === 'update_available' && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t('ap.updateAvailable', { version: updateResult.tagName })}</span>
                </div>
                {updateResult.body && (
                  <p className="text-[11px] text-emerald-800/90 dark:text-emerald-300/90 whitespace-pre-line line-clamp-4">
                    {updateResult.body}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {updateResult.apkUrl && (
                    <a
                      href={updateResult.apkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('ap.updateDownloadApk')}</span>
                    </a>
                  )}
                  <a
                    href={updateResult.releaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[34px] px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-[11px] font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t('ap.updateOpenRelease')}</span>
                  </a>
                </div>
              </div>
            )}

            {updateResult && updateResult.status === 'up_to_date' && (
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t('ap.updateUpToDate', { version: `v${APP_VERSION}` })}</span>
              </div>
            )}

            {updateResult &&
              (updateResult.status === 'no_release' ||
                updateResult.status === 'rate_limited' ||
                updateResult.status === 'error') && (
                <div className="text-[11px] text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {updateResult.status === 'no_release'
                        ? t('ap.updateNoRelease')
                        : updateResult.status === 'rate_limited'
                        ? t('ap.updateRateLimited')
                        : t('ap.updateError')}
                    </span>
                  </span>
                  <a
                    href={RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2 inline-flex items-center gap-1"
                  >
                    <span>{t('ap.updateOpenRelease')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
          </div>

          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('ap.hapticsTitle')}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {t('ap.hapticsSubtitle')}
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
                    ? t('ap.hapticsSupported')
                    : t('ap.hapticsUnsupported'))}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!isHapticsSupported()) {
                    setHapticStatus(t('ap.hapticsUnsupported'));
                    return;
                  }
                  const ok = hapticTest();
                  setHapticStatus(ok ? t('ap.hapticsTriggered') : t('ap.hapticsUnsupported'));
                }}
                className="min-h-[34px] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('ap.hapticsTest')}
              </button>
            </div>
          </div>
          <div className="p-3 border border-zinc-200 dark:border-zinc-800 rounded-xl space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('ap.darkTitle')}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{t('ap.darkSubtitle')}</div>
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
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('ap.lockTitle')}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{t('ap.lockSubtitle')}</div>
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
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('ap.wakeLockTitle')}</div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isWakeLockSupported() ? t('ap.wakeLockOn') : t('ap.wakeLockOff')}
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
            <div className="font-semibold text-zinc-900 dark:text-zinc-100">{t('ap.otaTitle')}</div>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {t('ap.otaDescPrefix')} <span className="font-mono">.bin</span> {t('ap.otaDescMid')}{' '}
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
                {connection.endpointUrl.replace(/\/+$/, '')}/update
              </span>{' '}
              {t('ap.otaDescIde')}{' '}
              <span className="font-mono">{sanitizeMdnsHostname(config.mdnsHostname)}</span>).
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
