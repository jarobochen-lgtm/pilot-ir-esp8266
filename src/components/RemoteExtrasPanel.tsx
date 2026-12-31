import { useEffect, useState } from 'react';
import { Clock, ListVideo, Play, Plus, Square, Trash2, X } from 'lucide-react';
import {
  ConnectionSettings,
  EspTimerStatus,
  IRMacro,
  MacroStep,
  RemoteButton,
  RemoteDevice,
} from '../types/ir';
import { cancelEspTimer, getEspTimer, setEspTimer } from '../utils/espClient';

interface RemoteExtrasPanelProps {
  devices: RemoteDevice[];
  activeDevice: RemoteDevice;
  macros: IRMacro[];
  onSaveMacro: (macro: IRMacro) => void;
  onDeleteMacro: (id: string) => void;
  onRunMacro: (macro: IRMacro) => Promise<void>;
  runningMacroId: string | null;
  onStopMacro: () => void;
  connection: ConnectionSettings;
  apIpFallback: string;
  onResolvedEndpoint?: (url: string) => void;
}

function getButtonOptions(device: RemoteDevice): { key: string; label: string; buttonId: string; part?: 'primary' | 'secondary'; button: RemoteButton }[] {
  const out: { key: string; label: string; buttonId: string; part?: 'primary' | 'secondary'; button: RemoteButton }[] = [];
  for (const btn of device.buttons) {
    if (btn.role === 'spacer') continue;
    if (btn.role === 'dual' && btn.secondarySignal) {
      out.push({
        key: `${btn.id}::primary`,
        label: `${btn.label} (${btn.primaryLabel || '+'})`,
        buttonId: btn.id,
        part: 'primary',
        button: btn,
      });
      out.push({
        key: `${btn.id}::secondary`,
        label: `${btn.label} (${btn.secondaryLabel || '-'})`,
        buttonId: btn.id,
        part: 'secondary',
        button: btn,
      });
    } else {
      out.push({
        key: btn.id,
        label: btn.label,
        buttonId: btn.id,
        button: btn,
      });
    }
  }
  return out;
}

