import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Disc3,
  Fan,
  Flame,
  GripVertical,
  Home,
  Info,
  Lightbulb,
  ListVideo,
  Menu,
  Minus,
  Moon,
  Music,
  Pause,
  Play,
  Plus,
  Power,
  Radio,
  RotateCcw,
  Settings,
  SkipBack,
  SkipForward,
  Snowflake,
  Speaker,
  Square,
  Star,
  TimerOff,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
  Wifi,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ButtonColor,
  ButtonCustomIcon,
  ButtonHeight,
  ButtonRole,
  ButtonWidth,
  DualOrientation,
  IRMacro,
  IRProtocol,
  IRSignal,
  RemoteButton,
} from '../types/ir';
import { parseProntoHex } from '../utils/irFormats';
import { TranslationKey, useI18n } from '../i18n';

const PROTOCOLS: IRProtocol[] = ['NEC', 'SAMSUNG', 'SONY', 'RC5', 'RC6', 'LG', 'PANASONIC', 'PIONEER', 'JVC', 'SHARP', 'DENON', 'RAW'];

function getProtocolOptions(current?: string): IRProtocol[] {
  if (current && !PROTOCOLS.includes(current)) {
    return [current, ...PROTOCOLS];
  }
  return PROTOCOLS;
}

interface RemoteButtonGridProps {
  buttons: RemoteButton[];
  editMode: boolean;
  selectedButtonId: string;
  onSelectButton: (id: string) => void;
  onPressButton: (button: RemoteButton) => void;
  onReorderButtons: (fromIndex: number, toIndex: number) => void;
  onUpdateButton: (button: RemoteButton) => void;
  onDeleteButton: (buttonId: string) => void;
  onAddButton: (button: RemoteButton) => void;
  compactText?: boolean;
  learnMode?: boolean;
  hasCapturedSignal?: boolean;
  onLearnClick?: (button: RemoteButton, part: 'primary' | 'secondary') => void;
  onHoverSignal?: (info: { label: string; signal: IRSignal } | null) => void;
  lastAssignedKey?: string | null;
  macros?: IRMacro[];
  isFavorite?: (buttonId: string, part?: 'primary' | 'secondary') => boolean;
  onToggleFavorite?: (buttonId: string, part?: 'primary' | 'secondary') => void;
}

const WIDTH_OPTIONS: { id: ButtonWidth; label: string; spanClass: string }[] = [
  { id: 'quarter', label: '1/4', spanClass: 'col-span-3' },
  { id: 'third', label: '1/3', spanClass: 'col-span-4' },
  { id: 'half', label: '1/2', spanClass: 'col-span-6' },
  { id: 'two_thirds', label: '2/3', spanClass: 'col-span-8' },
  { id: 'full', label: '1/1', spanClass: 'col-span-12' },
];

const HEIGHT_OPTIONS: {
  id: ButtonHeight;
  labelKey?: TranslationKey;
  heightClass: string;
  dualOnly?: boolean;
}[] = [
  { id: 'compact', labelKey: 'grid.heightCompact', heightClass: 'min-h-[44px]' },
  { id: 'normal', labelKey: 'grid.heightNormal', heightClass: 'min-h-[56px]' },
  { id: 'tall', labelKey: 'grid.heightTall', heightClass: 'min-h-[70px]' },
  { id: 'double', heightClass: 'min-h-[124px] row-span-2 h-full', dualOnly: true },
];

function getButtonSpanClass(width?: ButtonWidth): string {
  return WIDTH_OPTIONS.find((w) => w.id === width)?.spanClass ?? 'col-span-4';
}

function getButtonHeightClass(height?: ButtonHeight): string {
  return HEIGHT_OPTIONS.find((h) => h.id === height)?.heightClass ?? 'min-h-[54px]';
}

function getDualHeightClass(height: ButtonHeight | undefined, orientation: DualOrientation): string {
  if (height === 'double') {
    return 'min-h-[122px] row-span-2 h-full';
  }
  if (orientation === 'horizontal') {
    return getButtonHeightClass(height);
  }
  switch (height) {
    case 'compact':
      return 'min-h-[96px]';
    case 'tall':
      return 'min-h-[124px]';
    default:
      return 'min-h-[108px]';
  }
}

function renderRoleIcon(role: ButtonRole) {
  const cls = 'w-4 h-4 shrink-0';
  switch (role) {
    case 'power':
      return <Power className={cls} />;
    case 'source':
      return <Tv className={cls} />;
    case 'mute':
      return <VolumeX className={cls} />;
    case 'up':
      return <ChevronUp className={cls} />;
    case 'down':
      return <ChevronDown className={cls} />;
    case 'left':
      return <ChevronLeft className={cls} />;
    case 'right':
      return <ChevronRight className={cls} />;
    case 'back':
      return <RotateCcw className={cls} />;
    case 'menu':
      return <Menu className={cls} />;
    case 'info':
      return <Info className={cls} />;
    case 'temp_up':
      return <Plus className={cls} />;
    case 'temp_down':
      return <Minus className={cls} />;
    case 'mode':
      return <Snowflake className={cls} />;
    case 'fan':
      return <Fan className={cls} />;
    case 'swing':
      return <Wind className={cls} />;
    case 'play_pause':
      return (
        <span className="flex items-center gap-0.5 shrink-0">
          <Play className="w-3.5 h-3.5" />
          <Pause className="w-3.5 h-3.5" />
        </span>
      );
    case 'prev':
      return <SkipBack className={cls} />;
    case 'next':
      return <SkipForward className={cls} />;
    case 'stop':
      return <Square className="w-3.5 h-3.5 shrink-0" />;
    case 'macro':
      return <ListVideo className={cls} />;
    case 'timer':
      return <Clock className={cls} />;
    case 'timer_cancel':
      return <TimerOff className={cls} />;
    default:
      return null;
  }
}

