import { useState } from 'react';
import {
  Check,
  Pencil,
  RotateCcw,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  APConfig,
  ConnectionSettings,
  RemoteButton,
  RemoteDevice,
  TransmissionEntry,
} from '../types/ir';
import { RemoteButtonGrid } from './RemoteButtonGrid';
import { TranslationKey, useI18n } from '../i18n';

const AC_MODE_KEYS: Record<NonNullable<RemoteDevice['acState']>['mode'], TranslationKey> = {
  Chłodzenie: 'ac.mode.cool',
  Grzanie: 'ac.mode.heat',
  Osuszanie: 'ac.mode.dry',
  Wentylator: 'ac.mode.fan',
  Auto: 'ac.mode.auto',
};

const AC_FAN_KEYS: Record<NonNullable<RemoteDevice['acState']>['fan'], TranslationKey> = {
  Auto: 'ac.fan.auto',
  Niski: 'ac.fan.low',
  Średni: 'ac.fan.medium',
  Wysoki: 'ac.fan.high',
};

interface SimulatorViewProps {
  devices: RemoteDevice[];
  activeDeviceId: string;
  onSelectDevice: (id: string) => void;
  onSendButton: (device: RemoteDevice, button: RemoteButton) => Promise<void>;
  onUpdateAcState: (deviceId: string, patch: Partial<NonNullable<RemoteDevice['acState']>>) => void;
  onUpdateButton: (deviceId: string, button: RemoteButton) => void;
  onAddButton: (deviceId: string, button: RemoteButton) => void;
  onDeleteButton: (deviceId: string, buttonId: string) => void;
  onReorderButtons: (deviceId: string, fromIndex: number, toIndex: number) => void;
  apConfig: APConfig;
  connection: ConnectionSettings;
  logs: TransmissionEntry[];
}

type SimStage = 'home' | 'splash' | 'app';
type SimMaskShape = 'circle' | 'squircle' | 'teardrop';
type SimDisplayMode = 'standalone' | 'browser';
type SimNetworkMode = 'ap_offline' | 'online';

