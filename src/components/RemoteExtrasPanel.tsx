import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Clock, ListVideo, Pencil, Pin, Play, Plus, Square, Trash2, X } from 'lucide-react';
import {
  ConnectionSettings,
  EspTimerStatus,
  IRMacro,
  MacroStep,
  RemoteButton,
  RemoteDevice,
} from '../types/ir';
import { cancelEspTimer, getEspTimer, setEspTimer } from '../utils/espClient';
import { useI18n } from '../i18n';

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
  onPinMacro?: (macro: IRMacro) => void;
  onPinTimer?: (minutes: number, targetButtonId?: string, targetPart?: 'primary' | 'secondary') => void;
  onPinTimerCancel?: () => void;
  timerSync?: { status: EspTimerStatus; seq: number } | null;
}

function getButtonOptions(device: RemoteDevice): { key: string; label: string; buttonId: string; part?: 'primary' | 'secondary'; button: RemoteButton }[] {
  const out: { key: string; label: string; buttonId: string; part?: 'primary' | 'secondary'; button: RemoteButton }[] = [];
  for (const btn of device.buttons) {
    if (
      btn.role === 'spacer' ||
      btn.role === 'macro' ||
      btn.role === 'timer' ||
      btn.role === 'timer_cancel'
    ) {
      continue;
    }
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
  onPinMacro,
  onPinTimer,
  onPinTimerCancel,
  timerSync = null,
}: RemoteExtrasPanelProps) {
  const { t, tPlural } = useI18n();
  const [openTab, setOpenTab] = useState<'none' | 'macros' | 'timer'>('none');

  // Macro builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingMacroId, setEditingMacroId] = useState<string | null>(null);
  const [confirmDeleteMacroId, setConfirmDeleteMacroId] = useState<string | null>(null);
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
    if (timerSync) {
      setTimerStatus(timerSync.status);
    }
  }, [timerSync]);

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

  const resetBuilder = () => {
    setMacroName('');
    setSteps([]);
    setEditingMacroId(null);
    setShowBuilder(false);
  };

  const handleEditMacro = (macro: IRMacro) => {
    setEditingMacroId(macro.id);
    setMacroName(macro.name);
    setSteps(macro.steps.map((s) => ({ ...s })));
    setConfirmDeleteMacroId(null);
    setShowBuilder(true);
  };

  const handleMoveStep = (index: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleSaveNewMacro = (e: React.FormEvent) => {
    e.preventDefault();
    if (!macroName.trim() || steps.length === 0) return;
    onSaveMacro({
      id: editingMacroId ?? `mac-${Date.now()}`,
      name: macroName.trim(),
      steps,
    });
    resetBuilder();
  };

  const countMacroBindings = (macroId: string): number =>
    devices.reduce(
      (sum, dev) =>
        sum + dev.buttons.filter((b) => b.role === 'macro' && b.macroId === macroId).length,
      0
    );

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
          ? t('extras.timerSetHw', { minutes })
          : t('extras.timerSetPreview', { minutes })
      );
    } else {
      setTimerMsg(res.error ?? t('extras.timerSetError'));
    }
  };

  const handleCancelTimer = async () => {
    setTimerBusy(true);
    const res = await cancelEspTimer(connection, apIpFallback);
    setTimerBusy(false);
    if (res.resolvedUrl) onResolvedEndpoint?.(res.resolvedUrl);
    setTimerStatus({ active: false, remainingSec: 0 });
    setTimerMsg(t('extras.timerCancelled'));
  };

  const describeStep = (step: MacroStep): string => {
    const dev = devices.find((d) => d.id === step.deviceId);
    const btn = dev?.buttons.find((b) => b.id === step.buttonId);
    if (!dev || !btn) return t('extras.deletedButton');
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
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
              : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
          }`}
        >
          <ListVideo className="w-4 h-4 shrink-0" />
          <span>{t('extras.macros')} ({macros.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setOpenTab((prev) => (prev === 'timer' ? 'none' : 'timer'))}
          className={`min-h-[42px] px-3 py-2 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            openTab === 'timer' || timerStatus.active
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-900 dark:border-zinc-100'
              : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>
            {timerStatus.active
              ? t('extras.timerRemaining', { time: formatRemaining(timerStatus.remainingSec) })
              : t('extras.sleepTimer')}
          </span>
        </button>
      </div>

      {openTab === 'macros' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('extras.macros')}
            </h3>
            <button
              type="button"
              onClick={() => {
                if (showBuilder) {
                  resetBuilder();
                } else {
                  setEditingMacroId(null);
                  setMacroName('');
                  setSteps([]);
                  setShowBuilder(true);
                }
              }}
              className="min-h-[34px] px-2.5 py-1 text-xs font-semibold text-zinc-800 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg flex items-center gap-1 cursor-pointer"
            >
              {showBuilder ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showBuilder ? t('app.close') : t('extras.newMacro')}</span>
            </button>
          </div>

          {showBuilder && (
            <form onSubmit={handleSaveNewMacro} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                {editingMacroId ? t('app.edit') : t('extras.newMacro')}
              </div>
              <input
                type="text"
                required
                placeholder={t('extras.macroName')}
                value={macroName}
                onChange={(e) => setMacroName(e.target.value)}
                className="w-full min-h-[40px] px-3 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:border-orange-600"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={stepDeviceId}
                  onChange={(e) => setStepDeviceId(e.target.value)}
                  className="min-h-[38px] px-2.5 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg"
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
                  className="min-h-[38px] px-2.5 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                >
                  {stepOptions.map((o) => (
                    <option key={o.key} value={o.key}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                  {t('extras.delayMs')}:
                </label>
                <input
                  type="number"
                  min={150}
                  max={10000}
                  step={50}
                  value={stepDelayMs}
                  onChange={(e) => setStepDelayMs(Number(e.target.value) || 700)}
                  className="w-24 min-h-[36px] px-2 text-xs font-mono bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleAddStep}
                  className="flex-1 min-h-[36px] px-3 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 rounded-lg cursor-pointer"
                >
                  + {t('extras.addStep')}
                </button>
              </div>

              {steps.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {steps.map((st, idx) => (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-[11px]"
                    >
                      <span className="truncate text-zinc-800 dark:text-zinc-200 min-w-0 flex-1">
                        {idx + 1}. {describeStep(st)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          min={150}
                          max={10000}
                          step={50}
                          aria-label="Przerwa w ms"
                          value={st.delayAfterMs}
                          onChange={(e) => {
                            const val = Math.max(150, Number(e.target.value) || 150);
                            setSteps((prev) =>
                              prev.map((x) => (x.id === st.id ? { ...x, delayAfterMs: val } : x))
                            );
                          }}
                          className="w-16 min-h-[26px] px-1.5 text-[10px] font-mono bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 rounded-md"
                        />
                        <span className="text-[10px] text-zinc-400">ms</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveStep(idx, -1)}
                          aria-label={t('extras.stepUpAria')}
                          className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 p-0.5 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === steps.length - 1}
                          onClick={() => handleMoveStep(idx, 1)}
                          aria-label={t('extras.stepDownAria')}
                          className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30 p-0.5 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSteps((prev) => prev.filter((x) => x.id !== st.id))}
                          aria-label={t('extras.stepDeleteAria')}
                          className="text-zinc-400 hover:text-red-600 p-0.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={!macroName.trim() || steps.length === 0}
                className="w-full min-h-[40px] text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-45 rounded-lg cursor-pointer"
              >
                {t('extras.saveMacro')} ({steps.length})
              </button>
            </form>
          )}

          {macros.length === 0 ? (
            <p className="text-xs text-zinc-500">
              {t('extras.noMacros')}
            </p>
          ) : (
            <div className="space-y-2">
              {macros.map((macro) => {
                const isRunning = runningMacroId === macro.id;
                const bindCount = countMacroBindings(macro.id);
                const confirming = confirmDeleteMacroId === macro.id;
                return (
                  <div
                    key={macro.id}
                    className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{macro.name}</div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {tPlural('plural.step', macro.steps.length)}
                          {bindCount > 0 ? ` · ${t('extras.pinnedCount', { count: bindCount })}` : ''}
                        </div>
                      </div>
                      {isRunning ? (
                        <button
                          type="button"
                          onClick={onStopMacro}
                          className="min-h-[34px] px-2.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Square className="w-3 h-3" />
                          <span>{t('extras.stop')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!!runningMacroId}
                          onClick={() => onRunMacro(macro)}
                          className="min-h-[34px] px-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 rounded-lg flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          <span>{t('extras.run')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEditMacro(macro)}
                        title={t('extras.editMacroTitle')}
                        aria-label={t('extras.editMacroAria', { name: macro.name })}
                        className="min-w-[32px] min-h-[34px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg cursor-pointer shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {onPinMacro && (
                        <button
                          type="button"
                          onClick={() => onPinMacro(macro)}
                          title={t('extras.pinMacroTitle')}
                          aria-label={t('extras.pinMacroAria', { name: macro.name })}
                          className="min-w-[32px] min-h-[34px] flex items-center justify-center text-zinc-600 hover:text-violet-700 hover:bg-violet-50 rounded-lg cursor-pointer shrink-0"
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteMacroId((prev) => (prev === macro.id ? null : macro.id))
                        }
                        aria-label={t('extras.deleteMacroAria', { name: macro.name })}
                        className="min-w-[32px] min-h-[34px] flex items-center justify-center text-zinc-400 hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {confirming && (
                      <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-red-50 border border-red-200 text-[11px]">
                        <span className="text-red-900">
                          {bindCount > 0
                            ? t('extras.deleteMacroBoundConfirm', {
                                bindings: tPlural('plural.binding', bindCount),
                              })
                            : t('extras.deleteMacroConfirm')}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteMacro(macro.id);
                              if (editingMacroId === macro.id) resetBuilder();
                              setConfirmDeleteMacroId(null);
                            }}
                            className="px-2 py-0.5 rounded-md bg-red-600 text-white font-semibold cursor-pointer"
                          >
                            {t('app.yes')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMacroId(null)}
                            className="px-2 py-0.5 rounded-md bg-white border border-zinc-300 text-zinc-700 cursor-pointer"
                          >
                            {t('app.no')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {openTab === 'timer' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('extras.sleepTimer')}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t('extras.timerActiveLabel')}
            </p>
          </div>

          {timerStatus.active ? (
            <div className="p-3.5 rounded-xl bg-zinc-900 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-2xl font-semibold tabular-nums">
                  {formatRemaining(timerStatus.remainingSec)}
                </div>
                <div className="text-[11px] text-zinc-300 truncate">
                  {timerStatus.label || t('extras.sleepTimer')}
                </div>
              </div>
              <button
                type="button"
                disabled={timerBusy}
                onClick={handleCancelTimer}
                className="min-h-[38px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer shrink-0"
              >
                {t('app.cancel')}
              </button>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  {t('extras.timerTarget')}
                </label>
                <select
                  value={timerTargetKey}
                  onChange={(e) => setTimerTargetKey(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 text-xs bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg"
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
                    className="min-h-[38px] text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg cursor-pointer"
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
                  className="w-24 min-h-[38px] px-2.5 text-xs font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                />
                <span className="text-xs text-zinc-500 dark:text-zinc-400">min</span>
                <button
                  type="button"
                  disabled={timerBusy}
                  onClick={() => handleStartTimer(customMinutes)}
                  className="flex-1 min-h-[38px] text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                >
                  {t('extras.timerStart')}
                </button>
              </div>
              {(onPinTimer || onPinTimerCancel) && (
                <div className="flex flex-wrap gap-2">
                  {onPinTimer && (
                    <button
                      type="button"
                      onClick={() => {
                        const opt = activeOpts.find((o) => o.key === timerTargetKey);
                        onPinTimer(
                          Math.max(1, Math.round(customMinutes) || 30),
                          opt?.buttonId,
                          opt?.part
                        );
                      }}
                      className="flex-1 min-h-[36px] px-2.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {t('extras.timerPinBtn')} ({Math.max(1, Math.round(customMinutes) || 30)} min)
                      </span>
                    </button>
                  )}
                  {onPinTimerCancel && (
                    <button
                      type="button"
                      onClick={() => {
                        onPinTimerCancel();
                      }}
                      className="flex-1 min-h-[36px] px-2.5 text-xs font-medium text-red-800 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('extras.timerPinCancelBtn')}</span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {timerMsg && <p className="text-[11px] text-zinc-600">{timerMsg}</p>}
        </div>
      )}
    </div>
  );
}
