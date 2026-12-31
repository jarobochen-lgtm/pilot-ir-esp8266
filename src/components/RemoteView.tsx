import { useEffect, useState } from 'react';
import { Check, Copy, Download, Pencil, Plus, Radio, RotateCcw, Smartphone, Trash2 } from 'lucide-react';
import {
  APConfig,
  AppExperienceMode,
  ButtonHeight,
  ButtonWidth,
  ConnectionSettings,
  DeviceCategory,
  DualOrientation,
  IRMacro,
  IRProtocol,
  IRSignal,
  RemoteButton,
  RemoteDevice,
  TransmissionEntry,
} from '../types/ir';
import { createPioneerButtons, SAMPLE_CAPTURED_FRAMES } from '../data/presets';
import { pollIrLearning, startIrLearning } from '../utils/espClient';
import { exportStandaloneHtml } from '../utils/espFirmware';
import { hapticCapture } from '../utils/haptics';
import { PWAInstallButton } from './PWAInstallButton';
import { RemoteButtonGrid } from './RemoteButtonGrid';
import { RemoteExtrasPanel } from './RemoteExtrasPanel';

interface RemoteViewProps {
  devices: RemoteDevice[];
  activeDeviceId: string;
  onSelectDevice: (id: string) => void;
  onAddDevice: (device: RemoteDevice) => void;
  onDeleteDevice: (id: string) => void;
  onUpdateButton: (deviceId: string, button: RemoteButton) => void;
  onAddButton: (deviceId: string, button: RemoteButton) => void;
  onDeleteButton: (deviceId: string, buttonId: string) => void;
  onReorderButtons: (deviceId: string, fromIndex: number, toIndex: number) => void;
  onUpdateAcState: (deviceId: string, patch: Partial<NonNullable<RemoteDevice['acState']>>) => void;
  onSendButton: (device: RemoteDevice, button: RemoteButton) => Promise<void>;
  connection: ConnectionSettings;
  apConfig: APConfig;
  logs: TransmissionEntry[];
  onClearLogs: () => void;
  appMode: AppExperienceMode;
  onSwitchAppMode: (mode: AppExperienceMode) => void;
  onAssignSignal: (
    deviceId: string,
    targetButtonId: string | 'new',
    newButtonLabel: string,
    signal: { protocol: IRProtocol; code: string; bits: number; raw?: number[] }
  ) => void;
  macros: IRMacro[];
  onSaveMacro: (macro: IRMacro) => void;
  onDeleteMacro: (id: string) => void;
  onRunMacro: (macro: IRMacro) => Promise<void>;
  runningMacroId: string | null;
  onStopMacro: () => void;
  onDuplicateDevice: (id: string) => void;
  onResetDevice: (id: string) => void;
  isPresetDevice: (id: string) => boolean;
  hapticsEnabled: boolean;
  onResolvedEndpoint?: (url: string) => void;
}

const PROTOCOLS: IRProtocol[] = ['NEC', 'SAMSUNG', 'SONY', 'RC5', 'RC6', 'LG', 'PANASONIC', 'PIONEER', 'JVC', 'SHARP', 'DENON', 'RAW'];

function getProtocolOptions(current?: string): IRProtocol[] {
  if (current && !PROTOCOLS.includes(current)) {
    return [current, ...PROTOCOLS];
  }
  return PROTOCOLS;
}

const AC_MODES: NonNullable<RemoteDevice['acState']>['mode'][] = [
  'Chłodzenie',
  'Grzanie',
  'Osuszanie',
  'Wentylator',
  'Auto',
];

const AC_FANS: NonNullable<RemoteDevice['acState']>['fan'][] = ['Auto', 'Niski', 'Średni', 'Wysoki'];

