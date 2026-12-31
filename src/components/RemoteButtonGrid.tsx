import { useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Fan,
  GripVertical,
  Info,
  Menu,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  RotateCcw,
  SkipBack,
  SkipForward,
  Snowflake,
  Square,
  Trash2,
  Tv,
  VolumeX,
  Wind,
} from 'lucide-react';
import { ButtonHeight, ButtonRole, ButtonWidth, DualOrientation, RemoteButton } from '../types/ir';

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
  label: string;
  heightClass: string;
  dualOnly?: boolean;
}[] = [
  { id: 'compact', label: 'Mały', heightClass: 'min-h-[44px]' },
  { id: 'normal', label: 'Średni', heightClass: 'min-h-[56px]' },
  { id: 'tall', label: 'Duży', heightClass: 'min-h-[70px]' },
  { id: 'double', label: '2×', heightClass: 'min-h-[124px] row-span-2 h-full', dualOnly: true },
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
}: RemoteButtonGridProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [swapSourceId, setSwapSourceId] = useState<string | null>(null);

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
      label: `Przycisk ${buttons.length + 1}`,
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
    onAddButton(created);
    onSelectButton(created.id);
  };

  const handleQuickAddSpacer = () => {
    const created: RemoteButton = {
      id: `spc-${Date.now()}`,
      label: 'Puste pole',
      role: 'spacer',
      width: 'third',
      height: 'normal',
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
                  onClick={() =>
                    onPressButton({
                      ...btn,
                      label: `${btn.label} ${pLabel}`.trim(),
                      role: btn.id === 'ac-temp-dual' ? 'temp_down' : btn.role,
                    })
                  }
                  aria-label={`${btn.label} ${pLabel}`}
                  className="flex-1 min-h-[38px] min-w-[38px] rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-semibold text-sm flex items-center justify-center transition-transform cursor-pointer"
                >
                  {pLabel === '+' ? (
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
                  onClick={() =>
                    onPressButton({
                      ...btn,
                      label: `${btn.label} ${sLabel}`.trim(),
                      role: btn.id === 'ac-temp-dual' ? 'temp_up' : btn.role,
                      signal: btn.secondarySignal!,
                    })
                  }
                  aria-label={`${btn.label} ${sLabel}`}
                  className="flex-1 min-h-[38px] min-w-[38px] rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-semibold text-sm flex items-center justify-center transition-transform cursor-pointer"
                >
                  {sLabel === '+' ? (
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
          const icon = renderRoleIcon(btn.role);

          const baseStyle = isSpacer
            ? 'border border-dashed border-zinc-700 bg-zinc-950/60 hover:bg-zinc-900 text-zinc-400'
            : isAccent
              ? 'bg-orange-600 hover:bg-orange-500 text-white'
              : isOk
                ? 'bg-zinc-700 hover:bg-zinc-600 text-white font-bold'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100';

          return (
            <button
              key={btn.id}
              type="button"
              draggable={editMode}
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
              } py-2 rounded-2xl active:scale-[0.97] transition-all duration-100 flex items-center justify-center gap-1 overflow-hidden cursor-pointer ${
                editMode && isSelected
                  ? 'ring-2 ring-orange-400 ring-offset-2 ring-offset-zinc-900'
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
              {icon}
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
                    Puste pole (odstęp)
                  </div>
                ) : (
                  <input
                    type="text"
                    aria-label="Nazwa zaznaczonego przycisku"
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
                    title="Zamień miejscem z innym przyciskiem"
                    aria-label="Zamień miejscem"
                    className={`min-h-[38px] px-2.5 flex items-center justify-center gap-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                      swapSourceId === selectedButton.id
                        ? 'bg-orange-600 text-white'
                        : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>{swapSourceId === selectedButton.id ? 'Wybierz cel' : 'Zamień'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(-1)}
                    disabled={selectedIndex <= 0}
                    aria-label="Przesuń przycisk wcześniej"
                    className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(1)}
                    disabled={selectedIndex >= buttons.length - 1}
                    aria-label="Przesuń przycisk później"
                    className="min-w-[36px] min-h-[38px] flex items-center justify-center rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selectedButton.role === 'dual' && (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="block text-[11px] text-zinc-400 mb-1">Przycisk 1</span>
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
                    <span className="block text-[11px] text-zinc-400 mb-1">Przycisk 2</span>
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
                    <span className="block text-[11px] text-zinc-400 mb-1">Układ</span>
                    <div className="grid grid-cols-2 gap-1 bg-zinc-900 p-1 rounded-lg">
                      {(
                        [
                          ['vertical', 'Pion'],
                          ['horizontal', 'Poz'],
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
                  <span className="block text-[11px] text-zinc-400 mb-1">Szerokość</span>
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
                  <span className="block text-[11px] text-zinc-400 mb-1">Wysokość</span>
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
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {selectedButton.role !== 'spacer' && selectedButton.role !== 'dual' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateButton({
                        ...selectedButton,
                        accent: !(selectedButton.accent ?? selectedButton.role === 'power'),
                      })
                    }
                    className={`min-h-[38px] px-3 text-[11px] font-medium rounded-lg border cursor-pointer ${
                      selectedButton.accent ?? selectedButton.role === 'power'
                        ? 'border-orange-500 text-orange-400 bg-orange-950/40'
                        : 'border-zinc-700 text-zinc-300 bg-zinc-900'
                    }`}
                  >
                    Wyróżniony kolor
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500">
                    {selectedButton.role === 'dual'
                      ? 'Przycisk podwójny (+ / -)'
                      : 'Niewidoczne poza edycją'}
                  </span>
                )}

                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={handleQuickAddSpacer}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg cursor-pointer"
                  >
                    + Puste
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAddDual}
                    className="min-h-[38px] px-2.5 text-[11px] font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg cursor-pointer"
                  >
                    + Podwójny
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="min-h-[38px] px-3 text-[11px] font-semibold text-zinc-900 bg-zinc-100 hover:bg-white rounded-lg cursor-pointer"
                  >
                    + Nowy
                  </button>
                  {buttons.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const fallback = buttons.find((b) => b.id !== selectedButton.id);
                        onDeleteButton(selectedButton.id);
                        if (fallback) onSelectButton(fallback.id);
                      }}
                      aria-label="Usuń przycisk"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-red-400 bg-zinc-900 hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleQuickAdd}
                className="min-h-[40px] rounded-xl bg-zinc-800 text-xs font-semibold text-white cursor-pointer"
              >
                + Przycisk
              </button>
              <button
                type="button"
                onClick={handleQuickAddDual}
                className="min-h-[40px] rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                + Podwójny
              </button>
              <button
                type="button"
                onClick={handleQuickAddSpacer}
                className="min-h-[40px] rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer"
              >
                + Puste
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
