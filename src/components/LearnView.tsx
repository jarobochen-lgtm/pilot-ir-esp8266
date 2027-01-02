import { useEffect, useState } from 'react';
import { Activity, Check, Plus, Radio } from 'lucide-react';
import {
  CapturedSignal,
  ConnectionSettings,
  IRProtocol,
  RemoteButton,
  RemoteDevice,
  RoomConfig,
} from '../types/ir';
import { pollIrLearning, resolveRoomConnection, startIrLearning } from '../utils/espClient';
import { hapticCapture } from '../utils/haptics';
import { parseProntoHex } from '../utils/irFormats';
import { useI18n } from '../i18n';

interface LearnViewProps {
  devices: RemoteDevice[];
  roomConfigs: RoomConfig[];
  connection: ConnectionSettings;
  onAssignSignal: (
    deviceId: string,
    targetButtonId: string | 'new',
    newButtonLabel: string,
    signal: { protocol: IRProtocol; code: string; bits: number; raw?: number[] }
  ) => void;
  hapticsEnabled: boolean;
}

export function LearnView({
  devices,
  roomConfigs,
  connection,
  onAssignSignal,
  hapticsEnabled,
}: LearnViewProps) {
  const { t, intlLocale } = useI18n();
  const [listening, setListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [captured, setCaptured] = useState<CapturedSignal | null>(null);

  const [targetDeviceId, setTargetDeviceId] = useState(devices[0]?.id ?? '');
  const [targetButtonId, setTargetButtonId] = useState<string>('new');
  const [newButtonLabel, setNewButtonLabel] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [prontoText, setProntoText] = useState('');
  const [prontoError, setProntoError] = useState<string | null>(null);

  const targetDevice = devices.find((d) => d.id === targetDeviceId) ?? devices[0];
  const targetConnection = resolveRoomConnection(connection, roomConfigs, targetDevice?.room);

  const rawStats = (() => {
    const raw = captured?.raw ?? [];
    if (raw.length === 0) return null;
    const totalUs = raw.reduce((sum, v) => sum + v, 0);
    const marks = raw.filter((_, idx) => idx % 2 === 0);
    const spaces = raw.filter((_, idx) => idx % 2 === 1);
    const minMark = marks.length ? Math.min(...marks) : 0;
    const maxMark = marks.length ? Math.max(...marks) : 0;
    const minSpace = spaces.length ? Math.min(...spaces) : 0;
    const maxSpace = spaces.length ? Math.max(...spaces) : 0;
    const outOfRange = raw.some((v) => v < 100 || v > 20000);
    const isShort = raw.length < 8;
    const stable = !isShort && !outOfRange && raw.length % 2 === 0;
    return {
      totalMs: (totalUs / 1000).toFixed(1),
      minMark,
      maxMark,
      minSpace,
      maxSpace,
      stable,
      badge: stable
        ? t('learn.stable')
        : isShort
          ? t('learn.shortFrame')
          : t('learn.unusualFrame'),
    };
  })();

  useEffect(() => {
    if (!listening || connection.mode !== 'hardware') return;
    let cancelled = false;
    let inFlight = false;

    const interval = window.setInterval(async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const res = await pollIrLearning(targetConnection);
        if (!cancelled && res.ok && res.data?.captured) {
          setCaptured({
            ...res.data,
            raw: Array.isArray(res.data.raw) ? res.data.raw : [],
            timestamp: new Date().toLocaleTimeString(intlLocale),
          });
          setListening(false);
          hapticCapture(hapticsEnabled);
          setStatusMessage(t('learn.captured'));
        }
      } finally {
        inFlight = false;
      }
    }, 900);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [listening, targetConnection, hapticsEnabled, intlLocale, t]);

  const handleStartListen = async () => {
    setSavedNotice(null);
    if (targetConnection.mode === 'preview') {
      setListening(false);
      setStatusMessage(t('learn.previewRequired'));
      return;
    }

    const res = await startIrLearning(targetConnection);
    if (res.ok) {
      setListening(true);
      setStatusMessage(
        t('learn.waiting', { host: targetConnection.endpointUrl.replace(/^https?:\/\//, '') })
      );
    } else {
      setListening(false);
      setStatusMessage(res.error ?? t('conn.errorGeneric'));
    }
  };

  const handleDecodePronto = () => {
    setProntoError(null);
    setSavedNotice(null);
    const parsed = parseProntoHex(prontoText);
    if (!parsed.ok) {
      setProntoError(parsed.error);
      return;
    }
    setListening(false);
    setCaptured({
      captured: true,
      protocol: parsed.signal.protocol,
      code: parsed.signal.code,
      bits: parsed.signal.bits,
      raw: parsed.signal.raw ?? [],
      timestamp: new Date().toLocaleTimeString(intlLocale),
    });
    if (!newButtonLabel.trim()) {
      setNewButtonLabel('Pronto IR');
    }
    setStatusMessage(
      t('learn.prontoDecoded', {
        pulses: parsed.signal.raw?.length ?? 0,
        freq: parsed.signal.frequencyKhz ?? 38,
      })
    );
  };

  const handleSaveToRemote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captured || !targetDevice) return;
    if (targetButtonId === 'new' && !newButtonLabel.trim()) return;

    onAssignSignal(
      targetDevice.id,
      targetButtonId,
      newButtonLabel.trim() || 'Przechwycony kod',
      {
        protocol: captured.protocol,
        code: captured.code,
        bits: captured.bits,
        raw: captured.protocol === 'RAW' || captured.bits > 64 ? captured.raw : undefined,
      }
    );

    setSavedNotice(
      t('learn.savedMsg', {
        protocol: captured.protocol,
        code: captured.code,
        device: targetDevice.name,
      })
    );
    setNewButtonLabel('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-6 min-w-0">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100 dark:border-zinc-800">
            <div>
              <h1 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                {t('learn.title')}
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {t('learn.subtitle')}
              </p>
            </div>
            <button
              type="button"
              onClick={listening ? () => setListening(false) : handleStartListen}
              className={`min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-xl flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                listening
                  ? 'bg-orange-600 text-white hover:bg-orange-700'
                  : 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>{listening ? t('learn.stopListen') : t('learn.startListen')}</span>
            </button>
          </div>

          <div className="mt-5 p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-700 dark:text-zinc-300">
            {statusMessage || t('learn.initialStatus')}
          </div>

          {/* Import Pronto HEX */}
          <div className="mt-5 pt-5 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
            <label
              htmlFor="pronto-hex-input"
              className="block text-xs font-medium text-zinc-600 dark:text-zinc-300"
            >
              {t('learn.prontoLabel')}
            </label>
            <textarea
              id="pronto-hex-input"
              rows={2}
              value={prontoText}
              onChange={(e) => {
                setProntoText(e.target.value);
                setProntoError(null);
              }}
              placeholder="0000 006D 0022 0002 0157 00AC ..."
              className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={!prontoText.trim()}
                onClick={handleDecodePronto}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-zinc-900 dark:bg-orange-600 hover:bg-zinc-800 dark:hover:bg-orange-500 disabled:opacity-45 rounded-xl cursor-pointer"
              >
                {t('learn.decodePronto')}
              </button>
              {prontoError && (
                <span className="text-xs text-red-600 dark:text-red-400">{prontoError}</span>
              )}
            </div>
          </div>
        </div>

        {/* Wizualizacja przechwyconej ramki */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t('learn.analyzerTitle')}
            </h2>
            {rawStats && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                  rawStats.stable
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                {rawStats.badge}
              </span>
            )}
          </div>

          {captured ? (
            <div className="space-y-5 min-w-0">
              <div className="space-y-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('learn.hexCode')}</div>
                  <div className="font-mono text-base sm:text-lg font-semibold text-orange-600 mt-0.5 break-all">
                    {captured.code}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 min-w-0">
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('learn.protocol')}</div>
                    <div className="font-mono text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5 break-words">
                      {captured.protocol}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('learn.length')}</div>
                    <div className="font-mono text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5 tabular-nums">
                      {t('learn.bitsUnit', { bits: captured.bits })}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('learn.captureTime')}</div>
                    <div className="font-mono text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 mt-1 tabular-nums">
                      {captured.timestamp}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                  <span>{t('learn.waveformTitle')}</span>
                  <span className="font-mono tabular-nums">
                    {t('learn.samplesCount', { count: captured.raw.length })}
                  </span>
                </div>
                <div className="bg-zinc-950 rounded-xl p-4 overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${Math.max(captured.raw.length * 10, 300)} 76`}
                    className="w-full h-20 min-w-[320px]"
                    role="img"
                    aria-label={t('learn.waveformAria')}
                  >
                    {captured.raw.map((val, idx) => {
                      const isMark = idx % 2 === 0;
                      const height = Math.min(58, Math.max(8, Math.round(val / 80)));
                      const y = isMark ? 64 - height : 64 - Math.min(18, height / 2);
                      return (
                        <rect
                          key={idx}
                          x={idx * 10}
                          y={y}
                          width={6}
                          height={isMark ? height : 4}
                          rx={1}
                          fill={isMark ? '#ea580c' : '#3f3f46'}
                        />
                      );
                    })}
                  </svg>
                </div>

                {rawStats && (
                  <div className="grid grid-cols-3 gap-2.5 mt-3">
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{t('learn.duration')}</div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
                        {rawStats.totalMs} ms
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{t('learn.marks')}</div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-orange-600 tabular-nums mt-0.5">
                        {rawStats.minMark}–{rawStats.maxMark} µs
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{t('learn.spaces')}</div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums mt-0.5">
                        {rawStats.minSpace}–{rawStats.maxSpace} µs
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">{t('learn.rawValues')}</div>
                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 font-mono text-xs text-zinc-700 dark:text-zinc-300 break-all max-h-24 overflow-y-auto">
                  [{captured.raw.join(', ')}]
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t('learn.noFrame')}
            </div>
          )}
        </div>
      </div>

      {/* Prawa kolumna: Przypisanie kodu do przycisku */}
      <aside className="lg:col-span-5">
        <form
          onSubmit={handleSaveToRemote}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {t('learn.assignTitle')}
          </h2>

          <div>
            <label htmlFor="assign-device" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              {t('learn.targetDevice')}
            </label>
            <select
              id="assign-device"
              value={targetDevice?.id ?? ''}
              onChange={(e) => {
                setTargetDeviceId(e.target.value);
                setTargetButtonId('new');
              }}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.brand} · {d.room})
                </option>
              ))}
            </select>
            {targetDevice && (
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">
                ESP8266 dla „{targetDevice.room}”: {targetConnection.endpointUrl.replace(/^https?:\/\//, '')}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="assign-button" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              {t('learn.targetButton')}
            </label>
            <select
              id="assign-button"
              value={targetButtonId}
              onChange={(e) => setTargetButtonId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
            >
              <option value="new">{t('learn.createNewBtn')}</option>
              {targetDevice?.buttons
                .filter(
                  (b: RemoteButton) =>
                    b.role !== 'spacer' &&
                    b.role !== 'macro' &&
                    b.role !== 'timer' &&
                    b.role !== 'timer_cancel'
                )
                .flatMap((b: RemoteButton) => {
                  if (b.role === 'dual') {
                    return [
                      <option key={`${b.id}::primary`} value={`${b.id}::primary`}>
                        {t('learn.overwrite')}: {b.label} ({b.primaryLabel || '+'}) [{b.signal.code}]
                      </option>,
                      <option key={`${b.id}::secondary`} value={`${b.id}::secondary`}>
                        {t('learn.overwrite')}: {b.label} ({b.secondaryLabel || '-'}) [
                        {b.secondarySignal?.code ?? '0x0'}]
                      </option>,
                    ];
                  }
                  return [
                    <option key={b.id} value={b.id}>
                      {t('learn.overwrite')}: {b.label} ({b.signal.code})
                    </option>,
                  ];
                })}
            </select>
          </div>

          {targetButtonId === 'new' && (
            <div>
              <label htmlFor="new-learned-label" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                {t('learn.newBtnLabel')}
              </label>
              <input
                id="new-learned-label"
                type="text"
                required
                placeholder={t('learn.newBtnPlaceholder')}
                value={newButtonLabel}
                onChange={(e) => setNewButtonLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={!captured}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-zinc-300 dark:disabled:bg-zinc-800 disabled:text-zinc-500 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('learn.saveBtn')}</span>
          </button>

          {savedNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>{savedNotice}</span>
            </div>
          )}
        </form>
      </aside>
    </div>
  );
}