const COLOR_SWATCHES: { id: ButtonColor; labelKey: TranslationKey; dot: string; btnClass: string }[] = [
  { id: 'default', labelKey: 'grid.color.default', dot: 'bg-zinc-700', btnClass: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100' },
  { id: 'orange', labelKey: 'grid.color.orange', dot: 'bg-orange-600', btnClass: 'bg-orange-600 hover:bg-orange-500 text-white' },
  { id: 'red', labelKey: 'grid.color.red', dot: 'bg-red-600', btnClass: 'bg-red-600 hover:bg-red-500 text-white' },
  { id: 'emerald', labelKey: 'grid.color.emerald', dot: 'bg-emerald-600', btnClass: 'bg-emerald-600 hover:bg-emerald-500 text-white' },
  { id: 'blue', labelKey: 'grid.color.blue', dot: 'bg-blue-600', btnClass: 'bg-blue-600 hover:bg-blue-500 text-white' },
  { id: 'violet', labelKey: 'grid.color.violet', dot: 'bg-violet-600', btnClass: 'bg-violet-600 hover:bg-violet-500 text-white' },
  { id: 'amber', labelKey: 'grid.color.amber', dot: 'bg-amber-600', btnClass: 'bg-amber-600 hover:bg-amber-500 text-white' },
];

const CUSTOM_ICON_LIST: { id: ButtonCustomIcon; labelKey: TranslationKey }[] = [
  { id: 'none', labelKey: 'grid.icon.none' },
  { id: 'power', labelKey: 'grid.icon.power' },
  { id: 'tv', labelKey: 'grid.icon.tv' },
  { id: 'radio', labelKey: 'grid.icon.radio' },
  { id: 'speaker', labelKey: 'grid.icon.speaker' },
  { id: 'volume', labelKey: 'grid.icon.volume' },
  { id: 'music', labelKey: 'grid.icon.music' },
  { id: 'disc', labelKey: 'grid.icon.disc' },
  { id: 'lightbulb', labelKey: 'grid.icon.lightbulb' },
  { id: 'moon', labelKey: 'grid.icon.moon' },
  { id: 'flame', labelKey: 'grid.icon.flame' },
  { id: 'star', labelKey: 'grid.icon.star' },
  { id: 'home', labelKey: 'grid.icon.home' },
  { id: 'play', labelKey: 'grid.icon.play' },
  { id: 'pause', labelKey: 'grid.icon.pause' },
  { id: 'stop', labelKey: 'grid.icon.stop' },
  { id: 'skip-back', labelKey: 'grid.icon.skip-back' },
  { id: 'skip-forward', labelKey: 'grid.icon.skip-forward' },
  { id: 'settings', labelKey: 'grid.icon.settings' },
  { id: 'wifi', labelKey: 'grid.icon.wifi' },
  { id: 'zap', labelKey: 'grid.icon.zap' },
];

function renderCustomIcon(name?: ButtonCustomIcon) {
  const cls = 'w-4 h-4 shrink-0';
  switch (name) {
    case 'power':
      return <Power className={cls} />;
    case 'tv':
      return <Tv className={cls} />;
    case 'radio':
      return <Radio className={cls} />;
    case 'speaker':
      return <Speaker className={cls} />;
    case 'volume':
      return <Volume2 className={cls} />;
    case 'music':
      return <Music className={cls} />;
    case 'disc':
      return <Disc3 className={cls} />;
    case 'lightbulb':
      return <Lightbulb className={cls} />;
    case 'moon':
      return <Moon className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'home':
      return <Home className={cls} />;
    case 'play':
      return <Play className={cls} />;
    case 'pause':
      return <Pause className={cls} />;
    case 'stop':
      return <Square className="w-3.5 h-3.5 shrink-0" />;
    case 'skip-back':
      return <SkipBack className={cls} />;
    case 'skip-forward':
      return <SkipForward className={cls} />;
    case 'settings':
      return <Settings className={cls} />;
    case 'wifi':
      return <Wifi className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    default:
      return null;
  }
}

export function RemoteButtonGrid({
  buttons,
  editMode,
  selectedButtonId,
  onSelectButton,
  onPressButton,
  onReorderButtons,
  onUpdateButton,
  onDeleteButton,
  onAddButton,
  compactText = false,
  learnMode = false,
  hasCapturedSignal = false,
  onLearnClick,
  onHoverSignal,
  lastAssignedKey = null,
  macros = [],
  isFavorite,
  onToggleFavorite,
}: RemoteButtonGridProps) {
  const { t } = useI18n();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);
  const [showIrCodes, setShowIrCodes] = useState(false);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [prontoInput, setProntoInput] = useState('');
  const [prontoError, setProntoError] = useState<string | null>(null);

  const holdDelayRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);
  const onPressRef = useRef(onPressButton);
  onPressRef.current = onPressButton;

  const clearHoldTimers = () => {
    if (holdDelayRef.current !== null) {
      window.clearTimeout(holdDelayRef.current);
      holdDelayRef.current = null;
    }
    if (holdIntervalRef.current !== null) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  };

  useEffect(() => {
    clearHoldTimers();
    didHoldRef.current = false;
    return () => {
      clearHoldTimers();
    };
  }, [editMode, learnMode]);

  useEffect(() => {
    setProntoError(null);
  }, [selectedButtonId]);

  const startHoldRepeat = (targetButton: RemoteButton) => {
    clearHoldTimers();
    didHoldRef.current = false;
    if (
      editMode ||
      learnMode ||
      targetButton.role === 'spacer' ||
      targetButton.role === 'macro' ||
      targetButton.role === 'timer' ||
      targetButton.role === 'timer_cancel'
    ) {
      return;
    }
    holdDelayRef.current = window.setTimeout(() => {
      didHoldRef.current = true;
      onPressRef.current(targetButton);
      holdIntervalRef.current = window.setInterval(() => {
        onPressRef.current(targetButton);
      }, 240);
    }, 420);
  };

  const selectedIndex = buttons.findIndex((b) => b.id === selectedButtonId);
  const selectedButton = selectedIndex >= 0 ? buttons[selectedIndex] : buttons[0] ?? null;

  const handleMove = (delta: -1 | 1) => {
    if (selectedIndex < 0) return;
    const nextIdx = selectedIndex + delta;
    if (nextIdx < 0 || nextIdx >= buttons.length) return;
    onReorderButtons(selectedIndex, nextIdx);
  };

  const handleQuickAdd = () => {
    const created: RemoteButton = {
      id: `btn-${Date.now()}`,
      label: t('grid.newBtnName', { n: buttons.length + 1 }),
      role: 'custom',
      width: 'third',
      height: 'normal',
      accent: false,
      signal: { protocol: 'NEC', code: '0x20DF10EF', bits: 32 },
    };
    onAddButton(created);
    onSelectButton(created.id);
  };

  const handleQuickAddDual = () => {
    const created: RemoteButton = {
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
    onAddButton(created);
    onSelectButton(created.id);
  };

  const handleQuickAddSpacer = () => {
    const created: RemoteButton = {
      id: `spc-${Date.now()}`,
      label: t('grid.spacerLabel'),
      role: 'spacer',
      width: 'third',
      height: 'normal',
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(created);
    onSelectButton(created.id);
  };

  const handleQuickAddMacro = () => {
    const firstMacro = macros[0];
    const created: RemoteButton = {
      id: `macbtn-${Date.now()}`,
      label: firstMacro ? firstMacro.name : t('grid.macroDefaultLabel'),
      role: 'macro',
      width: 'half',
      height: 'normal',
      color: 'violet',
      macroId: firstMacro?.id,
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(created);
    onSelectButton(created.id);
  };

  const handleQuickAddTimer = () => {
    const defaultTarget =
      buttons.find((b) => b.role === 'power') ??
      buttons.find(
        (b) =>
          b.role !== 'spacer' &&
          b.role !== 'macro' &&
          b.role !== 'timer' &&
          b.role !== 'timer_cancel'
      );
    const created: RemoteButton = {
      id: `tmrbtn-${Date.now()}`,
      label: t('grid.timerLabel', { minutes: 30 }),
      role: 'timer',
      width: 'half',
      height: 'normal',
      color: 'blue',
      timerMinutes: 30,
      timerTargetButtonId: defaultTarget?.id,
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(created);
    onSelectButton(created.id);
  };

  const handleQuickAddTimerCancel = () => {
    const created: RemoteButton = {
      id: `tmrcancel-${Date.now()}`,
      label: t('grid.timerCancelLabel'),
      role: 'timer_cancel',
      width: 'half',
      height: 'normal',
      color: 'red',
      signal: { protocol: 'NEC', code: '0x0', bits: 0 },
    };
    onAddButton(created);
    onSelectButton(created.id);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-12 gap-2.5">
        {buttons.map((btn, index) => {
          const isSpacer = btn.role === 'spacer';
          if (isSpacer && !editMode) {
            return (
              <div
                key={btn.id}
                aria-hidden="true"
                className={`${getButtonSpanClass(btn.width)} ${getButtonHeightClass(btn.height)}`}
              />
            );
          }

          const isDual = btn.role === 'dual' && !!btn.secondarySignal;
          const dualOrientation = btn.dualOrientation ?? 'vertical';
          const isSelected = btn.id === selectedButton?.id;

          if (isDual && !editMode) {
            const pLabel = btn.primaryLabel || '+';
            const sLabel = btn.secondaryLabel || '-';
            const isVertical = dualOrientation === 'vertical';

            const pHovered = learnMode && hoveredKey === `${btn.id}::primary`;
            const sHovered = learnMode && hoveredKey === `${btn.id}::secondary`;
            const pAssigned = lastAssignedKey === `${btn.id}::primary`;
            const sAssigned = lastAssignedKey === `${btn.id}::secondary`;

            return (
              <div
                key={btn.id}
                className={`${getButtonSpanClass(btn.width)} ${getDualHeightClass(
                  btn.height,
                  dualOrientation
                )} bg-zinc-800/90 rounded-2xl p-1 flex ${
                  isVertical ? 'flex-col' : 'flex-row items-stretch'
                } gap-1`}
              >
                <button
                  type="button"
                  title={
                    learnMode
                      ? `${btn.label} ${pLabel}: ${btn.signal.protocol} ${btn.signal.code} (${btn.signal.bits}b)`
                      : undefined
                  }
                  onMouseEnter={() => {
                    if (!learnMode) return;
                    setHoveredKey(`${btn.id}::primary`);
                    onHoverSignal?.({ label: `${btn.label} ${pLabel}`.trim(), signal: btn.signal });
                  }}
                  onMouseLeave={() => {
                    if (!learnMode) return;
                    setHoveredKey(null);
                    onHoverSignal?.(null);
                  }}
                  onFocus={() => {
                    if (!learnMode) return;
                    setHoveredKey(`${btn.id}::primary`);
                    onHoverSignal?.({ label: `${btn.label} ${pLabel}`.trim(), signal: btn.signal });
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    startHoldRepeat({
                      ...btn,
                      label: `${btn.label} ${pLabel}`.trim(),
                      role: btn.id === 'ac-temp-dual' ? 'temp_down' : btn.role,
                    });
                  }}
                  onPointerUp={clearHoldTimers}
                  onPointerLeave={clearHoldTimers}
                  onPointerCancel={clearHoldTimers}
                  onBlur={() => {
                    clearHoldTimers();
                    if (!learnMode) return;
                    setHoveredKey(null);
                    onHoverSignal?.(null);
                  }}
                  onClick={() => {
                    if (didHoldRef.current) {
                      didHoldRef.current = false;
                      return;
                    }
                    if (learnMode) {
                      onLearnClick?.(btn, 'primary');
                      return;
                    }
                    onPressButton({
                      ...btn,
                      label: `${btn.label} ${pLabel}`.trim(),
                      role: btn.id === 'ac-temp-dual' ? 'temp_down' : btn.role,
                    });
                  }}
                  aria-label={`${btn.label} ${pLabel}`}
                  className={`flex-1 min-h-[38px] min-w-[38px] rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-semibold text-sm flex flex-col items-center justify-center transition-all cursor-pointer ${
                    pAssigned
                      ? 'ring-2 ring-emerald-400 bg-emerald-950/60'
                      : learnMode && hasCapturedSignal
                        ? 'ring-1 ring-emerald-500/45 hover:ring-2 hover:ring-emerald-400'
                        : learnMode
                          ? 'hover:ring-1 hover:ring-orange-400'
                          : ''
                  }`}
                >
                  {pHovered ? (
                    <span className="text-[9.5px] font-mono text-orange-300 leading-tight px-0.5 truncate max-w-full">
                      {btn.signal.code}
                    </span>
                  ) : pLabel === '+' ? (
                    <Plus className="w-4 h-4" />
                  ) : pLabel === '-' ? (
                    <Minus className="w-4 h-4" />
                  ) : (
                    <span className="text-xs truncate px-1">{pLabel}</span>
                  )}
                </button>

                <div
                  className={`flex items-center justify-center text-zinc-400 select-none ${
                    isVertical ? 'py-0.5 px-0.5 text-[10px]' : 'px-1.5 text-[11px]'
                  } font-medium truncate`}
                >
                  {btn.label}
                </div>

                <button
                  type="button"
                  title={
                    learnMode
                      ? `${btn.label} ${sLabel}: ${btn.secondarySignal!.protocol} ${btn.secondarySignal!.code} (${btn.secondarySignal!.bits}b)`
                      : undefined
                  }
                  onMouseEnter={() => {
                    if (!learnMode) return;
                    setHoveredKey(`${btn.id}::secondary`);
                    onHoverSignal?.({
                      label: `${btn.label} ${sLabel}`.trim(),
                      signal: btn.secondarySignal!,
                    });
                  }}
                  onMouseLeave={() => {
                    if (!learnMode) return;
                    setHoveredKey(null);
                    onHoverSignal?.(null);
                  }}
                  onFocus={() => {
                    if (!learnMode) return;
                    setHoveredKey(`${btn.id}::secondary`);
                    onHoverSignal?.({
                      label: `${btn.label} ${sLabel}`.trim(),
                      signal: btn.secondarySignal!,
                    });
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === 'mouse') return;
                    startHoldRepeat({
                      ...btn,
                      label: `${btn.label} ${sLabel}`.trim(),
                      role: btn.id === 'ac-temp-dual' ? 'temp_up' : btn.role,
                      signal: btn.secondarySignal!,
                    });
                  }}
                  onPointerUp={clearHoldTimers}
                  onPointerLeave={clearHoldTimers}
                  onPointerCancel={clearHoldTimers}
                  onBlur={() => {
                    clearHoldTimers();
                    if (!learnMode) return;
                    setHoveredKey(null);
                    onHoverSignal?.(null);
                  }}
                  onClick={() => {
                    if (didHoldRef.current) {
                      didHoldRef.current = false;
                      return;
                    }
                    if (learnMode) {
                      onLearnClick?.(btn, 'secondary');
                      return;
                    }
                    onPressButton({
                      ...btn,
                      label: `${btn.label} ${sLabel}`.trim(),
                      role: btn.id === 'ac-temp-dual' ? 'temp_up' : btn.role,
                      signal: btn.secondarySignal!,
                    });
                  }}
                  aria-label={`${btn.label} ${sLabel}`}
                  className={`flex-1 min-h-[38px] min-w-[38px] rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-semibold text-sm flex flex-col items-center justify-center transition-all cursor-pointer ${
                    sAssigned
                      ? 'ring-2 ring-emerald-400 bg-emerald-950/60'
                      : learnMode && hasCapturedSignal
                        ? 'ring-1 ring-emerald-500/45 hover:ring-2 hover:ring-emerald-400'
                        : learnMode
                          ? 'hover:ring-1 hover:ring-orange-400'
                          : ''
                  }`}
                >
                  {sHovered ? (
                    <span className="text-[9.5px] font-mono text-orange-300 leading-tight px-0.5 truncate max-w-full">
                      {btn.secondarySignal!.code}
                    </span>
                  ) : sLabel === '+' ? (
                    <Plus className="w-4 h-4" />
                  ) : sLabel === '-' ? (
                    <Minus className="w-4 h-4" />
                  ) : (
                    <span className="text-xs truncate px-1">{sLabel}</span>
                  )}
                </button>
              </div>
            );
          }

          const isAccent = !isSpacer && (btn.accent ?? btn.role === 'power');
          const isOk = btn.role === 'ok';
          const customIconEl =
            btn.customIcon && btn.customIcon !== 'none' ? renderCustomIcon(btn.customIcon) : null;
          const icon = customIconEl ?? renderRoleIcon(btn.role);
          const colorDef = btn.color ? COLOR_SWATCHES.find((c) => c.id === btn.color) : null;

          const baseStyle = isSpacer
            ? 'border border-dashed border-zinc-700 bg-zinc-950/60 hover:bg-zinc-900 text-zinc-400'
            : colorDef && colorDef.id !== 'default'
              ? colorDef.btnClass
              : isAccent
                ? 'bg-orange-600 hover:bg-orange-500 text-white'
                : isOk
                  ? 'bg-zinc-700 hover:bg-zinc-600 text-white font-bold'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100';

          const isNonIr =
            isSpacer ||
            btn.role === 'macro' ||
            btn.role === 'timer' ||
            btn.role === 'timer_cancel';
          const isSingleHovered = learnMode && !isNonIr && hoveredKey === btn.id;
          const isSingleAssigned = lastAssignedKey === btn.id;

          return (
            <button
              key={btn.id}
              type="button"
              draggable={editMode}
              title={
                learnMode && !isNonIr
                  ? `${btn.label}: ${btn.signal.protocol} ${btn.signal.code} (${btn.signal.bits}b)`
                  : undefined
              }
              onMouseEnter={() => {
                if (!learnMode || isNonIr) return;
                setHoveredKey(btn.id);
                onHoverSignal?.({ label: btn.label, signal: btn.signal });
              }}
              onMouseLeave={() => {
                if (!learnMode) return;
                setHoveredKey(null);
                onHoverSignal?.(null);
              }}
              onFocus={() => {
                if (!learnMode || isNonIr) return;
                setHoveredKey(btn.id);
                onHoverSignal?.({ label: btn.label, signal: btn.signal });
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                startHoldRepeat(btn);
              }}
              onPointerUp={clearHoldTimers}
              onPointerLeave={clearHoldTimers}
              onPointerCancel={clearHoldTimers}
              onBlur={() => {
                clearHoldTimers();
                if (!learnMode) return;
                setHoveredKey(null);
                onHoverSignal?.(null);
              }}
              onDragStart={(e) => {
                if (!editMode) return;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(index));
                setDragIndex(index);
                onSelectButton(btn.id);
              }}
              onDragOver={(e) => {
                if (!editMode || dragIndex === null) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setOverIndex(index);
              }}
              onDragLeave={() => {
                if (overIndex === index) setOverIndex(null);
              }}
              onDrop={(e) => {
                if (!editMode || dragIndex === null) return;
                e.preventDefault();
                if (dragIndex !== index) {
                  onReorderButtons(dragIndex, index);
                }
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              onClick={() => {
                if (didHoldRef.current) {
                  didHoldRef.current = false;
                  return;
                }
                if (learnMode && !editMode) {
                  if (!isNonIr) onLearnClick?.(btn, 'primary');
                  return;
                }
                if (!editMode) {
                  onPressButton(btn);
                  return;
                }
                if (swapSourceId) {
                  if (swapSourceId !== btn.id) {
                    const fromIdx = buttons.findIndex((b) => b.id === swapSourceId);
                    if (fromIdx >= 0) {
                      onReorderButtons(fromIdx, index);
                    }
                  }
                  setSwapSourceId(null);
                  onSelectButton(btn.id);
                  return;
                }
                onSelectButton(btn.id);
              }}
              className={`${getButtonSpanClass(btn.width)} ${
                isDual && btn.height === 'double'
                  ? 'min-h-[122px] row-span-2 h-full'
                  : getButtonHeightClass(btn.height)
              } ${baseStyle} relative ${
                btn.width === 'quarter' ? 'px-1.5' : 'px-2.5'
              } py-2 rounded-2xl active:scale-[0.97] transition-all duration-100 flex ${
                isSingleHovered ? 'flex-col gap-0.5' : 'items-center gap-1'
              } items-center justify-center overflow-hidden cursor-pointer ${
                editMode && isSelected
                  ? 'ring-2 ring-orange-400 ring-offset-2 ring-offset-zinc-900'
                  : ''
              } ${
                learnMode && !isNonIr && isSingleAssigned
                  ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-900'
                  : learnMode && !isNonIr && hasCapturedSignal
                    ? 'ring-1 ring-emerald-500/45 hover:ring-2 hover:ring-emerald-400'
                    : learnMode && !isNonIr
                      ? 'hover:ring-1 hover:ring-orange-400'
                      : ''
              } ${
                editMode && swapSourceId && swapSourceId !== btn.id
                  ? 'outline-1 outline-dashed outline-zinc-500'
                  : ''
              } ${
                editMode && overIndex === index && dragIndex !== index
                  ? 'outline-2 outline-dashed outline-white/70'
                  : ''
              }`}
            >
              {editMode && (
                <GripVertical
                  aria-hidden="true"
                  className="w-3.5 h-3.5 opacity-55 shrink-0"
                />
              )}
              {!isSingleHovered && icon}
              <span
                className={`${
                  btn.width === 'quarter'
                    ? 'text-[10.5px] leading-tight text-center break-words'
                    : compactText
                      ? 'text-[11px] truncate'
                      : 'text-xs truncate'
                } font-medium`}
              >
                {isDual
                  ? `${btn.label} (${btn.primaryLabel || '+'} / ${btn.secondaryLabel || '-'})`
                  : btn.label}
              </span>
              {isSingleHovered && (
                <span className="text-[9.5px] font-mono text-orange-300 leading-none truncate max-w-full">
                  {btn.signal.code}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Wbudowany edytor układu i wielkości — działa na telefonie w PWA i w symulatorze */}
      {editMode && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5 space-y-3 text-zinc-100">
          {selectedButton ? (
            <>
              <div className="flex items-center justify-between gap-2">
                {selectedButton.role === 'spacer' ? (
                  <div className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1 text-xs font-medium bg-zinc-900 border border-dashed border-zinc-700 rounded-lg text-zinc-400 flex items-center truncate">
                    {t('grid.spacerLong')}
                  </div>
                ) : (
                  <input
                    type="text"
                    aria-label={t('grid.selectedNameAria')}
                    value={selectedButton.label}
                    onChange={(e) =>
                      onUpdateButton({ ...selectedButton, label: e.target.value })
                    }
                    className="flex-1 min-w-0 min-h-[38px] px-2.5 py-1 text-xs font-medium bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                  />
                )}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSwapSourceId((prev) =>
                        prev === selectedButton.id ? null : selectedButton.id
                      )
                    }
                    title={t('grid.swapTitle')}
                    aria-label={t('grid.swapAria')}
                    className={`min-h-[38px] px-2.5 flex items-center justify-center gap-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      swapSourceId === selectedButton.id
                        ? 'bg-orange-600 text-white'
                        : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{swapSourceId === selectedButton.id ? t('grid.swapPickTarget') : t('grid.swap')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(-1)}
                    disabled={selectedIndex <= 0}
                    aria-label={t('grid.movePrevAria')}
                    className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(1)}
                    disabled={selectedIndex >= buttons.length - 1}
                    aria-label={t('grid.moveNextAria')}
                    className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selectedButton.role === 'dual' && (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="block text-[11px] text-zinc-400 mb-1">{t('grid.buttonN', { n: 1 })}</span>
                    <input
                      type="text"
                      value={selectedButton.primaryLabel ?? '+'}
                      onChange={(e) =>
                        onUpdateButton({ ...selectedButton, primaryLabel: e.target.value })
                      }
                      className="w-full min-h-[34px] px-2 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] text-zinc-400 mb-1">{t('grid.buttonN', { n: 2 })}</span>
                    <input
                      type="text"
                      value={selectedButton.secondaryLabel ?? '-'}
                      onChange={(e) =>
                        onUpdateButton({ ...selectedButton, secondaryLabel: e.target.value })
                      }
                      className="w-full min-h-[34px] px-2 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] text-zinc-400 mb-1">{t('grid.layout')}</span>
                    <div className="grid grid-cols-2 gap-1 bg-zinc-900 p-1 rounded-lg">
                      {(
                        [
                          ['vertical', t('grid.orientVert')],
                          ['horizontal', t('grid.orientHoriz')],
                        ] as const
                      ).map(([ori, lbl]) => (
                        <button
                          key={ori}
                          type="button"
                          onClick={() =>
                            onUpdateButton({ ...selectedButton, dualOrientation: ori })
                          }
                          className={`min-h-[26px] text-[10px] font-semibold rounded-md cursor-pointer ${
                            (selectedButton.dualOrientation ?? 'vertical') === ori
                              ? 'bg-orange-600 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] text-zinc-400 mb-1">{t('grid.width')}</span>
                  <div className="grid grid-cols-5 gap-1 bg-zinc-900 p-1 rounded-lg">
                    {WIDTH_OPTIONS.map((opt) => {
                      const active = (selectedButton.width ?? 'third') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateButton({ ...selectedButton, width: opt.id })
                          }
                          className={`min-h-[32px] text-[10px] font-mono font-semibold rounded-md cursor-pointer ${
                            active
                              ? 'bg-orange-600 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] text-zinc-400 mb-1">{t('grid.height')}</span>
                  <div
                    className={`grid ${
                      selectedButton.role === 'dual' ? 'grid-cols-4' : 'grid-cols-3'
                    } gap-1 bg-zinc-900 p-1 rounded-lg`}
                  >
                    {HEIGHT_OPTIONS.filter(
                      (opt) => !opt.dualOnly || selectedButton.role === 'dual'
                    ).map((opt) => {
                      const active = (selectedButton.height ?? 'normal') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateButton({ ...selectedButton, height: opt.id })
                          }
                          className={`min-h-[32px] text-[10px] font-medium rounded-md cursor-pointer ${
                            active
                              ? 'bg-orange-600 text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.labelKey ? t(opt.labelKey) : '2×'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {selectedButton.role !== 'spacer' && selectedButton.role !== 'dual' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-400">{t('grid.color')}</span>
                    <div className="flex items-center gap-1.5">
                      {COLOR_SWATCHES.map((swatch) => {
                        const effectiveColor: ButtonColor =
                          selectedButton.color ??
                          ((selectedButton.accent ?? selectedButton.role === 'power')
                            ? 'orange'
                            : 'default');
                        const isChosen = effectiveColor === swatch.id;
                        const swatchLabel = t(swatch.labelKey);
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={swatchLabel}
                            aria-label={t('grid.colorAria', { name: swatchLabel })}
                            onClick={() =>
                              onUpdateButton({
                                ...selectedButton,
                                color: swatch.id,
                                accent: swatch.id === 'orange',
                              })
                            }
                            className={`w-6 h-6 rounded-full ${swatch.dot} transition-transform cursor-pointer ${
                              isChosen
                                ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-950 scale-110'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {selectedButton.role === 'macro' && (
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                  <span className="block text-[11px] text-zinc-400">{t('grid.macroToRun')}</span>
                  {macros.length === 0 ? (
                    <p className="text-[11px] text-zinc-500">
                      {t('grid.macroEmptyBefore')} <strong className="text-zinc-300">{t('extras.macros')}</strong> {t('grid.macroEmptyAfter')}
                    </p>
                  ) : (
                    <select
                      aria-label={t('grid.selectMacroAria')}
                      value={selectedButton.macroId ?? ''}
                      onChange={(e) => {
                        const found = macros.find((m) => m.id === e.target.value);
                        onUpdateButton({
                          ...selectedButton,
                          macroId: e.target.value || undefined,
                          label:
                            found &&
                            (selectedButton.label === 'Makro' ||
                              selectedButton.label === 'Macro' ||
                              selectedButton.label === t('grid.macroDefaultLabel'))
                              ? found.name
                              : selectedButton.label,
                        });
                      }}
                      className="w-full min-h-[36px] px-2.5 text-xs bg-zinc-950 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    >
                      <option value="">{t('grid.selectMacroPlaceholder')}</option>
                      {macros.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.steps.length})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {selectedButton.role === 'timer' && (
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-zinc-400 whitespace-nowrap">{t('grid.timerTimeMin')}</span>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={selectedButton.timerMinutes ?? 30}
                      onChange={(e) =>
                        onUpdateButton({
                          ...selectedButton,
                          timerMinutes: Math.max(1, Number(e.target.value) || 30),
                        })
                      }
                      className="w-20 min-h-[34px] px-2 text-xs font-mono bg-zinc-950 border border-zinc-700 rounded-lg text-white"
                    />
                    <div className="flex gap-1 flex-1 justify-end">
                      {[15, 30, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            onUpdateButton({
                              ...selectedButton,
                              timerMinutes: m,
                              label: t('grid.timerLabel', { minutes: m }),
                            })
                          }
                          className={`px-2 min-h-[30px] text-[10px] font-semibold rounded-md cursor-pointer ${
                            (selectedButton.timerMinutes ?? 30) === m
                              ? 'bg-orange-600 text-white'
                              : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block text-[11px] text-zinc-400 mb-1">
                      {t('grid.timerTargetLabel')}
                    </span>
                    <select
                      aria-label={t('grid.timerTargetAria')}
                      value={
                        selectedButton.timerTargetPart === 'secondary' &&
                        selectedButton.timerTargetButtonId
                          ? `${selectedButton.timerTargetButtonId}::secondary`
                          : selectedButton.timerTargetButtonId ?? ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw.endsWith('::secondary')) {
                          onUpdateButton({
                            ...selectedButton,
                            timerTargetButtonId: raw.slice(0, -'::secondary'.length),
                            timerTargetPart: 'secondary',
                          });
                        } else {
                          onUpdateButton({
                            ...selectedButton,
                            timerTargetButtonId: raw || undefined,
                            timerTargetPart: 'primary',
                          });
                        }
                      }}
                      className="w-full min-h-[36px] px-2.5 text-xs bg-zinc-950 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    >
                      <option value="">{t('grid.timerTargetDefault')}</option>
                      {buttons
                        .filter(
                          (b) =>
                            b.role !== 'spacer' &&
                            b.role !== 'macro' &&
                            b.role !== 'timer' &&
                            b.role !== 'timer_cancel'
                        )
                        .flatMap((b) =>
                          b.role === 'dual' && b.secondarySignal
                            ? [
                                <option key={`${b.id}::p`} value={b.id}>
                                  {b.label} ({b.primaryLabel || '+'})
                                </option>,
                                <option key={`${b.id}::s`} value={`${b.id}::secondary`}>
                                  {b.label} ({b.secondaryLabel || '-'})
                                </option>,
                              ]
                            : [
                                <option key={b.id} value={b.id}>
                                  {b.label}
                                </option>,
                              ]
                        )}
                    </select>
                  </div>
                </div>
              )}

              {selectedButton.role === 'timer_cancel' && (
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400">
                  {t('grid.timerCancelHint')}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {selectedButton.role !== 'spacer' && selectedButton.role !== 'dual' ? (
                  <button
                    type="button"
                    onClick={() => setShowIconPicker((v) => !v)}
                    className={`min-h-[38px] px-3 text-[11px] font-medium rounded-lg border cursor-pointer ${
                      showIconPicker || (selectedButton.customIcon && selectedButton.customIcon !== 'none')
                        ? 'border-orange-500 text-orange-400 bg-orange-950/40'
                        : 'border-zinc-700 text-zinc-300 bg-zinc-900'
                    }`}
                  >
                    {t('grid.icon')}
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500">
                    {selectedButton.role === 'dual'
                      ? t('grid.dualHint')
                      : t('grid.spacerHiddenHint')}
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  {onToggleFavorite && selectedButton.role !== 'spacer' &&
                    (selectedButton.role === 'dual' && selectedButton.secondarySignal ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(selectedButton.id, 'primary')}
                          title={t('grid.pinToFavs')}
                          className={`min-h-[38px] px-2 text-[11px] font-medium rounded-lg border flex items-center gap-1 cursor-pointer ${
                            isFavorite?.(selectedButton.id, 'primary')
                              ? 'border-amber-500 text-amber-300 bg-amber-950/50'
                              : 'text-zinc-300 bg-zinc-900 border-zinc-700 hover:bg-zinc-800'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFavorite?.(selectedButton.id, 'primary') ? 'fill-amber-400' : ''}`} />
                          <span>{selectedButton.primaryLabel || '+'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(selectedButton.id, 'secondary')}
                          title={t('grid.pinToFavs')}
                          className={`min-h-[38px] px-2 text-[11px] font-medium rounded-lg border flex items-center gap-1 cursor-pointer ${
                            isFavorite?.(selectedButton.id, 'secondary')
                              ? 'border-amber-500 text-amber-300 bg-amber-950/50'
                              : 'text-zinc-300 bg-zinc-900 border-zinc-700 hover:bg-zinc-800'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFavorite?.(selectedButton.id, 'secondary') ? 'fill-amber-400' : ''}`} />
                          <span>{selectedButton.secondaryLabel || '-'}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(selectedButton.id, 'primary')}
                        title={t('grid.pinToFavs')}
                        className={`min-h-[38px] px-2.5 text-[11px] font-medium rounded-lg border flex items-center gap-1 cursor-pointer ${
                          isFavorite?.(selectedButton.id, 'primary')
                            ? 'border-amber-500 text-amber-300 bg-amber-950/50'
                            : 'text-zinc-300 bg-zinc-900 border-zinc-700 hover:bg-zinc-800'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isFavorite?.(selectedButton.id, 'primary') ? 'fill-amber-400' : ''}`} />
                        <span>{isFavorite?.(selectedButton.id, 'primary') ? t('grid.favActive') : t('grid.pin')}</span>
                      </button>
                    ))}
                  {selectedButton.role !== 'spacer' &&
                    selectedButton.role !== 'macro' &&
                    selectedButton.role !== 'timer' &&
                    selectedButton.role !== 'timer_cancel' && (
                      <button
                        type="button"
                        onClick={() => setShowIrCodes((v) => !v)}
                        className={`min-h-[38px] px-2.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                          showIrCodes
                            ? 'border-orange-500 text-orange-400 bg-orange-950/40'
                            : 'text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border-zinc-700'
                        }`}
                      >
                        {t('grid.irCode')}
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={handleQuickAddSpacer}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg cursor-pointer"
                  >
                    {t('grid.addSpacer')}
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAddDual}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg cursor-pointer"
                  >
                    {t('grid.addDual')}
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAddMacro}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-violet-200 bg-violet-950/60 hover:bg-violet-900/60 border border-violet-700/70 rounded-lg cursor-pointer"
                  >
                    {t('grid.addMacro')}
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAddTimer}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-blue-200 bg-blue-950/60 hover:bg-blue-900/60 border border-blue-700/70 rounded-lg cursor-pointer"
                  >
                    {t('grid.addTimer')}
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAddTimerCancel}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-red-200 bg-red-950/60 hover:bg-red-900/60 border border-red-700/70 rounded-lg cursor-pointer"
                  >
                    {t('grid.addTimerCancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="min-h-[38px] px-3 text-[11px] font-semibold text-zinc-900 bg-zinc-100 hover:bg-white rounded-lg cursor-pointer"
                  >
                    {t('grid.addNew')}
                  </button>
                  {buttons.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallback = buttons.find((b) => b.id !== selectedButton.id);
                        onDeleteButton(selectedButton.id);
                        if (fallback) onSelectButton(fallback.id);
                      }}
                      aria-label={t('grid.deleteAria')}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-red-400 bg-zinc-900 hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {showIconPicker && selectedButton.role !== 'spacer' && selectedButton.role !== 'dual' && (
                <div className="pt-2 border-t border-zinc-800">
                  <span className="block text-[11px] text-zinc-400 mb-2">{t('grid.pickIcon')}</span>
                  <div className="grid grid-cols-7 gap-1.5">
                    {CUSTOM_ICON_LIST.map((item) => {
                      const active = (selectedButton.customIcon ?? 'none') === item.id;
                      const preview = renderCustomIcon(item.id);
                      const iconLabel = t(item.labelKey);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={iconLabel}
                          aria-label={t('grid.iconAria', { name: iconLabel })}
                          onClick={() =>
                            onUpdateButton({ ...selectedButton, customIcon: item.id })
                          }
                          className={`min-h-[36px] rounded-lg flex items-center justify-center text-[10px] font-medium cursor-pointer border transition-colors ${
                            active
                              ? 'bg-orange-600 text-white border-orange-500'
                              : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                          }`}
                        >
                          {preview ?? t('grid.icon.none')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {showIrCodes &&
                selectedButton.role !== 'spacer' &&
                selectedButton.role !== 'macro' &&
                selectedButton.role !== 'timer' &&
                selectedButton.role !== 'timer_cancel' && (
                <div className="pt-2 border-t border-zinc-800 space-y-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      aria-label={t('grid.protocolAria')}
                      value={selectedButton.signal.protocol}
                      onChange={(e) =>
                        onUpdateButton({
                          ...selectedButton,
                          signal: {
                            ...selectedButton.signal,
                            protocol: e.target.value as IRProtocol,
                          },
                        })
                      }
                      className="min-h-[36px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    >
                      {getProtocolOptions(selectedButton.signal.protocol).map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label={t('grid.hexAria')}
                      value={selectedButton.signal.code}
                      onChange={(e) =>
                        onUpdateButton({
                          ...selectedButton,
                          signal: { ...selectedButton.signal, code: e.target.value },
                        })
                      }
                      placeholder="0x20DF10EF"
                      className="min-h-[36px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    />
                    <input
                      type="number"
                      aria-label={t('grid.bitsAria')}
                      min={8}
                      max={128}
                      value={selectedButton.signal.bits}
                      onChange={(e) =>
                        onUpdateButton({
                          ...selectedButton,
                          signal: {
                            ...selectedButton.signal,
                            bits: Number(e.target.value) || 32,
                          },
                        })
                      }
                      className="min-h-[36px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  {selectedButton.role === 'dual' && (
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        aria-label={t('grid.protocol2Aria')}
                        value={
                          selectedButton.secondarySignal?.protocol ??
                          selectedButton.signal.protocol
                        }
                        onChange={(e) =>
                          onUpdateButton({
                            ...selectedButton,
                            secondarySignal: {
                              protocol: e.target.value as IRProtocol,
                              code: selectedButton.secondarySignal?.code ?? '0x0',
                              bits: selectedButton.secondarySignal?.bits ?? 32,
                            },
                          })
                        }
                        className="min-h-[36px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                      >
                        {getProtocolOptions(
                          selectedButton.secondarySignal?.protocol ?? selectedButton.signal.protocol
                        ).map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        aria-label={t('grid.hex2Aria')}
                        value={selectedButton.secondarySignal?.code ?? '0x0'}
                        onChange={(e) =>
                          onUpdateButton({
                            ...selectedButton,
                            secondarySignal: {
                              protocol:
                                selectedButton.secondarySignal?.protocol ??
                                selectedButton.signal.protocol,
                              code: e.target.value,
                              bits: selectedButton.secondarySignal?.bits ?? 32,
                            },
                          })
                        }
                        placeholder={t('grid.hex2Placeholder')}
                        className="min-h-[36px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                      />
                      <input
                        type="number"
                        aria-label={t('grid.bits2Aria')}
                        min={8}
                        max={128}
                        value={selectedButton.secondarySignal?.bits ?? 32}
                        onChange={(e) =>
                          onUpdateButton({
                            ...selectedButton,
                            secondarySignal: {
                              protocol:
                                selectedButton.secondarySignal?.protocol ??
                                selectedButton.signal.protocol,
                              code: selectedButton.secondarySignal?.code ?? '0x0',
                              bits: Number(e.target.value) || 32,
                            },
                          })
                        }
                        className="min-h-[36px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1 border-t border-zinc-800/80">
                    <span className="block text-[10px] text-zinc-400">{t('grid.prontoLabel')}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={prontoInput}
                        onChange={(e) => {
                          setProntoInput(e.target.value);
                          setProntoError(null);
                        }}
                        placeholder="0000 006D 0022 0002 ..."
                        className="flex-1 min-w-0 min-h-[34px] px-2 text-[11px] font-mono bg-zinc-900 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-orange-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = parseProntoHex(prontoInput);
                          if (!parsed.ok) {
                            setProntoError(parsed.error);
                            return;
                          }
                          onUpdateButton({ ...selectedButton, signal: parsed.signal });
                          setProntoInput('');
                          setProntoError(null);
                        }}
                        className="min-h-[34px] px-2.5 text-[11px] font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg cursor-pointer shrink-0"
                      >
                        {t('grid.decode')}
                      </button>
                    </div>
                    {prontoError && (
                      <p className="text-[10px] text-red-400">{prontoError}</p>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleQuickAdd}
                className="min-h-[40px] rounded-xl bg-zinc-800 text-xs font-semibold text-white cursor-pointer"
              >
                {t('grid.addButton')}
              </button>
              <button
                type="button"
                onClick={handleQuickAddDual}
                className="min-h-[40px] rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                {t('grid.addDual')}
              </button>
              <button
                type="button"
                onClick={handleQuickAddSpacer}
                className="min-h-[40px] rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                {t('grid.addSpacer')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