export function RemoteView({
  devices,
  activeDeviceId,
  onSelectDevice,
  onAddDevice,
  onDeleteDevice,
  onUpdateButton,
  onAddButton,
  onDeleteButton,
  onReorderButtons,
  onUpdateAcState,
  onSendButton,
  connection,
  apConfig,
  logs,
  onClearLogs,
  appMode,
  onSwitchAppMode,
  onAssignSignal,
  macros,
  onSaveMacro,
  onDeleteMacro,
  onRunMacro,
  runningMacroId,
  onStopMacro,
  onDuplicateDevice,
  onResetDevice,
  isPresetDevice,
  hapticsEnabled,
  onResolvedEndpoint,
}: RemoteViewProps) {
  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? devices[0];
  const [selectedButtonId, setSelectedButtonId] = useState<string>(
    activeDevice?.buttons[0]?.id ?? ''
  );
  const [editMode, setEditMode] = useState(false);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [learnMode, setLearnMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [captured, setCaptured] = useState<{
    protocol: IRProtocol;
    code: string;
    bits: number;
    raw?: number[];
  } | null>(null);
  const [hoveredInfo, setHoveredInfo] = useState<{ label: string; signal: IRSignal } | null>(null);
  const [learnNotice, setLearnNotice] = useState<string | null>(null);
  const [lastAssignedKey, setLastAssignedKey] = useState<string | null>(null);
  const [txFlash, setTxFlash] = useState(false);

  // Add device form state
  const [showAddDevice, setShowAddDevice] = useState(false);
  const [newDevName, setNewDevName] = useState('');
  const [newDevBrand, setNewDevBrand] = useState('');
  const [newDevRoom, setNewDevRoom] = useState('Salon');
  const [newDevCategory, setNewDevCategory] = useState<DeviceCategory | 'hifi_4col'>('tv');

  // Add button form state
  const [showAddButton, setShowAddButton] = useState(false);
  const [newBtnLabel, setNewBtnLabel] = useState('');
  const [newBtnProtocol, setNewBtnProtocol] = useState<IRProtocol>('NEC');
  const [newBtnCode, setNewBtnCode] = useState('0x20DF10EF');
  const [newBtnBits, setNewBtnBits] = useState(32);

  useEffect(() => {
    if (!learnMode || !listening || connection.mode !== 'hardware') return;
    let cancelled = false;
    let inFlight = false;
    const timer = window.setInterval(async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const res = await pollIrLearning(connection);
        if (!cancelled && res.ok && res.data?.captured) {
          setCaptured({
            protocol: res.data.protocol,
            code: res.data.code,
            bits: res.data.bits,
            raw: res.data.protocol === 'RAW' || res.data.bits > 64 ? res.data.raw : undefined,
          });
          setListening(false);
          hapticCapture(hapticsEnabled);
          setLearnNotice(`Odebrano: ${res.data.protocol} · ${res.data.code} (${res.data.bits}b) — kliknij przycisk, aby nadpisać.`);
        }
      } finally {
        inFlight = false;
      }
    }, 800);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [learnMode, listening, connection, hapticsEnabled]);

  if (!activeDevice) {
    return null;
  }

  const beginHardwareListen = async (preserveNotice = false) => {
    if (connection.mode !== 'hardware') {
      setListening(true);
      return;
    }
    const res = await startIrLearning(connection, apConfig.apIp);
    if (res.resolvedUrl) onResolvedEndpoint?.(res.resolvedUrl);
    if (res.ok) {
      setListening(true);
      if (!preserveNotice) {
        setLearnNotice('Skieruj oryginalny pilot w odbiornik ESP8266...');
      }
    } else {
      setListening(false);
      setLearnNotice(res.error ?? 'Błąd startu nasłuchu IR w ESP8266.');
    }
  };

  const handleToggleLearnMode = async () => {
    if (learnMode) {
      setLearnMode(false);
      setListening(false);
      setHoveredInfo(null);
      return;
    }
    setEditMode(false);
    setLearnMode(true);
    setLearnNotice(null);
    await beginHardwareListen();
  };

  const handleLearnButtonClick = async (btn: RemoteButton, part: 'primary' | 'secondary') => {
    if (!captured) {
      const sig = part === 'secondary' && btn.secondarySignal ? btn.secondarySignal : btn.signal;
      const lbl =
        btn.role === 'dual'
          ? `${btn.label} (${part === 'primary' ? btn.primaryLabel || '+' : btn.secondaryLabel || '-'})`
          : btn.label;
      setHoveredInfo({ label: lbl, signal: sig });
      setLearnNotice('Najpierw odbierz sygnał IR (lub wybierz próbkę powyżej).');
      return;
    }
    const assignedCopy = {
      protocol: captured.protocol,
      code: captured.code,
      bits: captured.bits,
      raw: captured.raw ? [...captured.raw] : undefined,
    };
    const targetId = btn.role === 'dual' ? `${btn.id}::${part}` : btn.id;
    onAssignSignal(activeDevice.id, targetId, '', assignedCopy);

    const partText =
      btn.role === 'dual'
        ? ` (${part === 'primary' ? btn.primaryLabel || '+' : btn.secondaryLabel || '-'})`
        : '';
    setHoveredInfo({ label: `${btn.label}${partText}`, signal: assignedCopy });
    setLastAssignedKey(btn.role === 'dual' ? targetId : btn.id);
    window.setTimeout(() => setLastAssignedKey(null), 900);

    setTxFlash(true);
    window.setTimeout(() => setTxFlash(false), 180);

    setLearnNotice(`Nadpisano: ${btn.label}${partText} → ${assignedCopy.protocol} ${assignedCopy.code}`);
    setCaptured(null);

    if (connection.mode === 'hardware') {
      await beginHardwareListen(true);
    } else {
      setListening(true);
    }
  };

  const renderRemoteHeaderAndLearnStrip = (editLabel: string) => (
    <>
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-zinc-800">
        <div className="min-w-0 flex-1">
          {learnMode ? (
            captured ? (
              <>
                <div className="text-[11px] font-semibold text-emerald-400 truncate">
                  {activeDevice.name} · Odebrano kod
                </div>
                <div className="font-mono text-sm font-semibold text-white truncate">
                  {captured.protocol} · {captured.code} ({captured.bits}b)
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-semibold text-orange-400 truncate">
                  {activeDevice.name} · Uczenie IR
                </div>
                <div className="text-xs text-zinc-300 truncate">
                  {listening
                    ? connection.mode === 'hardware'
                      ? 'Nasłuch ESP8266... naciśnij pilot'
                      : 'Wybierz próbkę lub odbierz kod'
                    : 'Gotowy do przypisania kodu'}
                </div>
              </>
            )
          ) : (
            <>
              <div className="font-display text-base font-semibold text-white truncate">
                {activeDevice.name}
              </div>
              <div className="text-xs text-zinc-400 truncate">
                {activeDevice.brand} · {activeDevice.room}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {appMode === 'pilot' && editMode && devices.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteDevice(activeDevice.id)}
              aria-label={`Usuń ${activeDevice.name}`}
              className="min-w-[34px] min-h-[36px] flex items-center justify-center rounded-xl bg-zinc-800 text-red-400 hover:bg-red-950/60 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleLearnMode}
            className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              learnMode
                ? 'bg-emerald-600 text-white'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{learnMode ? 'Zakończ' : 'Uczenie IR'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLearnMode(false);
              setListening(false);
              setHoveredInfo(null);
              setEditMode((v) => !v);
            }}
            className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              editMode
                ? 'bg-orange-600 text-white'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            }`}
          >
            {editMode ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
            <span>{editMode ? 'Gotowe' : editLabel}</span>
          </button>
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-full transition-colors duration-150 ${
              txFlash
                ? 'bg-orange-500 shadow-[0_0_12px_#ea580c]'
                : learnMode && listening
                  ? 'bg-emerald-400'
                  : 'bg-zinc-700'
            }`}
          />
        </div>
      </div>

      {editMode && (
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          <button
            type="button"
            onClick={() => onDuplicateDevice(activeDevice.id)}
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplikuj pilota</span>
          </button>
          {isPresetDevice(activeDevice.id) &&
            (confirmResetId === activeDevice.id ? (
              <div className="flex items-center gap-1.5 bg-red-950/70 border border-red-700/60 px-2.5 py-1 rounded-xl text-xs">
                <span className="text-red-200">Przywrócić domyślne?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetDevice(activeDevice.id);
                    setConfirmResetId(null);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                >
                  Tak
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetId(null)}
                  className="px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-200 cursor-pointer"
                >
                  Nie
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetId(activeDevice.id)}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Resetuj układ</span>
              </button>
            ))}
        </div>
      )}

      {learnMode && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2">
          {captured && (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-2.5 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/60 text-xs">
              <span className="text-emerald-300 font-medium shrink-0">Odebrany kod:</span>
              <span className="font-mono font-semibold text-white break-all min-w-0">
                {captured.protocol} · {captured.code} ({captured.bits}b)
              </span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-xs">
            {hoveredInfo ? (
              <div className="min-w-0">
                <span className="text-zinc-400">Kod przycisku </span>
                <span className="font-semibold text-white">{hoveredInfo.label}</span>
                <span className="text-zinc-400">: </span>
                <span className="font-mono text-orange-400">
                  {hoveredInfo.signal.protocol} · {hoveredInfo.signal.code} ({hoveredInfo.signal.bits}b)
                </span>
              </div>
            ) : (
              <span className="text-zinc-300 break-words">
                {learnNotice ??
                  (captured
                    ? 'Kliknij przycisk na pilocie, aby nadpisać jego kod.'
                    : 'Najedź na przycisk, aby podejrzeć przypisany kod.')}
              </span>
            )}
            {connection.mode === 'hardware' && (
              <button
                type="button"
                onClick={() => beginHardwareListen(false)}
                className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Nasłuchuj
              </button>
            )}
          </div>

          {connection.mode === 'preview' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/80">
              <span className="text-[10px] text-zinc-500">Testowy odbiór:</span>
              {SAMPLE_CAPTURED_FRAMES.map((sample) => (
                <button
                  key={sample.code}
                  type="button"
                  onClick={() => {
                    setCaptured({
                      protocol: sample.protocol,
                      code: sample.code,
                      bits: sample.bits,
                      raw: sample.raw,
                    });
                    setListening(false);
                    setLearnNotice('Kliknij przycisk poniżej, aby nadpisać jego kod.');
                  }}
                  className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[10px] font-medium text-zinc-200 cursor-pointer"
                >
                  {sample.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );

  const selectedButton =
    activeDevice.buttons.find((b) => b.id === selectedButtonId) ?? activeDevice.buttons[0] ?? null;

  const triggerSend = async (btn: RemoteButton | undefined) => {
    if (!btn) return;
    setSelectedButtonId(btn.id);
    setTxFlash(true);
    window.setTimeout(() => setTxFlash(false), 180);

    if (activeDevice.category === 'ac' && activeDevice.acState) {
      const ac = activeDevice.acState;
      if (btn.role === 'power') onUpdateAcState(activeDevice.id, { power: !ac.power });
      if (btn.role === 'temp_up')
        onUpdateAcState(activeDevice.id, { temp: Math.min(30, ac.temp + 1) });
      if (btn.role === 'temp_down')
        onUpdateAcState(activeDevice.id, { temp: Math.max(16, ac.temp - 1) });
      if (btn.role === 'mode') {
        const idx = AC_MODES.indexOf(ac.mode);
        onUpdateAcState(activeDevice.id, { mode: AC_MODES[(idx + 1) % AC_MODES.length] });
      }
      if (btn.role === 'fan') {
        const idx = AC_FANS.indexOf(ac.fan);
        onUpdateAcState(activeDevice.id, { fan: AC_FANS[(idx + 1) % AC_FANS.length] });
      }
      if (btn.role === 'swing') onUpdateAcState(activeDevice.id, { swing: !ac.swing });
    }

    await onSendButton(activeDevice, btn);
  };

  const handleCreateDevice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDevName.trim()) return;
    const id = `dev-${Date.now()}`;
    const resolvedCategory: DeviceCategory =
      newDevCategory === 'hifi_4col' ? 'audio' : newDevCategory;
    const baseButtons: RemoteButton[] =
      newDevCategory === 'hifi_4col'
        ? createPioneerButtons(id)
        : newDevCategory === 'ac'
          ? [
              { id: `${id}-pwr`, label: 'Zasilanie', role: 'power', signal: { protocol: 'NEC', code: '0xB24D9F60', bits: 32 } },
              { id: `${id}-tp`, label: 'Temp +', role: 'temp_up', signal: { protocol: 'NEC', code: '0xB24D7F80', bits: 32 } },
              { id: `${id}-tm`, label: 'Temp -', role: 'temp_down', signal: { protocol: 'NEC', code: '0xB24D5FA0', bits: 32 } },
              { id: `${id}-mode`, label: 'Tryb', role: 'mode', signal: { protocol: 'NEC', code: '0xB24D1FE0', bits: 32 } },
              { id: `${id}-fan`, label: 'Wentylator', role: 'fan', signal: { protocol: 'NEC', code: '0xB24DBF40', bits: 32 } },
              { id: `${id}-sw`, label: 'Żaluzje', role: 'swing', signal: { protocol: 'NEC', code: '0xB24D6B94', bits: 32 } },
            ]
          : [
              { id: `${id}-pwr`, label: 'Zasilanie', role: 'power', signal: { protocol: 'NEC', code: '0x20DF10EF', bits: 32 } },
              { id: `${id}-mute`, label: 'Wycisz', role: 'mute', signal: { protocol: 'NEC', code: '0x20DF906F', bits: 32 } },
              { id: `${id}-volp`, label: 'Głośność +', role: 'vol_up', signal: { protocol: 'NEC', code: '0x20DF40BF', bits: 32 } },
              { id: `${id}-volm`, label: 'Głośność -', role: 'vol_down', signal: { protocol: 'NEC', code: '0x20DFC03F', bits: 32 } },
            ];

    const created: RemoteDevice = {
      id,
      name: newDevName.trim(),
      brand: newDevBrand.trim() || 'Własne IR',
      room: newDevRoom.trim() || 'Dom',
      category: resolvedCategory,
      buttons: baseButtons,
      acState:
        resolvedCategory === 'ac'
          ? { power: true, temp: 22, mode: 'Chłodzenie', fan: 'Auto', swing: false }
          : undefined,
    };
    onAddDevice(created);
    onSelectDevice(created.id);
    setSelectedButtonId(baseButtons[0].id);
    setNewDevName('');
    setNewDevBrand('');
    setShowAddDevice(false);
  };

  const handleCreateButton = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBtnLabel.trim()) return;
    const btn: RemoteButton = {
      id: `btn-${Date.now()}`,
      label: newBtnLabel.trim(),
      role: 'custom',
      width: 'third',
      height: 'normal',
      signal: {
        protocol: newBtnProtocol,
        code: newBtnCode.trim() || '0x0',
        bits: Number(newBtnBits) || 32,
      },
    };
    onAddButton(activeDevice.id, btn);
    setSelectedButtonId(btn.id);
    setNewBtnLabel('');
    setShowAddButton(false);
  };

  const handleExportHtml = () => {
    const html = exportStandaloneHtml(devices, apConfig);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pilot_ir_offline.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (appMode === 'pilot') {
    const lastLog = logs[0] ?? null;
    return (
      <div className="max-w-[420px] mx-auto space-y-4">
        {/* Pasek wyboru urządzenia + dodawanie nowego */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {devices.map((dev) => {
            const isActive = dev.id === activeDevice.id;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => {
                  onSelectDevice(dev.id);
                  setSelectedButtonId(dev.buttons[0]?.id ?? '');
                }}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                {dev.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowAddDevice((v) => !v)}
            className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-white text-orange-600 border border-zinc-200 hover:bg-orange-50 flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddDevice ? 'Anuluj' : 'Dodaj'}</span>
          </button>
        </div>

        {showAddDevice && (
          <form
            onSubmit={handleCreateDevice}
            className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3"
          >
            <div className="text-sm font-semibold text-zinc-900">Nowy pilot</div>
            <input
              type="text"
              required
              placeholder="Nazwa (np. Telewizor)"
              value={newDevName}
              onChange={(e) => setNewDevName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newDevCategory}
                onChange={(e) =>
                  setNewDevCategory(e.target.value as DeviceCategory | 'hifi_4col')
                }
                className="min-h-[44px] px-2.5 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
              >
                <option value="tv">Telewizor / Dekoder</option>
                <option value="hifi_4col">Wieża Hi-Fi (4 kolumny)</option>
                <option value="ac">Klimatyzacja</option>
                <option value="audio">Audio / Soundbar</option>
                <option value="custom">Inne urządzenie</option>
              </select>
              <input
                type="text"
                placeholder="Marka"
                value={newDevBrand}
                onChange={(e) => setNewDevBrand(e.target.value)}
                className="min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] py-2 text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl cursor-pointer"
            >
              Utwórz pilota
            </button>
          </form>
        )}

        {/* Fizyczny pilot mobilny */}
        <div className="w-full bg-zinc-900 text-zinc-100 rounded-[28px] p-5 border border-zinc-800 shadow-lg space-y-4">
          {renderRemoteHeaderAndLearnStrip('Edytuj')}

          {activeDevice.category === 'ac' && activeDevice.acState && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                  {activeDevice.acState.power ? `${activeDevice.acState.temp}°C` : 'WYŁ.'}
                </span>
                <span className="text-xs font-medium text-zinc-400">
                  {activeDevice.acState.mode}
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
                <span>Nawiew: {activeDevice.acState.fan}</span>
                <span>Żaluzje: {activeDevice.acState.swing ? 'Ruchome' : 'Stałe'}</span>
              </div>
            </div>
          )}

          <RemoteButtonGrid
            buttons={activeDevice.buttons}
            editMode={editMode}
            selectedButtonId={selectedButton?.id ?? ''}
            onSelectButton={setSelectedButtonId}
            onPressButton={triggerSend}
            onReorderButtons={(from, to) => onReorderButtons(activeDevice.id, from, to)}
            onUpdateButton={(btn) => onUpdateButton(activeDevice.id, btn)}
            onDeleteButton={(btnId) => onDeleteButton(activeDevice.id, btnId)}
            onAddButton={(btn) => onAddButton(activeDevice.id, btn)}
            learnMode={learnMode}
            hasCapturedSignal={!!captured}
            onLearnClick={handleLearnButtonClick}
            onHoverSignal={setHoveredInfo}
            lastAssignedKey={lastAssignedKey}
          />
        </div>

        {lastLog && !editMode && (
          <div className="bg-white border border-zinc-200 rounded-2xl px-4 py-3 text-xs flex items-center justify-between gap-2">
            <span className="text-zinc-700 truncate">
              {lastLog.buttonLabel} · {lastLog.note}
            </span>
            <span className="font-mono text-orange-600 shrink-0">{lastLog.signal.code}</span>
          </div>
        )}

        <RemoteExtrasPanel
          devices={devices}
          activeDevice={activeDevice}
          macros={macros}
          onSaveMacro={onSaveMacro}
          onDeleteMacro={onDeleteMacro}
          onRunMacro={onRunMacro}
          runningMacroId={runningMacroId}
          onStopMacro={onStopMacro}
          connection={connection}
          apIpFallback={apConfig.apIp}
          onResolvedEndpoint={onResolvedEndpoint}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Kolumna lewa: Lista urządzeń i skróty */}
      <aside className="lg:col-span-3 space-y-5">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-zinc-900">Urządzenia</h2>
            <button
              type="button"
              onClick={() => setShowAddDevice((v) => !v)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
            >
              {showAddDevice ? 'Anuluj' : 'Dodaj nowe'}
            </button>
          </div>

          {showAddDevice && (
            <form onSubmit={handleCreateDevice} className="mb-4 pb-4 border-b border-zinc-100 space-y-3">
              <input
                type="text"
                required
                placeholder="Nazwa (np. Telewizor)"
                value={newDevName}
                onChange={(e) => setNewDevName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
              <input
                type="text"
                placeholder="Marka / Protokół"
                value={newDevBrand}
                onChange={(e) => setNewDevBrand(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newDevCategory}
                  onChange={(e) => setNewDevCategory(e.target.value as DeviceCategory | 'hifi_4col')}
                  className="min-h-[44px] px-2.5 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                >
                  <option value="tv">Telewizor / Dekoder</option>
                  <option value="hifi_4col">Wieża Hi-Fi (4 kolumny)</option>
                  <option value="ac">Klimatyzacja</option>
                  <option value="audio">Audio / Soundbar</option>
                  <option value="custom">Inne urządzenie</option>
                </select>
                <input
                  type="text"
                  placeholder="Pokój"
                  value={newDevRoom}
                  onChange={(e) => setNewDevRoom(e.target.value)}
                  className="min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] py-2 text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                Utwórz pilota
              </button>
            </form>
          )}

          <div className="divide-y divide-zinc-100">
            {devices.map((dev) => {
              const isActive = dev.id === activeDevice.id;
              return (
                <div key={dev.id} className="py-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDevice(dev.id);
                      setSelectedButtonId(dev.buttons[0]?.id ?? '');
                    }}
                    className={`flex-1 min-h-[48px] px-3 py-2 text-left rounded-xl transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-800 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="text-sm font-semibold truncate">{dev.name}</div>
                    <div
                      className={`text-xs truncate ${
                        isActive ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {dev.brand} · {dev.room}
                    </div>
                  </button>
                  {devices.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteDevice(dev.id)}
                      aria-label={`Usuń ${dev.name}`}
                      className="min-w-[40px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-red-600 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-zinc-900">
            Cel transmisji ESP8266
          </h3>
          <div className="text-xs text-zinc-600 space-y-1.5">
            <div className="flex justify-between gap-2">
              <span>Tryb połączenia</span>
              <span className="font-medium text-zinc-900">
                {connection.mode === 'hardware' ? 'Sprzętowy HTTP' : 'Podgląd lokalny'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Adres AP</span>
              <span className="font-mono text-zinc-900">{connection.endpointUrl}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Sieć Wi-Fi AP</span>
              <span className="font-mono text-zinc-900">{apConfig.apSsid}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Dioda IR TX</span>
              <span className="font-mono text-zinc-900">GPIO{apConfig.irTxPin} · 38 kHz</span>
            </div>
          </div>
          <div className="space-y-2.5 pt-1">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => onSwitchAppMode('pilot')}
              className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              <span>Widok użytkownika (Sam Pilot)</span>
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Pobierz pilot offline (HTML)</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Kolumna środkowa: Fizyczny pilot uniwersalny */}
      <section className="lg:col-span-5 flex flex-col items-center gap-4">
        <div className="w-full max-w-[390px] bg-zinc-900 text-zinc-100 rounded-[28px] p-5 sm:p-6 border border-zinc-800 shadow-lg space-y-4">
          {/* Górny pasek z diodą IR, uczeniem IR i edycją układu */}
          {renderRemoteHeaderAndLearnStrip('Edytuj')}

          {activeDevice.category === 'ac' && activeDevice.acState && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                  {activeDevice.acState.power ? `${activeDevice.acState.temp}°C` : 'WYŁ.'}
                </span>
                <span className="text-xs font-medium text-zinc-400">
                  {activeDevice.acState.mode}
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
                <span>Nawiew: {activeDevice.acState.fan}</span>
                <span>Żaluzje: {activeDevice.acState.swing ? 'Ruchome' : 'Stałe'}</span>
              </div>
            </div>
          )}

          <RemoteButtonGrid
            buttons={activeDevice.buttons}
            editMode={editMode}
            selectedButtonId={selectedButton?.id ?? ''}
            onSelectButton={setSelectedButtonId}
            onPressButton={triggerSend}
            onReorderButtons={(from, to) => onReorderButtons(activeDevice.id, from, to)}
            onUpdateButton={(btn) => onUpdateButton(activeDevice.id, btn)}
            onDeleteButton={(btnId) => onDeleteButton(activeDevice.id, btnId)}
            onAddButton={(btn) => onAddButton(activeDevice.id, btn)}
            learnMode={learnMode}
            hasCapturedSignal={!!captured}
            onLearnClick={handleLearnButtonClick}
            onHoverSignal={setHoveredInfo}
            lastAssignedKey={lastAssignedKey}
          />
        </div>

        <div className="w-full max-w-[390px]">
          <RemoteExtrasPanel
            devices={devices}
            activeDevice={activeDevice}
            macros={macros}
            onSaveMacro={onSaveMacro}
            onDeleteMacro={onDeleteMacro}
            onRunMacro={onRunMacro}
            runningMacroId={runningMacroId}
            onStopMacro={onStopMacro}
            connection={connection}
            apIpFallback={apConfig.apIp}
            onResolvedEndpoint={onResolvedEndpoint}
          />
        </div>
      </section>

      {/* Kolumna prawa: Edytor przycisku i dziennik transmisji */}
      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white border border-zinc-200 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-zinc-900">
              Konfiguracja przycisku
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const sp: RemoteButton = {
                    id: `spc-${Date.now()}`,
                    label: 'Puste pole',
                    role: 'spacer',
                    width: 'third',
                    height: 'normal',
                    signal: { protocol: 'NEC', code: '0x0', bits: 0 },
                  };
                  onAddButton(activeDevice.id, sp);
                  setSelectedButtonId(sp.id);
                }}
                className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
              >
                + Puste pole
              </button>
              <button
                type="button"
                onClick={() => {
                  const dualBtn: RemoteButton = {
                    id: `dual-${Date.now()}`,
                    label: 'Kanał',
                    role: 'dual',
                    width: 'half',
                    height: 'tall',
                    dualOrientation: 'vertical',
                    primaryLabel: '+',
                    secondaryLabel: '-',
                    signal: { protocol: 'NEC', code: '0x20DF00FF', bits: 32 },
                    secondarySignal: { protocol: 'NEC', code: '0x20DF807F', bits: 32 },
                  };
                  onAddButton(activeDevice.id, dualBtn);
                  setSelectedButtonId(dualBtn.id);
                }}
                className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
              >
                + Podwójny
              </button>
              <button
                type="button"
                onClick={() => setShowAddButton((v) => !v)}
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {showAddButton ? 'Anuluj' : 'Dodaj przycisk'}
              </button>
            </div>
          </div>

          {showAddButton && (
            <form onSubmit={handleCreateButton} className="mb-5 pb-5 border-b border-zinc-100 space-y-3">
              <input
                type="text"
                required
                placeholder="Nazwa przycisku (np. Netflix)"
                value={newBtnLabel}
                onChange={(e) => setNewBtnLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newBtnProtocol}
                  onChange={(e) => setNewBtnProtocol(e.target.value as IRProtocol)}
                  className="min-h-[44px] px-2.5 py-2 text-xs font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                >
                  {PROTOCOLS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="0x20DF10EF"
                  value={newBtnCode}
                  onChange={(e) => setNewBtnCode(e.target.value)}
                  className="col-span-2 min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                />
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="new-btn-bits" className="text-xs text-zinc-600 whitespace-nowrap">
                  Bity:
                </label>
                <input
                  id="new-btn-bits"
                  type="number"
                  min={8}
                  max={64}
                  value={newBtnBits}
                  onChange={(e) => setNewBtnBits(Number(e.target.value) || 32)}
                  className="w-24 min-h-[40px] px-3 py-1.5 text-sm font-mono border border-zinc-300 rounded-xl"
                />
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl cursor-pointer"
                >
                  Zapisz przycisk
                </button>
              </div>
            </form>
          )}

          {selectedButton ? (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  Wybierz przycisk do edycji
                </label>
                <select
                  value={selectedButton.id}
                  onChange={(e) => setSelectedButtonId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                >
                  {activeDevice.buttons.map((b, idx) => (
                    <option key={b.id} value={b.id}>
                      {b.role === 'spacer'
                        ? `#${idx + 1} Puste pole (odstęp)`
                        : b.role === 'dual'
                          ? `${b.label} (${b.primaryLabel || '+'} / ${b.secondaryLabel || '-'})`
                          : `${b.label} (${b.signal.protocol} · ${b.signal.code})`}
                    </option>
                  ))}
                </select>
              </div>

              {selectedButton.role === 'dual' ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">
                        Etykieta główna
                      </label>
                      <input
                        type="text"
                        value={selectedButton.label}
                        onChange={(e) =>
                          onUpdateButton(activeDevice.id, {
                            ...selectedButton,
                            label: e.target.value,
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">
                        Układ podwójnego
                      </label>
                      <select
                        value={selectedButton.dualOrientation ?? 'vertical'}
                        onChange={(e) =>
                          onUpdateButton(activeDevice.id, {
                            ...selectedButton,
                            dualOrientation: e.target.value as DualOrientation,
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                      >
                        <option value="vertical">Pionowy (góra / dół)</option>
                        <option value="horizontal">Poziomy (lewo / prawo)</option>
                      </select>
                    </div>
                  </div>

                  {/* Przycisk 1 */}
                  <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900">Przycisk 1</span>
                      <button
                        type="button"
                        onClick={() =>
                          triggerSend({
                            ...selectedButton,
                            label: `${selectedButton.label} ${selectedButton.primaryLabel || '+'}`.trim(),
                            role:
                              selectedButton.id === 'ac-temp-dual'
                                ? 'temp_down'
                                : selectedButton.role,
                          })
                        }
                        className="min-h-[32px] px-3 py-1 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg cursor-pointer"
                      >
                        Testuj 1
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Symbol / napis
                        </label>
                        <input
                          type="text"
                          value={selectedButton.primaryLabel ?? '+'}
                          onChange={(e) =>
                            onUpdateButton(activeDevice.id, {
                              ...selectedButton,
                              primaryLabel: e.target.value,
                            })
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-sm bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Protokół
                        </label>
                        <select
                          value={selectedButton.signal.protocol}
                          onChange={(e) =>
                            onUpdateButton(activeDevice.id, {
                              ...selectedButton,
                              signal: {
                                ...selectedButton.signal,
                                protocol: e.target.value as IRProtocol,
                              },
                            })
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                        >
                          {getProtocolOptions(selectedButton.signal.protocol).map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="col-span-2">
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Kod HEX 1
                        </label>
                        <input
                          type="text"
                          value={selectedButton.signal.code}
                          onChange={(e) =>
                            onUpdateButton(activeDevice.id, {
                              ...selectedButton,
                              signal: { ...selectedButton.signal, code: e.target.value },
                            })
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          Bity
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={128}
                          value={selectedButton.signal.bits}
                          onChange={(e) =>
                            onUpdateButton(activeDevice.id, {
                              ...selectedButton,
                              signal: {
                                ...selectedButton.signal,
                                bits: Number(e.target.value) || 32,
                              },
                            })
                          }
                          className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Przycisk 2 */}
                  {(() => {
                    const secSignal = selectedButton.secondarySignal ?? {
                      protocol: selectedButton.signal.protocol,
                      code: '0x0',
                      bits: selectedButton.signal.bits,
                    };
                    return (
                      <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900">Przycisk 2</span>
                          <button
                            type="button"
                            onClick={() =>
                              triggerSend({
                                ...selectedButton,
                                label: `${selectedButton.label} ${selectedButton.secondaryLabel || '-'}`.trim(),
                                role:
                                  selectedButton.id === 'ac-temp-dual'
                                    ? 'temp_up'
                                    : selectedButton.role,
                                signal: secSignal,
                              })
                            }
                            className="min-h-[32px] px-3 py-1 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg cursor-pointer"
                          >
                            Testuj 2
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Symbol / napis
                            </label>
                            <input
                              type="text"
                              value={selectedButton.secondaryLabel ?? '-'}
                              onChange={(e) =>
                                onUpdateButton(activeDevice.id, {
                                  ...selectedButton,
                                  secondaryLabel: e.target.value,
                                  secondarySignal: secSignal,
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 py-1.5 text-sm bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Protokół
                            </label>
                            <select
                              value={secSignal.protocol}
                              onChange={(e) =>
                                onUpdateButton(activeDevice.id, {
                                  ...selectedButton,
                                  secondarySignal: {
                                    ...secSignal,
                                    protocol: e.target.value as IRProtocol,
                                  },
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                            >
                              {getProtocolOptions(secSignal.protocol).map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="col-span-2">
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Kod HEX 2
                            </label>
                            <input
                              type="text"
                              value={secSignal.code}
                              onChange={(e) =>
                                onUpdateButton(activeDevice.id, {
                                  ...selectedButton,
                                  secondarySignal: { ...secSignal, code: e.target.value },
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              Bity
                            </label>
                            <input
                              type="number"
                              min={8}
                              max={128}
                              value={secSignal.bits}
                              onChange={(e) =>
                                onUpdateButton(activeDevice.id, {
                                  ...selectedButton,
                                  secondarySignal: {
                                    ...secSignal,
                                    bits: Number(e.target.value) || 32,
                                  },
                                })
                              }
                              className="w-full min-h-[40px] px-2.5 py-1.5 text-sm font-mono bg-white border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </>
              ) : selectedButton.role !== 'spacer' ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Etykieta</label>
                      <input
                        type="text"
                        value={selectedButton.label}
                        onChange={(e) =>
                          onUpdateButton(activeDevice.id, {
                            ...selectedButton,
                            label: e.target.value,
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Protokół</label>
                      <select
                        value={selectedButton.signal.protocol}
                        onChange={(e) =>
                          onUpdateButton(activeDevice.id, {
                            ...selectedButton,
                            signal: {
                              ...selectedButton.signal,
                              protocol: e.target.value as IRProtocol,
                            },
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                      >
                        {getProtocolOptions(selectedButton.signal.protocol).map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Kod HEX</label>
                      <input
                        type="text"
                        value={selectedButton.signal.code}
                        onChange={(e) =>
                          onUpdateButton(activeDevice.id, {
                            ...selectedButton,
                            signal: { ...selectedButton.signal, code: e.target.value },
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">Bity</label>
                      <input
                        type="number"
                        min={8}
                        max={128}
                        value={selectedButton.signal.bits}
                        onChange={(e) =>
                          onUpdateButton(activeDevice.id, {
                            ...selectedButton,
                            signal: {
                              ...selectedButton.signal,
                              bits: Number(e.target.value) || 32,
                            },
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm font-mono border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
                  Puste pole służy jako niewidoczny odstęp w siatce przycisków. Możesz zmienić jego szerokość i wysokość lub zamienić miejscem w trybie edycji.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Szerokość</label>
                  <select
                    value={selectedButton.width ?? 'third'}
                    onChange={(e) =>
                      onUpdateButton(activeDevice.id, {
                        ...selectedButton,
                        width: e.target.value as ButtonWidth,
                      })
                    }
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                  >
                    <option value="quarter">1/4 szerokości</option>
                    <option value="third">1/3 szerokości</option>
                    <option value="half">1/2 szerokości</option>
                    <option value="two_thirds">2/3 szerokości</option>
                    <option value="full">Pełna szerokość</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Wysokość</label>
                  <select
                    value={
                      selectedButton.role !== 'dual' && selectedButton.height === 'double'
                        ? 'tall'
                        : selectedButton.height ?? 'normal'
                    }
                    onChange={(e) =>
                      onUpdateButton(activeDevice.id, {
                        ...selectedButton,
                        height: e.target.value as ButtonHeight,
                      })
                    }
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                  >
                    <option value="compact">Mały (44px)</option>
                    <option value="normal">Średni (56px)</option>
                    <option value="tall">Duży (70px)</option>
                    {selectedButton.role === 'dual' && (
                      <option value="double">Podwójny (2×)</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {selectedButton.role !== 'spacer' && selectedButton.role !== 'dual' && (
                  <button
                    type="button"
                    onClick={() => triggerSend(selectedButton)}
                    className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl cursor-pointer"
                  >
                    Wyślij testowy sygnał
                  </button>
                )}
                {activeDevice.buttons.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteButton(activeDevice.id, selectedButton.id)}
                    aria-label="Usuń przycisk"
                    className={`${
                      selectedButton.role === 'spacer' || selectedButton.role === 'dual'
                        ? 'flex-1 gap-2'
                        : 'min-w-[44px]'
                    } min-h-[44px] flex items-center justify-center text-red-600 bg-red-50 hover:bg-red-100 rounded-xl text-xs font-semibold cursor-pointer`}
                  >
                    <Trash2 className="w-4 h-4" />
                    {selectedButton.role === 'spacer' && <span>Usuń puste pole</span>}
                    {selectedButton.role === 'dual' && <span>Usuń przycisk podwójny</span>}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">Wybierz lub dodaj przycisk.</p>
          )}
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900">
              Historia transmisji IR
            </h3>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={onClearLogs}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Wyczyść
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">
              Naciśnij dowolny przycisk na pilocie, aby wysłać ramkę IR i zobaczyć szczegóły transmisji.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100 max-h-[260px] overflow-y-auto">
              {logs.map((entry) => (
                <div key={entry.id} className="py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-900 truncate">
                      {entry.deviceName} · {entry.buttonLabel}
                    </span>
                    <span className="font-mono text-zinc-400 tabular-nums shrink-0">
                      {entry.timestamp}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-zinc-500">
                    <span className="font-mono">
                      {entry.signal.protocol} · {entry.signal.code}
                    </span>
                    <span className={entry.ok ? 'text-emerald-700' : 'text-red-600'}>
                      {entry.ok ? 'OK' : 'Błąd'}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500">{entry.note}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