function formatRemaining(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function RemoteExtrasPanel({
  devices,
  activeDevice,
  macros,
  onSaveMacro,
  onDeleteMacro,
  onRunMacro,
  runningMacroId,
  onStopMacro,
  connection,
  apIpFallback,
  onResolvedEndpoint,
}: RemoteExtrasPanelProps) {
  const [openTab, setOpenTab] = useState<'none' | 'macros' | 'timer'>('none');

  // Macro builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [macroName, setMacroName] = useState('');
  const [steps, setSteps] = useState<MacroStep[]>([]);
  const [stepDeviceId, setStepDeviceId] = useState(activeDevice.id);
  const stepDevice = devices.find((d) => d.id === stepDeviceId) ?? activeDevice;
  const stepOptions = getButtonOptions(stepDevice);
  const [stepBtnKey, setStepBtnKey] = useState(stepOptions[0]?.key ?? '');
  const [stepDelayMs, setStepDelayMs] = useState(700);

  // Timer state
  const [timerStatus, setTimerStatus] = useState<EspTimerStatus>({ active: false, remainingSec: 0 });
  const [timerBusy, setTimerBusy] = useState(false);
  const [timerMsg, setTimerMsg] = useState<string | null>(null);
  const activeOpts = getButtonOptions(activeDevice);
  const defaultPowerKey =
    activeOpts.find((o) => o.button.role === 'power')?.key ?? activeOpts[0]?.key ?? '';
  const [timerTargetKey, setTimerTargetKey] = useState(defaultPowerKey);
  const [customMinutes, setCustomMinutes] = useState(30);

  useEffect(() => {
    setTimerTargetKey(defaultPowerKey);
  }, [activeDevice.id, defaultPowerKey]);

  useEffect(() => {
    if (!stepOptions.some((o) => o.key === stepBtnKey)) {
      setStepBtnKey(stepOptions[0]?.key ?? '');
    }
  }, [stepDeviceId, stepOptions, stepBtnKey]);

  useEffect(() => {
    if (openTab !== 'timer' || connection.mode !== 'hardware') return;
    let cancelled = false;
    getEspTimer(connection, apIpFallback).then((res) => {
      if (cancelled) return;
      if (res.resolvedUrl) onResolvedEndpoint?.(res.resolvedUrl);
      if (res.ok && res.status) {
        setTimerStatus(res.status);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [openTab, connection, apIpFallback, onResolvedEndpoint]);

  useEffect(() => {
    if (!timerStatus.active) return;
    const t = window.setInterval(() => {
      setTimerStatus((prev) => {
        if (!prev.active) return prev;
        if (prev.remainingSec <= 1) {
          return { active: false, remainingSec: 0 };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerStatus.active]);

  const handleAddStep = () => {
    const picked = stepOptions.find((o) => o.key === stepBtnKey);
    if (!picked) return;
    setSteps((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        deviceId: stepDevice.id,
        buttonId: picked.buttonId,
        part: picked.part,
        delayAfterMs: Math.max(150, Number(stepDelayMs) || 700),
      },
    ]);
  };

  const handleSaveNewMacro = (e: React.FormEvent) => {
    e.preventDefault();
    if (!macroName.trim() || steps.length === 0) return;
    onSaveMacro({
      id: `mac-${Date.now()}`,
      name: macroName.trim(),
      steps,
    });
    setMacroName('');
    setSteps([]);
    setShowBuilder(false);
  };

  const handleStartTimer = async (minutes: number) => {
    const opt = activeOpts.find((o) => o.key === timerTargetKey);
    if (!opt) return;
    const signal =
      opt.part === 'secondary' && opt.button.secondarySignal
        ? opt.button.secondarySignal
        : opt.button.signal;
    const label = `${activeDevice.name}: ${opt.label}`;
    setTimerBusy(true);
    setTimerMsg(null);
    const res = await setEspTimer(
      connection,
      Math.max(1, Math.round(minutes)) * 60,
      label,
      signal,
      apIpFallback
    );
    setTimerBusy(false);
    if (res.resolvedUrl) onResolvedEndpoint?.(res.resolvedUrl);
    if (res.ok && res.status) {
      setTimerStatus(res.status);
      setTimerMsg(
        connection.mode === 'hardware'
          ? `Ustawiono w ESP8266 (${minutes} min) — zadziała nawet po zamknięciu aplikacji.`
          : `Podgląd timera uruchomiony (${minutes} min).`
      );
    } else {
      setTimerMsg(res.error ?? 'Nie udało się ustawić timera w ESP8266.');
    }
  };

  const handleCancelTimer = async () => {
    setTimerBusy(true);
    const res = await cancelEspTimer(connection, apIpFallback);
    setTimerBusy(false);
    if (res.resolvedUrl) onResolvedEndpoint?.(res.resolvedUrl);
    setTimerStatus({ active: false, remainingSec: 0 });
    setTimerMsg('Anulowano timer.');
  };

  const describeStep = (step: MacroStep): string => {
    const dev = devices.find((d) => d.id === step.deviceId);
    const btn = dev?.buttons.find((b) => b.id === step.buttonId);
    if (!dev || !btn) return 'Usunięty przycisk';
    const partLbl =
      btn.role === 'dual'
        ? ` (${step.part === 'secondary' ? btn.secondaryLabel || '-' : btn.primaryLabel || '+'})`
        : '';
    return `${dev.name} · ${btn.label}${partLbl}`;
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setOpenTab((prev) => (prev === 'macros' ? 'none' : 'macros'))}
          className={`min-h-[42px] px-3 py-2 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            openTab === 'macros'
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
          }`}
        >
          <ListVideo className="w-4 h-4 shrink-0" />
          <span>Makra ({macros.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setOpenTab((prev) => (prev === 'timer' ? 'none' : 'timer'))}
          className={`min-h-[42px] px-3 py-2 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            openTab === 'timer' || timerStatus.active
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>
            {timerStatus.active ? `Timer ${formatRemaining(timerStatus.remainingSec)}` : 'Timer uśpienia'}
          </span>
        </button>
      </div>

      {openTab === 'macros' && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-900">
              Makra (sekwencje kliknięć)
            </h3>
            <button
              type="button"
              onClick={() => setShowBuilder((v) => !v)}
              className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg flex items-center gap-1 cursor-pointer"
            >
              {showBuilder ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showBuilder ? 'Zamknij' : 'Nowe makro'}</span>
            </button>
          </div>

          {showBuilder && (
            <form onSubmit={handleSaveNewMacro} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
              <input
                type="text"
                required
                placeholder="Nazwa (np. Wieczór z muzyką)"
                value={macroName}
                onChange={(e) => setMacroName(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-orange-600"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={stepDeviceId}
                  onChange={(e) => setStepDeviceId(e.target.value)}
                  className="min-h-[38px] px-2.5 text-xs bg-white border border-zinc-300 rounded-lg"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  value={stepBtnKey}
                  onChange={(e) => setStepBtnKey(e.target.value)}
                  className="min-h-[38px] px-2.5 text-xs bg-white border border-zinc-300 rounded-lg"
                >
                  {stepOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-zinc-600 whitespace-nowrap">Przerwa (ms):</label>
                <input
                  type="number"
                  min={150}
                  max={10000}
                  step={50}
                  value={stepDelayMs}
                  onChange={(e) => setStepDelayMs(Number(e.target.value) || 700)}
                  className="w-24 min-h-[36px] px-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleAddStep}
                  className="flex-1 min-h-[36px] px-3 text-xs font-semibold text-zinc-900 bg-zinc-200 hover:bg-zinc-300 rounded-lg cursor-pointer"
                >
                  + Dodaj krok
                </button>
              </div>

              {steps.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {steps.map((st, idx) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-[11px]"
                    >
                      <span className="truncate text-zinc-800">
                        {idx + 1}. {describeStep(st)}{' '}
                        <span className="text-zinc-400 font-mono">({st.delayAfterMs} ms)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSteps((prev) => prev.filter((x) => x.id !== st.id))}
                        aria-label="Usuń krok"
                        className="text-zinc-400 hover:text-red-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={!macroName.trim() || steps.length === 0}
                className="w-full min-h-[40px] text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-45 rounded-lg cursor-pointer"
              >
                Zapisz makro ({steps.length} {steps.length === 1 ? 'krok' : 'kroków'})
              </button>
            </form>
          )}

          {macros.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Brak zapisanych makr. Dodaj sekwencję, aby jednym kliknięciem wykonać kilka komend IR po kolei.
            </p>
          ) : (
            <div className="space-y-2">
              {macros.map((macro) => {
                const isRunning = runningMacroId === macro.id;
                return (
                  <div
                    key={macro.id}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-900 truncate">{macro.name}</div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {macro.steps.length} {macro.steps.length === 1 ? 'krok' : 'kroków'}
                      </div>
                    </div>
                    {isRunning ? (
                      <button
                        type="button"
                        onClick={onStopMacro}
                        className="min-h-[34px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Square className="w-3 h-3" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!!runningMacroId}
                        onClick={() => onRunMacro(macro)}
                        className="min-h-[34px] px-3 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Play className="w-3 h-3" />
                        <span>Uruchom</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteMacro(macro.id)}
                      aria-label={`Usuń makro ${macro.name}`}
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center text-zinc-400 hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {openTab === 'timer' && (
        <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-zinc-900">
              Timer uśpienia na ESP8266
            </h3>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Odliczanie działa w samej płytce ESP8266 — zadziała nawet po zamknięciu telefonu.
            </p>
          </div>

          {timerStatus.active ? (
            <div className="p-3.5 rounded-xl bg-zinc-900 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-2xl font-semibold tabular-nums">
                  {formatRemaining(timerStatus.remainingSec)}
                </div>
                <div className="text-[11px] text-zinc-300 truncate">
                  {timerStatus.label || 'Zaplanowana komenda IR'}
                </div>
              </div>
              <button
                type="button"
                disabled={timerBusy}
                onClick={handleCancelTimer}
                className="min-h-[38px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer shrink-0"
              >
                Anuluj
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                  Przycisk do wysłania po odliczaniu
                </label>
                <select
                  value={timerTargetKey}
                  onChange={(e) => setTimerTargetKey(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 text-xs bg-white border border-zinc-300 rounded-lg"
                >
                  {activeOpts.map((o) => (
                    <option key={o.key} value={o.key}>
                      {activeDevice.name} · {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[15, 30, 60, 90].map((min) => (
                  <button
                    key={min}
                    type="button"
                    disabled={timerBusy}
                    onClick={() => handleStartTimer(min)}
                    className="min-h-[38px] text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                  >
                    {min} min
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Number(e.target.value) || 30)}
                  className="w-24 min-h-[38px] px-2.5 text-xs font-mono border border-zinc-300 rounded-lg"
                />
                <span className="text-xs text-zinc-500">min</span>
                <button
                  type="button"
                  disabled={timerBusy}
                  onClick={() => handleStartTimer(customMinutes)}
                  className="flex-1 min-h-[38px] text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                >
                  Ustaw timer
                </button>
              </div>
            </>
          )}

          {timerMsg && <p className="text-[11px] text-zinc-600">{timerMsg}</p>}
        </div>
      )}
    </div>
  );
}
