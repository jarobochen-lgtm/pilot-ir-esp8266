import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Database,
  DoorOpen,
  Download,
  Eye,
  Lock,
  Pencil,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Smartphone,
  Star,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  APConfig,
  AppExperienceMode,
  ButtonHeight,
  ButtonWidth,
  ConnectionSettings,
  DeviceCategory,
  DualOrientation,
  EspTimerStatus,
  FavoriteRef,
  IRMacro,
  IRProtocol,
  IRSignal,
  RemoteButton,
  RemoteDevice,
  RoomConfig,
  TransmissionEntry,
} from '../types/ir';
import { REMOTE_TEMPLATES } from '../data/presets';
import {
  cancelEspTimer,
  pollIrLearning,
  resolveRoomConnection,
  setEspTimer,
  startIrLearning,
} from '../utils/espClient';
import { exportStandaloneHtml } from '../utils/espFirmware';
import { hapticCapture, hapticSend } from '../utils/haptics';
import { PWAInstallButton } from './PWAInstallButton';
import { RemoteButtonGrid } from './RemoteButtonGrid';
import { RemoteExtrasPanel } from './RemoteExtrasPanel';
import { RoomManagerModal } from './RoomManager';
import { TranslationKey, useI18n } from '../i18n';

interface RemoteViewProps {
  devices: RemoteDevice[];
  activeDeviceId: string;
  onSelectDevice: (id: string) => void;
  onAddDevice: (device: RemoteDevice) => void;
  onUpdateDevice: (
    deviceId: string,
    patch: Partial<Pick<RemoteDevice, 'name' | 'brand' | 'room' | 'category'>>
  ) => void;
  onDeleteDevice: (id: string) => void;
  onUpdateButton: (deviceId: string, button: RemoteButton) => void;
  onAddButton: (deviceId: string, button: RemoteButton) => void;
  onDeleteButton: (deviceId: string, buttonId: string) => void;
  onReorderButtons: (deviceId: string, fromIndex: number, toIndex: number) => void;
  onReorderDevices: (fromIndex: number, toIndex: number) => void;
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
  onExportDevice: (deviceId: string) => { ok: boolean; message: string };
  onImportRemoteFile: (file: File) => Promise<{ ok: boolean; message: string }>;
  onOpenDatabaseBrowser: () => void;
  hapticsEnabled: boolean;
  onResolvedEndpoint?: (url: string) => void;
  favorites: FavoriteRef[];
  onToggleFavorite: (deviceId: string, buttonId: string, part?: 'primary' | 'secondary') => void;
  editLocked: boolean;
  onToggleEditLocked: () => void;
  wakeLockActive: boolean;
  roomConfigs: RoomConfig[];
  onSaveRoom: (room: RoomConfig, previousName?: string) => void;
  onDeleteRoom: (roomId: string) => void;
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

function tplKey(id: string, field: 'label' | 'defaultName' | 'description'): TranslationKey {
  return `tpl.${id}.${field}` as TranslationKey;
}

export function RemoteView({
  devices,
  activeDeviceId,
  onSelectDevice,
  onAddDevice,
  onUpdateDevice,
  onDeleteDevice,
  onUpdateButton,
  onAddButton,
  onDeleteButton,
  onReorderButtons,
  onReorderDevices,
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
  onExportDevice,
  onImportRemoteFile,
  onOpenDatabaseBrowser,
  hapticsEnabled,
  onResolvedEndpoint,
  favorites,
  onToggleFavorite,
  editLocked,
  onToggleEditLocked,
  wakeLockActive,
  roomConfigs,
  onSaveRoom,
  onDeleteRoom,
}: RemoteViewProps) {
  const { t } = useI18n();
  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? devices[0];
  const activeRoomConnection = resolveRoomConnection(
    connection,
    roomConfigs,
    activeDevice?.room
  );
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [selectedButtonId, setSelectedButtonId] = useState<string>(
    activeDevice?.buttons[0]?.id ?? ''
  );
  const [editMode, setEditMode] = useState(false);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [confirmDeleteDeviceId, setConfirmDeleteDeviceId] = useState<string | null>(null);
  const [showEditDeviceMeta, setShowEditDeviceMeta] = useState(false);
  const [metaName, setMetaName] = useState('');
  const [metaBrand, setMetaBrand] = useState('');
  const [metaRoom, setMetaRoom] = useState('');
  const [metaCategory, setMetaCategory] = useState<DeviceCategory>('tv');
  const [deviceQuery, setDeviceQuery] = useState('');
  const [selectedRoom, setSelectedRoom] = useState<string>('ALL');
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
  const [timerSync, setTimerSync] = useState<{ status: EspTimerStatus; seq: number } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [transferNotice, setTransferNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onImportRemoteFile(file);
    setTransferNotice({ ok: res.ok, text: res.message });
    setActionNotice(res.message);
  };

  const handleExportOne = (deviceId: string) => {
    const res = onExportDevice(deviceId);
    setTransferNotice({ ok: res.ok, text: res.message });
    setActionNotice(res.message);
  };

  // Add device form state
  const [showAddDevice, setShowAddDevice] = useState(false);
  const [newDevName, setNewDevName] = useState('');
  const [newDevBrand, setNewDevBrand] = useState('');
  const [newDevRoom, setNewDevRoom] = useState(() => t('remote.defaultRoom'));
  const [newDevTemplateId, setNewDevTemplateId] = useState<string>(REMOTE_TEMPLATES[0].id);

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
        const res = await pollIrLearning(activeRoomConnection);
        if (!cancelled && res.ok && res.data?.captured) {
          setCaptured({
            protocol: res.data.protocol,
            code: res.data.code,
            bits: res.data.bits,
            raw: res.data.protocol === 'RAW' || res.data.bits > 64 ? res.data.raw : undefined,
          });
          setListening(false);
          hapticCapture(hapticsEnabled);
          setLearnNotice(
            t('remote.learnNoticeCaptured', {
              protocol: res.data.protocol,
              code: res.data.code,
              bits: res.data.bits,
            })
          );
        }
      } finally {
        inFlight = false;
      }
    }, 800);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [learnMode, listening, activeRoomConnection, hapticsEnabled]);

  useEffect(() => {
    if (editLocked) {
      setEditMode(false);
      setLearnMode(false);
      setListening(false);
      setHoveredInfo(null);
      setShowEditDeviceMeta(false);
      setConfirmDeleteDeviceId(null);
      setShowAddDevice(false);
    }
  }, [editLocked]);

  const rooms = Array.from(
    new Set([
      ...roomConfigs.map((r) => r.name.trim()).filter(Boolean),
      ...devices.map((d) => d.room.trim()).filter(Boolean),
    ])
  );

  useEffect(() => {
    if (selectedRoom !== 'ALL' && !rooms.includes(selectedRoom)) {
      setSelectedRoom('ALL');
    }
  }, [rooms, selectedRoom]);

  const triggerSendRef = useRef<
    ((btn: RemoteButton | undefined, targetDeviceOverride?: RemoteDevice) => Promise<void>) | null
  >(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editMode || learnMode || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!activeDevice) return;

      const findByRole = (roles: RemoteButton['role'][]) =>
        activeDevice.buttons.find((b) => roles.includes(b.role));

      let match: RemoteButton | undefined;
      switch (e.key) {
        case 'ArrowUp':
          match = findByRole(['up']);
          break;
        case 'ArrowDown':
          match = findByRole(['down']);
          break;
        case 'ArrowLeft':
          match = findByRole(['left']);
          break;
        case 'ArrowRight':
          match = findByRole(['right']);
          break;
        case 'Enter':
        case ' ':
          match = findByRole(['ok', 'play_pause']);
          break;
        case '+':
        case '=': {
          const direct = findByRole(['vol_up']);
          if (direct) {
            match = direct;
          } else {
            const dual = activeDevice.buttons.find(
              (b) => b.role === 'dual' && /głoś|glos|vol/i.test(b.label)
            );
            if (dual) match = { ...dual, label: `${dual.label} ${dual.primaryLabel || '+'}`.trim() };
          }
          break;
        }
        case '-':
        case '_': {
          const direct = findByRole(['vol_down']);
          if (direct) {
            match = direct;
          } else {
            const dual = activeDevice.buttons.find(
              (b) => b.role === 'dual' && b.secondarySignal && /głoś|glos|vol/i.test(b.label)
            );
            if (dual && dual.secondarySignal) {
              match = {
                ...dual,
                label: `${dual.label} ${dual.secondaryLabel || '-'}`.trim(),
                signal: dual.secondarySignal,
              };
            }
          }
          break;
        }
        case 'm':
        case 'M':
          match = findByRole(['mute']);
          break;
        case 'Backspace':
        case 'Escape':
          match = findByRole(['back']);
          break;
        case 'p':
        case 'P':
          match = findByRole(['power']);
          break;
        default:
          return;
      }

      if (match) {
        e.preventDefault();
        void triggerSendRef.current?.(match, activeDevice);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDevice, editMode, learnMode]);

  if (!activeDevice) {
    return null;
  }

  const activeDeviceIndex = devices.findIndex((d) => d.id === activeDevice.id);
  const isDeviceFavorite = (buttonId: string, part: 'primary' | 'secondary' = 'primary') =>
    favorites.some(
      (f) =>
        f.deviceId === activeDevice.id &&
        f.buttonId === buttonId &&
        (f.part ?? 'primary') === part
    );

  const resolvedFavorites = favorites
    .map((fav) => {
      const dev = devices.find((d) => d.id === fav.deviceId);
      const btn = dev?.buttons.find((b) => b.id === fav.buttonId);
      if (!dev || !btn || btn.role === 'spacer') return null;
      const isSec = fav.part === 'secondary' && btn.role === 'dual' && !!btn.secondarySignal;
      const label =
        btn.role === 'dual'
          ? `${btn.label} ${isSec ? btn.secondaryLabel || '-' : btn.primaryLabel || '+'}`
          : btn.label;
      const sendBtn: RemoteButton = isSec
        ? { ...btn, label, signal: btn.secondarySignal! }
        : { ...btn, label };
      return { fav, device: dev, button: btn, label, sendBtn };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const beginHardwareListen = async (preserveNotice = false) => {
    if (activeRoomConnection.mode !== 'hardware') {
      setListening(false);
      if (!preserveNotice) {
        setLearnNotice(t('remote.learnNoticeNeedHw'));
      }
      return;
    }
    const res = await startIrLearning(activeRoomConnection, apConfig.apIp);
    if (res.resolvedUrl && !activeRoomConnection.strictEndpoint) {
      onResolvedEndpoint?.(res.resolvedUrl);
    }
    if (res.ok) {
      setListening(true);
      if (!preserveNotice) {
        setLearnNotice(
          t('remote.learnNoticePoint', {
            host: activeRoomConnection.endpointUrl.replace(/^https?:\/\//, ''),
          })
        );
      }
    } else {
      setListening(false);
      setLearnNotice(res.error ?? t('remote.learnNoticeStartError'));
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
      setLearnNotice(t('remote.learnNoticeNeedCapture'));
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

    setLearnNotice(
      t('remote.learnNoticeAssigned', {
        target: `${btn.label}${partText}`,
        protocol: assignedCopy.protocol,
        code: assignedCopy.code,
      })
    );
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
                  {activeDevice.name} · {t('remote.learnReceived')}
                </div>
                <div className="font-mono text-sm font-semibold text-white truncate">
                  {captured.protocol} · {captured.code} ({captured.bits}b)
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-semibold text-orange-400 truncate">
                  {activeDevice.name} · {t('remote.learnTitle')}
                </div>
                <div className="text-xs text-zinc-300 truncate">
                  {listening
                    ? activeRoomConnection.mode === 'hardware'
                      ? t('remote.learnListeningHw')
                      : t('remote.learnRequiresHw')
                    : t('remote.learnReady')}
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
                {activeRoomConnection.strictEndpoint && (
                  <span className="font-mono text-orange-400/90">
                    {' '}· {activeRoomConnection.endpointUrl.replace(/^https?:\/\//, '')}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {wakeLockActive && (
            <span
              title="Ekran podtrzymywany (Wake Lock)"
              aria-label="Ekran podtrzymywany"
              className="w-6 h-6 rounded-lg bg-zinc-800/80 text-amber-400 flex items-center justify-center"
            >
              <Eye className="w-3.5 h-3.5" />
            </span>
          )}
          {editLocked ? (
            <button
              type="button"
              onClick={onToggleEditLocked}
              title={t('remote.lockedTitle')}
              aria-label={t('remote.lockedTitle')}
              className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t('remote.locked')}</span>
            </button>
          ) : (
            <>
              {appMode === 'pilot' && editMode && devices.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDeleteDeviceId((prev) =>
                      prev === activeDevice.id ? null : activeDevice.id
                    )
                  }
                  aria-label={`${t('app.delete')} ${activeDevice.name}`}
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
                <span>{learnMode ? t('remote.finishLearn') : t('remote.learnMode')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLearnMode(false);
                  setListening(false);
                  setHoveredInfo(null);
                  setShowEditDeviceMeta(false);
                  setConfirmDeleteDeviceId(null);
                  setEditMode((v) => !v);
                }}
                className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  editMode
                    ? 'bg-orange-600 text-white'
                    : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                }`}
              >
                {editMode ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                <span>{editMode ? t('app.done') : editLabel}</span>
              </button>
            </>
          )}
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

      {editMode && confirmDeleteDeviceId === activeDevice.id && appMode === 'pilot' && devices.length > 1 && (
        <div className="flex items-center justify-between gap-2 bg-red-950/70 border border-red-700/60 px-3 py-2 rounded-xl text-xs">
          <span className="text-red-200">{t('remote.deleteConfirm', { name: activeDevice.name })}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onDeleteDevice(activeDevice.id);
                setConfirmDeleteDeviceId(null);
                setEditMode(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
            >
              {t('app.yes')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteDeviceId(null)}
              className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 cursor-pointer"
            >
              {t('app.no')}
            </button>
          </div>
        </div>
      )}

      {editMode && (
        <div className="space-y-2 pb-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!showEditDeviceMeta) {
                  setMetaName(activeDevice.name);
                  setMetaBrand(activeDevice.brand);
                  setMetaRoom(activeDevice.room);
                  setMetaCategory(activeDevice.category);
                }
                setShowEditDeviceMeta((v) => !v);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{showEditDeviceMeta ? t('remote.closeMetaBtn') : t('remote.metaBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => onDuplicateDevice(activeDevice.id)}
              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('remote.duplicateBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportOne(activeDevice.id)}
              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('remote.exportJsonBtn')}</span>
            </button>
            {appMode === 'pilot' && devices.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={activeDeviceIndex <= 0}
                  onClick={() => onReorderDevices(activeDeviceIndex, activeDeviceIndex - 1)}
                  title={t('remote.movePrev')}
                  aria-label={t('remote.movePrev')}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 text-zinc-200 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={activeDeviceIndex < 0 || activeDeviceIndex >= devices.length - 1}
                  onClick={() => onReorderDevices(activeDeviceIndex, activeDeviceIndex + 1)}
                  title={t('remote.moveNext')}
                  aria-label={t('remote.moveNext')}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 text-zinc-200 cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            {isPresetDevice(activeDevice.id) &&
              (confirmResetId === activeDevice.id ? (
                <div className="flex items-center gap-1.5 bg-red-950/70 border border-red-700/60 px-2.5 py-1 rounded-xl text-xs">
                  <span className="text-red-200">{t('remote.resetConfirm')}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDevice(activeDevice.id);
                      setConfirmResetId(null);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                  >
                    {t('app.yes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetId(null)}
                    className="px-2 py-0.5 rounded-lg bg-zinc-800 text-zinc-200 cursor-pointer"
                  >
                    {t('app.no')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetId(activeDevice.id)}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('remote.resetBtn')}</span>
                </button>
              ))}
          </div>

          {showEditDeviceMeta && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!metaName.trim()) return;
                onUpdateDevice(activeDevice.id, {
                  name: metaName.trim(),
                  brand: metaBrand.trim() || 'IR',
                  room: metaRoom.trim() || 'Home',
                  category: metaCategory,
                });
                setShowEditDeviceMeta(false);
              }}
              className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2"
            >
              <input
                type="text"
                required
                placeholder={t('remote.name')}
                value={metaName}
                onChange={(e) => setMetaName(e.target.value)}
                className="w-full min-h-[38px] px-3 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder={t('remote.brand')}
                  value={metaBrand}
                  onChange={(e) => setMetaBrand(e.target.value)}
                  className="min-h-[38px] px-3 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                />
                <input
                  type="text"
                  list="ir-room-options"
                  placeholder={t('remote.room')}
                  value={metaRoom}
                  onChange={(e) => setMetaRoom(e.target.value)}
                  className="min-h-[38px] px-3 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={metaCategory}
                  onChange={(e) => setMetaCategory(e.target.value as DeviceCategory)}
                  className="flex-1 min-h-[38px] px-2.5 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white"
                >
                  <option value="tv">{t('remote.categoryTv')}</option>
                  <option value="audio">{t('remote.categoryAudio')}</option>
                  <option value="stb">{t('remote.categoryStb')}</option>
                  <option value="ac">{t('remote.categoryAc')}</option>
                  <option value="custom">{t('remote.categoryCustom')}</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                >
                  {t('app.save')}
                </button>
              </div>
            </form>
          )}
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
                    ? t('remote.learnPromptAssign')
                    : t('remote.learnPromptHover'))}
              </span>
            )}
            {activeRoomConnection.mode === 'hardware' && (
              <button
                type="button"
                onClick={() => beginHardwareListen(false)}
                className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-medium text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('remote.listenBtn')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );

  const selectedButton =
    activeDevice.buttons.find((b) => b.id === selectedButtonId) ?? activeDevice.buttons[0] ?? null;

  const triggerSend = async (btn: RemoteButton | undefined, targetDeviceOverride?: RemoteDevice) => {
    if (!btn) return;
    const dev = targetDeviceOverride ?? activeDevice;
    if (!targetDeviceOverride) {
      setSelectedButtonId(btn.id);
    }
    setActionNotice(null);

    if (btn.role === 'macro') {
      const macro = macros.find((m) => m.id === btn.macroId);
      if (!macro) {
        setActionNotice(t('remote.noticeNoMacro'));
        return;
      }
      setTxFlash(true);
      window.setTimeout(() => setTxFlash(false), 180);
      setActionNotice(t('remote.noticeMacroStarted', { name: macro.name }));
      await onRunMacro(macro);
      return;
    }

    if (btn.role === 'timer_cancel') {
      const targetConn = resolveRoomConnection(connection, roomConfigs, dev.room);
      hapticSend(hapticsEnabled);
      setTxFlash(true);
      window.setTimeout(() => setTxFlash(false), 180);
      const res = await cancelEspTimer(targetConn, apConfig.apIp);
      if (res.resolvedUrl && !targetConn.strictEndpoint) onResolvedEndpoint?.(res.resolvedUrl);
      setTimerSync({ status: { active: false, remainingSec: 0 }, seq: Date.now() });
      setActionNotice(
        res.ok
          ? t('remote.noticeTimerCancelled')
          : t('remote.noticeTimerStoppedLocal')
      );
      return;
    }

    if (btn.role === 'timer') {
      const minutes = Math.max(1, Math.round(btn.timerMinutes ?? 30));
      const targetBtn =
        dev.buttons.find((b) => b.id === btn.timerTargetButtonId) ??
        dev.buttons.find((b) => b.role === 'power') ??
        dev.buttons.find(
          (b) =>
            b.role !== 'spacer' &&
            b.role !== 'macro' &&
            b.role !== 'timer' &&
            b.role !== 'timer_cancel'
        );
      if (!targetBtn) {
        setActionNotice(t('remote.noticeTimerNoTarget'));
        return;
      }
      const isSec = btn.timerTargetPart === 'secondary' && !!targetBtn.secondarySignal;
      const sig = isSec ? targetBtn.secondarySignal! : targetBtn.signal;
      const targetLabel =
        targetBtn.role === 'dual'
          ? `${targetBtn.label} ${isSec ? targetBtn.secondaryLabel || '-' : targetBtn.primaryLabel || '+'}`
          : targetBtn.label;
      const targetConn = resolveRoomConnection(connection, roomConfigs, dev.room);
      hapticSend(hapticsEnabled);
      setTxFlash(true);
      window.setTimeout(() => setTxFlash(false), 180);
      const res = await setEspTimer(
        targetConn,
        minutes * 60,
        `${dev.name}: ${targetLabel}`,
        sig,
        apConfig.apIp
      );
      if (res.resolvedUrl && !targetConn.strictEndpoint) onResolvedEndpoint?.(res.resolvedUrl);
      if (res.ok && res.status) {
        setTimerSync({ status: res.status, seq: Date.now() });
        setActionNotice(t('remote.noticeTimerSet', { minutes, target: targetLabel }));
      } else {
        setActionNotice(res.error ?? t('remote.noticeTimerError'));
      }
      return;
    }

    setTxFlash(true);
    window.setTimeout(() => setTxFlash(false), 180);

    if (dev.category === 'ac' && dev.acState) {
      const ac = dev.acState;
      if (btn.role === 'power') onUpdateAcState(dev.id, { power: !ac.power });
      if (btn.role === 'temp_up')
        onUpdateAcState(dev.id, { temp: Math.min(30, ac.temp + 1) });
      if (btn.role === 'temp_down')
        onUpdateAcState(dev.id, { temp: Math.max(16, ac.temp - 1) });
      if (btn.role === 'mode') {
        const idx = AC_MODES.indexOf(ac.mode);
        onUpdateAcState(dev.id, { mode: AC_MODES[(idx + 1) % AC_MODES.length] });
      }
      if (btn.role === 'fan') {
        const idx = AC_FANS.indexOf(ac.fan);
        onUpdateAcState(dev.id, { fan: AC_FANS[(idx + 1) % AC_FANS.length] });
      }
      if (btn.role === 'swing') onUpdateAcState(dev.id, { swing: !ac.swing });
    }

    await onSendButton(dev, btn);
  };
  triggerSendRef.current = triggerSend;

  const renderQuickBar = () => {
    if (resolvedFavorites.length === 0) return null;
    return (
      <div className="w-full flex items-center gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 px-1">
          <Star className="w-3.5 h-3.5 fill-amber-400" />
          <span>{t('remote.favorites')}</span>
        </span>
        {resolvedFavorites.map(({ fav, device, label, sendBtn }) => (
          <div key={fav.id} className="shrink-0 flex items-center">
            <button
              type="button"
              onClick={() => void triggerSend(sendBtn, device)}
              className={`min-h-[36px] px-3 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-amber-400 dark:hover:border-amber-500 text-left transition-colors cursor-pointer ${
                editMode && !editLocked ? 'rounded-l-xl border-r-0' : 'rounded-xl'
              }`}
            >
              <div className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 leading-tight whitespace-nowrap">
                {label}
              </div>
              <div className="text-[9.5px] text-zinc-500 dark:text-zinc-400 leading-tight whitespace-nowrap">
                {device.name}
              </div>
            </button>
            {editMode && !editLocked && (
              <button
                type="button"
                onClick={() => onToggleFavorite(fav.deviceId, fav.buttonId, fav.part)}
                aria-label={t('remote.removeFavoriteAria', { label })}
                className="min-h-[36px] px-1.5 rounded-r-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-red-600 cursor-pointer flex items-center"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    );
  };

  const handlePinMacro = (macro: IRMacro) => {
    const btn: RemoteButton = {
      id: `macbtn-${Date.now()}`,
      label: macro.name,
      role: 'macro',
      width: 'half',
      height: 'normal',
      color: 'violet',
      macroId: macro.id,
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(activeDevice.id, btn);
    setSelectedButtonId(btn.id);
    setActionNotice(t('remote.noticeMacroPinned', { name: macro.name }));
  };

  const handlePinTimer = (
    minutes: number,
    targetButtonId?: string,
    targetPart?: 'primary' | 'secondary'
  ) => {
    const btn: RemoteButton = {
      id: `tmrbtn-${Date.now()}`,
      label: t('grid.timerLabel', { minutes }),
      role: 'timer',
      width: 'half',
      height: 'normal',
      color: 'blue',
      timerMinutes: minutes,
      timerTargetButtonId: targetButtonId,
      timerTargetPart: targetPart,
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(activeDevice.id, btn);
    setSelectedButtonId(btn.id);
    setActionNotice(t('remote.noticeTimerPinned', { minutes }));
  };

  const handlePinTimerCancel = () => {
    const btn: RemoteButton = {
      id: `tmrcancel-${Date.now()}`,
      label: t('grid.timerCancelLabel'),
      role: 'timer_cancel',
      width: 'half',
      height: 'normal',
      color: 'red',
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(activeDevice.id, btn);
    setSelectedButtonId(btn.id);
    setActionNotice(t('remote.noticeTimerCancelPinned'));
  };

  const filteredDevices = (() => {
    const q = deviceQuery.trim().toLowerCase();
    return devices.filter((d) => {
      if (selectedRoom !== 'ALL' && d.room.trim() !== selectedRoom) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.brand.toLowerCase().includes(q) ||
        d.room.toLowerCase().includes(q)
      );
    });
  })();

  const selectedTemplate =
    REMOTE_TEMPLATES.find((t) => t.id === newDevTemplateId) ?? REMOTE_TEMPLATES[0];

  const handleCreateDevice = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `dev-${Date.now()}`;
    const tpl = selectedTemplate;
    const baseButtons = tpl.buildButtons(id);

    const created: RemoteDevice = {
      id,
      name: newDevName.trim() || t(tplKey(tpl.id, 'defaultName')),
      brand: newDevBrand.trim() || tpl.brand,
      room: newDevRoom.trim() || t('remote.defaultRoom'),
      category: tpl.category,
      buttons: baseButtons,
      acState:
        tpl.category === 'ac'
          ? { power: true, temp: 22, mode: 'Chłodzenie', fan: 'Auto', swing: false }
          : undefined,
    };
    onAddDevice(created);
    onSelectDevice(created.id);
    setSelectedButtonId(baseButtons[0].id);
    setNewDevName('');
    setNewDevBrand('');
    setShowAddDevice(false);
    setActionNotice(t('remote.noticeDeviceCreated', { name: created.name }));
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
    const html = exportStandaloneHtml(devices, apConfig, macros);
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
        {/* Filtry pokoi i zarządzanie ESP8266 */}
        <datalist id="ir-room-options">
          {rooms.map((room) => (
            <option key={room} value={room} />
          ))}
        </datalist>
        {(rooms.length >= 2 || !editLocked) && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {rooms.length >= 2 &&
              ['ALL', ...rooms].map((room) => {
                const active = selectedRoom === room;
                return (
                  <button
                    key={room}
                    type="button"
                    onClick={() => setSelectedRoom(room)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-orange-600 text-white'
                        : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {room === 'ALL' ? t('remote.allRooms') : room}
                  </button>
                );
              })}
            {!editLocked && (
              <button
                type="button"
                onClick={() => setIsRoomModalOpen(true)}
                title={t('remote.roomsTitle')}
                className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 hover:border-orange-500 transition-colors ml-auto"
              >
                <DoorOpen className="w-3.5 h-3.5 text-orange-600" />
                <span>{t('remote.roomsBtn')}</span>
              </button>
            )}
          </div>
        )}

        {/* Pasek wyboru urządzenia + dodawanie nowego */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredDevices.map((dev) => {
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
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                    : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
              >
                {dev.name}
              </button>
            );
          })}
          {!editLocked && (
            <>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json,.ir,text/plain"
                onChange={handleImportFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setShowAddDevice((v) => !v)}
                className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-white dark:bg-zinc-900 text-orange-600 border border-zinc-200 dark:border-zinc-800 hover:bg-orange-50 dark:hover:bg-zinc-800 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddDevice ? t('app.cancel') : t('app.add')}</span>
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                aria-label={t('remote.import')}
                title={t('remote.import')}
                className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t('remote.import')}</span>
              </button>
              <button
                type="button"
                onClick={onOpenDatabaseBrowser}
                aria-label={t('remote.database')}
                title={t('remote.database')}
                className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-white dark:bg-zinc-900 text-orange-600 border border-zinc-200 dark:border-zinc-800 hover:bg-orange-50 dark:hover:bg-zinc-800 flex items-center gap-1 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{t('remote.database')}</span>
              </button>
            </>
          )}
        </div>

        {renderQuickBar()}

        {showAddDevice && !editLocked && (
          <form
            onSubmit={handleCreateDevice}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
          >
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{t('remote.newRemote')}</div>
            <select
              value={newDevTemplateId}
              onChange={(e) => {
                const nextId = e.target.value;
                setNewDevTemplateId(nextId);
                const tpl = REMOTE_TEMPLATES.find((t) => t.id === nextId);
                if (tpl && !newDevName.trim()) setNewDevName(t(tplKey(tpl.id, 'defaultName')));
                if (tpl) setNewDevBrand(tpl.brand);
              }}
              className="w-full min-h-[44px] px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
            >
              {REMOTE_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {t(tplKey(tpl.id, 'label'))}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 -mt-1">
              {t(tplKey(selectedTemplate.id, 'description'))}
            </p>
            <input
              type="text"
              placeholder={t(tplKey(selectedTemplate.id, 'defaultName'))}
              value={newDevName}
              onChange={(e) => setNewDevName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder={t('remote.brand')}
                value={newDevBrand}
                onChange={(e) => setNewDevBrand(e.target.value)}
                className="min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
              />
              <input
                type="text"
                list="ir-room-options"
                placeholder={t('remote.room')}
                value={newDevRoom}
                onChange={(e) => setNewDevRoom(e.target.value)}
                className="min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] py-2 text-sm font-semibold text-white bg-zinc-900 dark:bg-orange-600 hover:bg-zinc-800 dark:hover:bg-orange-500 rounded-xl cursor-pointer"
            >
              {t('remote.createRemote')}
            </button>
          </form>
        )}

        {/* Fizyczny pilot mobilny */}
        <div className="w-full bg-zinc-900 text-zinc-100 rounded-[28px] p-5 border border-zinc-800 shadow-lg space-y-4">
          {renderRemoteHeaderAndLearnStrip(t('app.edit'))}

          {activeDevice.category === 'ac' && activeDevice.acState && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                  {activeDevice.acState.power ? `${activeDevice.acState.temp}°C` : t('ac.off')}
                </span>
                <span className="text-xs font-medium text-zinc-400">
                  {t(AC_MODE_KEYS[activeDevice.acState.mode])}
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
                <span>{t('ac.fan')}: {t(AC_FAN_KEYS[activeDevice.acState.fan])}</span>
                <span>{t('ac.swing')}: {activeDevice.acState.swing ? t('ac.swingOn') : t('ac.swingOff')}</span>
              </div>
            </div>
          )}

          <RemoteButtonGrid
            buttons={activeDevice.buttons}
            editMode={editMode && !editLocked}
            selectedButtonId={selectedButton?.id ?? ''}
            onSelectButton={setSelectedButtonId}
            onPressButton={(btn) => void triggerSend(btn)}
            onReorderButtons={(from, to) => onReorderButtons(activeDevice.id, from, to)}
            onUpdateButton={(btn) => onUpdateButton(activeDevice.id, btn)}
            onDeleteButton={(btnId) => onDeleteButton(activeDevice.id, btnId)}
            onAddButton={(btn) => onAddButton(activeDevice.id, btn)}
            learnMode={learnMode && !editLocked}
            hasCapturedSignal={!!captured}
            onLearnClick={handleLearnButtonClick}
            onHoverSignal={setHoveredInfo}
            lastAssignedKey={lastAssignedKey}
            macros={macros}
            isFavorite={isDeviceFavorite}
            onToggleFavorite={(btnId, part) => onToggleFavorite(activeDevice.id, btnId, part)}
          />
        </div>

        {actionNotice && !editMode && (
          <div className="bg-zinc-900 dark:bg-zinc-800 text-zinc-100 rounded-2xl px-4 py-2.5 text-xs">
            {actionNotice}
          </div>
        )}

        {lastLog && !editMode && (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3 text-xs flex items-center justify-between gap-2">
            <span className="text-zinc-700 dark:text-zinc-300 truncate">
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
          connection={activeRoomConnection}
          apIpFallback={apConfig.apIp}
          onResolvedEndpoint={activeRoomConnection.strictEndpoint ? undefined : onResolvedEndpoint}
          onPinMacro={handlePinMacro}
          onPinTimer={handlePinTimer}
          onPinTimerCancel={handlePinTimerCancel}
          timerSync={timerSync}
        />

        <RoomManagerModal
          isOpen={isRoomModalOpen}
          onClose={() => setIsRoomModalOpen(false)}
          roomConfigs={roomConfigs}
          devices={devices}
          connection={connection}
          apIpFallback={apConfig.apIp}
          onSaveRoom={onSaveRoom}
          onDeleteRoom={onDeleteRoom}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Kolumna lewa: Lista urządzeń i skróty */}
      <aside className="lg:col-span-3 space-y-5">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json,.ir,text/plain"
            onChange={handleImportFileChange}
            className="hidden"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t('remote.devicesTitle')}
            </h2>
            {!editLocked && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenDatabaseBrowser}
                  title={t('remote.database')}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{t('remote.database')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  title={t('remote.importLong')}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('remote.importLong')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddDevice((v) => !v)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {showAddDevice ? t('app.cancel') : t('remote.addNew')}
                </button>
              </div>
            )}
          </div>

          {transferNotice && (
            <div
              className={`mb-3 px-3 py-2 rounded-xl border text-xs ${
                transferNotice.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
              }`}
            >
              {transferNotice.text}
            </div>
          )}

          {showAddDevice && !editLocked && (
            <form onSubmit={handleCreateDevice} className="mb-4 pb-4 border-b border-zinc-100 dark:border-zinc-800 space-y-3">
              <select
                value={newDevTemplateId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setNewDevTemplateId(nextId);
                  const tpl = REMOTE_TEMPLATES.find((t) => t.id === nextId);
                  if (tpl && !newDevName.trim()) setNewDevName(t(tplKey(tpl.id, 'defaultName')));
                  if (tpl) setNewDevBrand(tpl.brand);
                }}
                className="w-full min-h-[44px] px-2.5 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
              >
                {REMOTE_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {t(tplKey(tpl.id, 'label'))}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 -mt-1">
                {t(tplKey(selectedTemplate.id, 'description'))}
              </p>
              <input
                type="text"
                placeholder={t(tplKey(selectedTemplate.id, 'defaultName'))}
                value={newDevName}
                onChange={(e) => setNewDevName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder={t('remote.brandOrProtocol')}
                  value={newDevBrand}
                  onChange={(e) => setNewDevBrand(e.target.value)}
                  className="min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
                />
                <input
                  type="text"
                  list="ir-room-options"
                  placeholder={t('remote.room')}
                  value={newDevRoom}
                  onChange={(e) => setNewDevRoom(e.target.value)}
                  className="min-h-[44px] px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-600"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] py-2 text-sm font-semibold text-white bg-zinc-900 dark:bg-orange-600 hover:bg-zinc-800 dark:hover:bg-orange-500 rounded-xl cursor-pointer"
              >
                {t('remote.createRemote')}
              </button>
            </form>
          )}

          <datalist id="ir-room-options">
            {rooms.map((room) => (
              <option key={room} value={room} />
            ))}
          </datalist>
          {(rooms.length >= 2 || !editLocked) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-3">
              {rooms.length >= 2 &&
                ['ALL', ...rooms].map((room) => {
                  const active = selectedRoom === room;
                  return (
                    <button
                      key={room}
                      type="button"
                      onClick={() => setSelectedRoom(room)}
                      className={`min-h-[28px] px-2.5 py-0.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-orange-600 text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {room === 'ALL' ? t('remote.allRooms') : room}
                    </button>
                  );
                })}
              {!editLocked && (
                <button
                  type="button"
                  onClick={() => setIsRoomModalOpen(true)}
                  title={t('remote.roomsTitle')}
                  className="min-h-[28px] px-2 py-0.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:border-orange-500 cursor-pointer ml-auto"
                >
                  <DoorOpen className="w-3 h-3 text-orange-600" />
                  <span>{t('remote.roomsBtnStudio')}</span>
                </button>
              )}
            </div>
          )}

          {devices.length > 3 && (
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={deviceQuery}
                onChange={(e) => setDeviceQuery(e.target.value)}
                placeholder={t('remote.searchPlaceholder')}
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-zinc-200 dark:border-zinc-700 rounded-xl bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 focus:bg-white dark:focus:bg-zinc-950 focus:outline-none focus:border-orange-600"
              />
            </div>
          )}

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {filteredDevices.map((dev, filteredIdx) => {
              const isActive = dev.id === activeDevice.id;
              const confirming = confirmDeleteDeviceId === dev.id;
              const canReorder = !editLocked && !deviceQuery.trim() && selectedRoom === 'ALL' && devices.length > 1;
              return (
                <div key={dev.id} className="py-1.5 space-y-1.5">
                  <div className="flex items-center gap-1">
                    {canReorder && (
                      <div className="flex flex-col shrink-0">
                        <button
                          type="button"
                          disabled={filteredIdx === 0}
                          onClick={() => onReorderDevices(filteredIdx, filteredIdx - 1)}
                          aria-label={t('remote.moveUp', { name: dev.name })}
                          className="p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={filteredIdx === devices.length - 1}
                          onClick={() => onReorderDevices(filteredIdx, filteredIdx + 1)}
                          aria-label={t('remote.moveDown', { name: dev.name })}
                          className="p-0.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDevice(dev.id);
                        setSelectedButtonId(dev.buttons[0]?.id ?? '');
                        setShowEditDeviceMeta(false);
                        setConfirmDeleteDeviceId(null);
                      }}
                      className={`flex-1 min-w-0 min-h-[48px] px-3 py-2 text-left rounded-xl transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                          : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70'
                      }`}
                    >
                      <div className="text-sm font-semibold truncate">{dev.name}</div>
                      <div
                        className={`text-xs truncate ${
                          isActive ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {dev.brand} · {dev.room}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportOne(dev.id)}
                      aria-label={t('remote.exportRemoteAria', { name: dev.name })}
                      title={t('remote.exportRemoteTitle', { name: dev.name })}
                      className="min-w-[30px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {!editLocked && devices.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteDeviceId((prev) => (prev === dev.id ? null : dev.id))
                        }
                        aria-label={t('remote.deleteRemoteAria', { name: dev.name })}
                        className="min-w-[30px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {confirming && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs">
                      <span className="text-red-900 dark:text-red-200 truncate">
                        {t('remote.deleteConfirmShort', { name: dev.name })}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDevice(dev.id);
                            setConfirmDeleteDeviceId(null);
                          }}
                          className="px-2.5 py-0.5 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                        >
                          {t('app.yes')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDeviceId(null)}
                          className="px-2.5 py-0.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                        >
                          {t('app.no')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {filteredDevices.length === 0 && (
              <div className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t('remote.noMatchingDevices')}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t('remote.txTargetTitle')}
          </h3>
          <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5">
            <div className="flex justify-between gap-2">
              <span>{t('remote.txMode')}</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {connection.mode === 'hardware' ? t('remote.txModeHw') : t('remote.txModePreview')}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>{t('remote.txApAddr')}</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">{connection.endpointUrl}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>{t('remote.txWifiSsid')}</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">{apConfig.apSsid}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>{t('remote.txIrLed')}</span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">GPIO{apConfig.irTxPin} · 38 kHz</span>
            </div>
          </div>
          <div className="space-y-2.5 pt-1">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => onSwitchAppMode('pilot')}
              className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              <span>{t('remote.switchToPilot')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="w-full min-h-[44px] px-4 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('remote.exportOfflineHtmlFull')}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Kolumna środkowa: Fizyczny pilot uniwersalny */}
      <section className="lg:col-span-5 flex flex-col items-center gap-4">
        {resolvedFavorites.length > 0 && (
          <div className="w-full max-w-[390px]">{renderQuickBar()}</div>
        )}

        <div className="w-full max-w-[390px] bg-zinc-900 text-zinc-100 rounded-[28px] p-5 sm:p-6 border border-zinc-800 shadow-lg space-y-4">
          {/* Górny pasek z diodą IR, uczeniem IR i edycją układu */}
          {renderRemoteHeaderAndLearnStrip(t('app.edit'))}

          {activeDevice.category === 'ac' && activeDevice.acState && (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                  {activeDevice.acState.power ? `${activeDevice.acState.temp}°C` : t('ac.off')}
                </span>
                <span className="text-xs font-medium text-zinc-400">
                  {t(AC_MODE_KEYS[activeDevice.acState.mode])}
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
                <span>{t('ac.fan')}: {t(AC_FAN_KEYS[activeDevice.acState.fan])}</span>
                <span>{t('ac.swing')}: {activeDevice.acState.swing ? t('ac.swingOn') : t('ac.swingOff')}</span>
              </div>
            </div>
          )}

          <RemoteButtonGrid
            buttons={activeDevice.buttons}
            editMode={editMode && !editLocked}
            selectedButtonId={selectedButton?.id ?? ''}
            onSelectButton={setSelectedButtonId}
            onPressButton={(btn) => void triggerSend(btn)}
            onReorderButtons={(from, to) => onReorderButtons(activeDevice.id, from, to)}
            onUpdateButton={(btn) => onUpdateButton(activeDevice.id, btn)}
            onDeleteButton={(btnId) => onDeleteButton(activeDevice.id, btnId)}
            onAddButton={(btn) => onAddButton(activeDevice.id, btn)}
            learnMode={learnMode && !editLocked}
            hasCapturedSignal={!!captured}
            onLearnClick={handleLearnButtonClick}
            onHoverSignal={setHoveredInfo}
            lastAssignedKey={lastAssignedKey}
            macros={macros}
            isFavorite={isDeviceFavorite}
            onToggleFavorite={(btnId, part) => onToggleFavorite(activeDevice.id, btnId, part)}
          />
        </div>

        {actionNotice && !editMode && (
          <div className="w-full max-w-[390px] bg-zinc-900 dark:bg-zinc-800 text-zinc-100 rounded-2xl px-4 py-2.5 text-xs">
            {actionNotice}
          </div>
        )}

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
            connection={activeRoomConnection}
            apIpFallback={apConfig.apIp}
            onResolvedEndpoint={activeRoomConnection.strictEndpoint ? undefined : onResolvedEndpoint}
            onPinMacro={handlePinMacro}
            onPinTimer={handlePinTimer}
            onPinTimerCancel={handlePinTimerCancel}
            timerSync={timerSync}
          />
        </div>

        <RoomManagerModal
          isOpen={isRoomModalOpen}
          onClose={() => setIsRoomModalOpen(false)}
          roomConfigs={roomConfigs}
          devices={devices}
          connection={connection}
          apIpFallback={apConfig.apIp}
          onSaveRoom={onSaveRoom}
          onDeleteRoom={onDeleteRoom}
        />
      </section>

      {/* Kolumna prawa: Edytor przycisku i dziennik transmisji */}
      <aside className="lg:col-span-4 space-y-5">
        {editLocked ? (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
              <Lock className="w-4 h-4 text-amber-500" />
              <h2 className="font-display text-base font-semibold">{t('remote.lockedCardTitle')}</h2>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {t('remote.lockedCardDesc')}
            </p>
            <button
              type="button"
              onClick={onToggleEditLocked}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-zinc-900 dark:bg-orange-600 hover:bg-zinc-800 dark:hover:bg-orange-500 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>{t('remote.unlockEdit')}</span>
            </button>
          </div>
        ) : (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t('remote.cfgTitle')}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const sp: RemoteButton = {
                    id: `spc-${Date.now()}`,
                    label: t('grid.spacerLabel'),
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
                {t('remote.cfgAddSpacer')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const dualBtn: RemoteButton = {
                    id: `dual-${Date.now()}`,
                    label: t('grid.dualDefaultLabel'),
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
                {t('remote.cfgAddDual')}
              </button>
              <button
                type="button"
                onClick={() => setShowAddButton((v) => !v)}
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {showAddButton ? t('app.cancel') : t('remote.cfgAddBtn')}
              </button>
            </div>
          </div>

          {showAddButton && (
            <form onSubmit={handleCreateButton} className="mb-5 pb-5 border-b border-zinc-100 space-y-3">
              <input
                type="text"
                required
                placeholder={t('remote.cfgBtnNamePlaceholder')}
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
                  {t('remote.cfgBits')}:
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
                  {t('remote.cfgSaveBtn')}
                </button>
              </div>
            </form>
          )}

          {selectedButton ? (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  {t('remote.cfgSelectBtn')}
                </label>
                <select
                  value={selectedButton.id}
                  onChange={(e) => setSelectedButtonId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
                >
                  {activeDevice.buttons.map((b, idx) => (
                    <option key={b.id} value={b.id}>
                      {b.role === 'spacer'
                        ? t('remote.cfgSpacerOption', { index: idx + 1 })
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
                        {t('remote.cfgMainLabel')}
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
                        {t('remote.cfgDualLayout')}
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
                        <option value="vertical">{t('remote.cfgDualVertical')}</option>
                        <option value="horizontal">{t('remote.cfgDualHorizontal')}</option>
                      </select>
                    </div>
                  </div>

                  {/* Przycisk 1 */}
                  <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900">{t('remote.cfgButtonN', { n: 1 })}</span>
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
                        {t('remote.cfgTestN', { n: 1 })}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                          {t('remote.cfgSymbol')}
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
                          {t('remote.cfgProtocol')}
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
                          {t('remote.cfgHexCodeN', { n: 1 })}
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
                          {t('remote.cfgBits')}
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
                          <span className="text-xs font-semibold text-zinc-900">{t('remote.cfgButtonN', { n: 2 })}</span>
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
                            {t('remote.cfgTestN', { n: 2 })}
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                              {t('remote.cfgSymbol')}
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
                              {t('remote.cfgProtocol')}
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
                              {t('remote.cfgHexCodeN', { n: 2 })}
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
                              {t('remote.cfgBits')}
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
                      <label className="block text-xs font-medium text-zinc-600 mb-1">{t('remote.cfgLabel')}</label>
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
                      <label className="block text-xs font-medium text-zinc-600 mb-1">{t('remote.cfgProtocol')}</label>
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
                      <label className="block text-xs font-medium text-zinc-600 mb-1">{t('remote.cfgHexCode')}</label>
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
                      <label className="block text-xs font-medium text-zinc-600 mb-1">{t('remote.cfgBits')}</label>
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
                  {t('remote.cfgSpacerHint')}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">{t('remote.cfgWidth')}</label>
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
                    <option value="quarter">{t('remote.cfgWidthQuarter')}</option>
                    <option value="third">{t('remote.cfgWidthThird')}</option>
                    <option value="half">{t('remote.cfgWidthHalf')}</option>
                    <option value="two_thirds">{t('remote.cfgWidthTwoThirds')}</option>
                    <option value="full">{t('remote.cfgWidthFull')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">{t('remote.cfgHeight')}</label>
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
                    <option value="compact">{t('remote.cfgHeightCompact')}</option>
                    <option value="normal">{t('remote.cfgHeightNormal')}</option>
                    <option value="tall">{t('remote.cfgHeightTall')}</option>
                    {selectedButton.role === 'dual' && (
                      <option value="double">{t('remote.cfgHeightDouble')}</option>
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
                    {t('remote.cfgSendTest')}
                  </button>
                )}
                {activeDevice.buttons.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteButton(activeDevice.id, selectedButton.id)}
                    aria-label={t('remote.cfgDeleteAria')}
                    className={`${
                      selectedButton.role === 'spacer' || selectedButton.role === 'dual'
                        ? 'flex-1 gap-2'
                        : 'min-w-[44px]'
                    } min-h-[44px] flex items-center justify-center text-red-600 bg-red-50 hover:bg-red-100 rounded-xl text-xs font-semibold cursor-pointer`}
                  >
                    <Trash2 className="w-4 h-4" />
                    {selectedButton.role === 'spacer' && <span>{t('remote.cfgDeleteSpacer')}</span>}
                    {selectedButton.role === 'dual' && <span>{t('remote.cfgDeleteDual')}</span>}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">{t('remote.cfgEmpty')}</p>
          )}
        </div>
        )}

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('remote.logsTitle')}
            </h3>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={onClearLogs}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                {t('remote.logsClear')}
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4">
              {t('remote.logsEmpty')}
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
                      {entry.ok ? t('remote.logsOk') : t('remote.logsErr')}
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