export function SimulatorView({
  devices,
  activeDeviceId,
  onSelectDevice,
  onSendButton,
  onUpdateAcState,
  onUpdateButton,
  onAddButton,
  onDeleteButton,
  onReorderButtons,
  apConfig,
  connection,
  logs,
}: SimulatorViewProps) {
  const { t } = useI18n();
  const [stage, setStage] = useState<SimStage>('app');
  const [maskShape, setMaskShape] = useState<SimMaskShape>('squircle');
  const [displayMode, setDisplayMode] = useState<SimDisplayMode>('standalone');
  const [networkMode, setNetworkMode] = useState<SimNetworkMode>('ap_offline');
  const [deviceSize, setDeviceSize] = useState<'compact' | 'standard'>('standard');
  const [editMode, setEditMode] = useState(false);
  const [txPulse, setTxPulse] = useState(false);

  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? devices[0];
  const [selectedButtonId, setSelectedButtonId] = useState<string>(
    activeDevice?.buttons[0]?.id ?? ''
  );

  const handleLaunchPwa = () => {
    setStage('splash');
    window.setTimeout(() => {
      setStage('app');
    }, 550);
  };

  const handleSimPress = async (btn: RemoteButton) => {
    if (!activeDevice) return;
    setSelectedButtonId(btn.id);
    setTxPulse(true);
    window.setTimeout(() => setTxPulse(false), 180);

    if (activeDevice.category === 'ac' && activeDevice.acState) {
      const ac = activeDevice.acState;
      if (btn.role === 'power') onUpdateAcState(activeDevice.id, { power: !ac.power });
      if (btn.role === 'temp_up')
        onUpdateAcState(activeDevice.id, { temp: Math.min(30, ac.temp + 1) });
      if (btn.role === 'temp_down')
        onUpdateAcState(activeDevice.id, { temp: Math.max(16, ac.temp - 1) });
      if (btn.role === 'mode') {
        const modes: NonNullable<RemoteDevice['acState']>['mode'][] = [
          'Chłodzenie',
          'Grzanie',
          'Osuszanie',
          'Wentylator',
          'Auto',
        ];
        onUpdateAcState(activeDevice.id, {
          mode: modes[(modes.indexOf(ac.mode) + 1) % modes.length],
        });
      }
      if (btn.role === 'fan') {
        const fans: NonNullable<RemoteDevice['acState']>['fan'][] = [
          'Auto',
          'Niski',
          'Średni',
          'Wysoki',
        ];
        onUpdateAcState(activeDevice.id, {
          fan: fans[(fans.indexOf(ac.fan) + 1) % fans.length],
        });
      }
      if (btn.role === 'swing') onUpdateAcState(activeDevice.id, { swing: !ac.swing });
    }

    await onSendButton(activeDevice, btn);
  };

  const maskRadiusClass =
    maskShape === 'circle'
      ? 'rounded-full'
      : maskShape === 'teardrop'
        ? 'rounded-tl-full rounded-tr-full rounded-bl-full rounded-br-xl'
        : 'rounded-2xl';

  const phoneWidthClass = deviceSize === 'compact' ? 'w-[334px]' : 'w-[374px]';
  const phoneHeightClass = deviceSize === 'compact' ? 'h-[650px]' : 'h-[720px]';

  const lastLog = logs[0] ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Lewa kolumna: Symulator telefonu Android */}
      <section className="lg:col-span-6 flex flex-col items-center">
        <div
          className={`${phoneWidthClass} ${phoneHeightClass} max-w-full bg-zinc-950 rounded-[44px] p-3 border-[3px] border-zinc-800 shadow-2xl flex flex-col`}
        >
          {/* Ekran telefonu */}
          <div className="flex-1 bg-[#F4F5F7] rounded-[34px] overflow-hidden flex flex-col relative">
            {/* Pasek statusu Androida */}
            <div
              className={`h-8 px-5 flex items-center justify-between text-[11px] font-medium shrink-0 ${
                stage === 'home' || displayMode === 'standalone'
                  ? 'bg-zinc-900 text-zinc-100'
                  : 'bg-zinc-100 text-zinc-800 border-b border-zinc-200'
              }`}
            >
              <span className="font-mono tabular-nums">21:34</span>
              <div className="w-16 h-4 rounded-full bg-black/80" aria-hidden="true" />
              <div className="flex items-center gap-1.5">
                {networkMode === 'ap_offline' ? (
                  <Wifi className="w-3.5 h-3.5 text-orange-400" />
                ) : (
                  <Wifi className="w-3.5 h-3.5" />
                )}
                <span className="font-mono tabular-nums">92%</span>
              </div>
            </div>

            {/* Pasek adresu Chrome (widoczny tylko w trybie przeglądarki) */}
            {stage === 'app' && displayMode === 'browser' && (
              <div className="px-3 py-2 bg-white border-b border-zinc-200 flex items-center gap-2 shrink-0">
                <div className="flex-1 bg-zinc-100 rounded-full px-3 py-1 text-[11px] font-mono text-zinc-600 truncate">
                  {connection.endpointUrl.replace(/^https?:\/\//, '')}
                </div>
                <span className="text-[11px] font-semibold text-zinc-500">⋮</span>
              </div>
            )}

            {/* Widok 1: Ekran główny Androida z ikoną PWA */}
            {stage === 'home' && (
              <div className="flex-1 bg-gradient-to-b from-zinc-900 via-zinc-900 to-zinc-800 text-white p-6 flex flex-col justify-between">
                <div className="pt-4">
                  <div className="font-display text-3xl font-semibold tabular-nums">21:34</div>
                  <div className="text-xs text-zinc-400 mt-1">
                    {networkMode === 'ap_offline'
                      ? t('sim.wifiOffline', { ssid: apConfig.apSsid })
                      : t('sim.wifiOnline')}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-4 my-auto">
                  <button
                    type="button"
                    onClick={handleLaunchPwa}
                    className="flex flex-col items-center gap-2 group cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-500 rounded-xl p-1"
                  >
                    <img
                      src="/pwa-maskable-512x512.png"
                      alt={t('sim.iconAlt')}
                      className={`w-14 h-14 object-cover shadow-md transition-transform group-hover:scale-105 group-active:scale-95 ${maskRadiusClass}`}
                    />
                    <span className="text-[11px] font-medium text-zinc-100 whitespace-nowrap">
                      {t('app.brandStudio')}
                    </span>
                  </button>

                  {[t('sim.homeSettings'), t('sim.homeWifi'), t('sim.homeChrome')].map((appName) => (
                    <div key={appName} className="flex flex-col items-center gap-2 opacity-40">
                      <div className={`w-14 h-14 bg-zinc-700 ${maskRadiusClass}`} />
                      <span className="text-[11px] text-zinc-300">{appName}</span>
                    </div>
                  ))}
                </div>

                <div className="text-center text-[11px] text-zinc-400 pb-2">
                  {t('sim.tapHintPrefix')} <strong>{t('app.brandStudio')}</strong>
                  {t('sim.tapHintSuffix')}
                </div>
              </div>
            )}

            {/* Widok 2: Ekran powitalny (Splash Screen PWA) */}
            {stage === 'splash' && (
              <div className="flex-1 bg-[#F4F5F7] flex flex-col items-center justify-center gap-4">
                <img
                  src="/pwa-192x192.png"
                  alt="IR Studio Splash"
                  className="w-20 h-20 rounded-2xl shadow-sm"
                />
                <span className="font-display text-lg font-semibold text-zinc-900">IR Studio</span>
              </div>
            )}

            {/* Widok 3: Uruchomiona aplikacja PWA (interaktywny i edytowalny pilot mobilny) */}
            {stage === 'app' && activeDevice && (
              <div className="flex-1 flex flex-col overflow-hidden bg-[#F4F5F7]">
                {/* Nagłówek PWA z przyciskiem edycji układu */}
                <div className="bg-white border-b border-zinc-200 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
                  <span className="font-display text-sm font-bold text-zinc-900">IR Studio</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditMode((v) => !v)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                        editMode
                          ? 'bg-orange-600 text-white'
                          : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200'
                      }`}
                    >
                      {editMode ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Pencil className="w-3 h-3" />
                      )}
                      <span>{editMode ? t('app.done') : t('app.edit')}</span>
                    </button>
                    <span
                      className={`w-2.5 h-2.5 rounded-full transition-colors ${
                        txPulse ? 'bg-orange-600' : 'bg-zinc-300'
                      }`}
                    />
                  </div>
                </div>

                {/* Baner trybu offline (gdy telefon wpięty do AP ESP8266 bez internetu) */}
                {networkMode === 'ap_offline' && (
                  <div className="bg-zinc-900 text-zinc-100 px-3.5 py-1.5 text-[11px] flex items-center gap-2 shrink-0">
                    <WifiOff className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span className="truncate">
                      {t('sim.offlineBanner', { ssid: apConfig.apSsid })}
                    </span>
                  </div>
                )}

                {/* Wybór urządzenia */}
                <div className="px-3.5 pt-2.5 pb-2 flex gap-1.5 overflow-x-auto shrink-0">
                  {devices.map((dev) => {
                    const active = dev.id === activeDevice.id;
                    return (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => {
                          onSelectDevice(dev.id);
                          setSelectedButtonId(dev.buttons[0]?.id ?? '');
                        }}
                        className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-zinc-900 text-white'
                            : 'bg-white text-zinc-700 border border-zinc-200'
                        }`}
                      >
                        {dev.name}
                      </button>
                    );
                  })}
                </div>

                {/* Ciało pilota w symulatorze z pełną edycją układu */}
                <div className="flex-1 overflow-y-auto px-3 pb-3">
                  <div className="bg-zinc-900 text-white rounded-3xl p-3.5 space-y-3">
                    {activeDevice.category === 'ac' && activeDevice.acState && (
                      <div className="bg-zinc-950 rounded-2xl p-3 border border-zinc-800 flex items-baseline justify-between">
                        <span className="font-mono text-2xl font-semibold tabular-nums">
                          {activeDevice.acState.power ? `${activeDevice.acState.temp}°C` : t('ac.off')}
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {t(AC_MODE_KEYS[activeDevice.acState.mode])} · {t(AC_FAN_KEYS[activeDevice.acState.fan])}
                        </span>
                      </div>
                    )}

                    <RemoteButtonGrid
                      buttons={activeDevice.buttons}
                      editMode={editMode}
                      selectedButtonId={selectedButtonId}
                      onSelectButton={setSelectedButtonId}
                      onPressButton={handleSimPress}
                      onReorderButtons={(from, to) => onReorderButtons(activeDevice.id, from, to)}
                      onUpdateButton={(btn) => onUpdateButton(activeDevice.id, btn)}
                      onDeleteButton={(btnId) => onDeleteButton(activeDevice.id, btnId)}
                      onAddButton={(btn) => onAddButton(activeDevice.id, btn)}
                      compactText
                    />
                  </div>

                  {lastLog && !editMode && (
                    <div className="mt-2.5 px-3 py-2 bg-white border border-zinc-200 rounded-xl text-[11px] flex items-center justify-between gap-2">
                      <span className="text-zinc-700 truncate">{lastLog.buttonLabel}</span>
                      <span className="font-mono text-orange-600 shrink-0">
                        {lastLog.signal.code}
                      </span>
                    </div>
                  )}
                </div>

                {/* Pasek gestów Androida na dole */}
                <div className="h-6 bg-white border-t border-zinc-200 flex items-center justify-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setStage('home')}
                    aria-label={t('sim.homeGestureAria')}
                    className="w-24 h-1 rounded-full bg-zinc-400 hover:bg-zinc-600 cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Prawa kolumna: Panel sterowania symulatorem i parametry PWA */}
      <aside className="lg:col-span-6 space-y-6">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="pb-4 border-b border-zinc-100 flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-semibold text-zinc-900">
                {t('sim.title')}
              </h1>
              <p className="text-sm text-zinc-500 mt-1">
                {t('sim.subtitle')}
              </p>
            </div>
            <Smartphone className="w-5 h-5 text-zinc-400 shrink-0 mt-1" />
          </div>

          <div className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-zinc-600 mb-2">
                {t('sim.stageLabel')}
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setStage('home')}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    stage === 'home' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  {t('sim.stageHome')}
                </button>
                <button
                  type="button"
                  onClick={handleLaunchPwa}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors flex items-center justify-center gap-1 ${
                    stage === 'splash' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('sim.stageLaunch')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStage('app')}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    stage === 'app' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  {t('sim.stageApp')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-medium text-zinc-600 mb-2">
                  {t('sim.windowModeLabel')}
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setDisplayMode('standalone')}
                    className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      displayMode === 'standalone'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    {t('sim.modeStandalone')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayMode('browser')}
                    className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      displayMode === 'browser'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    {t('sim.modeBrowser')}
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-600 mb-2">
                  {t('sim.screenSizeLabel')}
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setDeviceSize('compact')}
                    className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      deviceSize === 'compact'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    {t('sim.sizeCompact')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeviceSize('standard')}
                    className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      deviceSize === 'standard'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    {t('sim.sizeStandard')}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-medium text-zinc-600 mb-2">
                  {t('sim.networkLabel')}
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-zinc-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setNetworkMode('ap_offline')}
                    className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      networkMode === 'ap_offline'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    {t('sim.netOffline')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNetworkMode('online')}
                    className={`min-h-[38px] px-2.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      networkMode === 'online'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    {t('sim.netOnline')}
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-600 mb-2">
                  {t('sim.maskShapeLabel')}
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 rounded-xl">
                  {(
                    [
                      ['squircle', t('sim.shapeSquircle')],
                      ['circle', t('sim.shapeCircle')],
                      ['teardrop', t('sim.shapeTeardrop')],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setMaskShape(id);
                        setStage('home');
                      }}
                      className={`min-h-[38px] px-2 text-xs font-semibold rounded-lg cursor-pointer ${
                        maskShape === id ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-zinc-900">
            {t('sim.manifestTitle')}
          </h2>
          <div className="divide-y divide-zinc-100 text-xs">
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">{t('sim.manifestShortName')}</span>
              <span className="font-mono font-medium text-zinc-900">{t('app.brandStudio')}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">{t('sim.manifestDisplay')}</span>
              <span className="font-mono text-zinc-900">standalone</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">{t('sim.manifestIcons')}</span>
              <span className="font-mono text-zinc-900">192px · 512px · maskable · 180px</span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-zinc-500">{t('sim.manifestLayoutEdit')}</span>
              <span className="font-medium text-zinc-900">{t('sim.manifestLayoutEditVal')}</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
