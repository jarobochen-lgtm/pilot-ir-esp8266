import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  DoorOpen,
  Pencil,
  Plus,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { ConnectionSettings, RemoteDevice, RoomConfig } from '../types/ir';
import { normalizeEndpointUrl, pingEsp8266 } from '../utils/espClient';
import { filterEndpointInput, isValidEndpointInput } from '../utils/networkValidation';
import { useI18n } from '../i18n';

export interface RoomManagerProps {
  roomConfigs: RoomConfig[];
  devices: RemoteDevice[];
  connection: ConnectionSettings;
  apIpFallback: string;
  onSaveRoom: (room: RoomConfig, previousName?: string) => void;
  onDeleteRoom: (roomId: string) => void;
}

function sanitizeRoomEndpointInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return normalizeEndpointUrl(trimmed);
}

export function RoomManagerList({
  roomConfigs,
  devices,
  connection,
  apIpFallback,
  onSaveRoom,
  onDeleteRoom,
}: RoomManagerProps) {
  const { t, tPlural } = useI18n();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newError, setNewError] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [testState, setTestState] = useState<
    Record<string, { busy: boolean; ok?: boolean; text?: string }>
  >({});

  // Merge configured rooms with any room names present on devices
  const mergedRooms: (RoomConfig & { deviceCount: number; implicit?: boolean })[] = (() => {
    const out: (RoomConfig & { deviceCount: number; implicit?: boolean })[] = roomConfigs.map(
      (rc) => ({
        ...rc,
        deviceCount: devices.filter(
          (d) => d.room.trim().toLowerCase() === rc.name.trim().toLowerCase()
        ).length,
      })
    );
    const seen = new Set(out.map((r) => r.name.trim().toLowerCase()));
    for (const dev of devices) {
      const rName = dev.room.trim();
      const key = rName.toLowerCase();
      if (!rName || seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `room-implicit-${key}`,
        name: rName,
        endpointUrl: '',
        deviceCount: devices.filter((d) => d.room.trim().toLowerCase() === key).length,
        implicit: true,
      });
    }
    return out;
  })();

  const startEdit = (room: RoomConfig) => {
    setEditingId(room.id);
    setEditName(room.name);
    setEditUrl(room.endpointUrl);
    setEditError(null);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = (room: RoomConfig & { implicit?: boolean }) => {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      setEditError(t('rooms.errEmpty'));
      return;
    }
    const lower = trimmedName.toLowerCase();
    const duplicate = mergedRooms.some(
      (other) => other.id !== room.id && other.name.trim().toLowerCase() === lower
    );
    if (duplicate) {
      setEditError(t('rooms.errDuplicate'));
      return;
    }
    if (editUrl.trim() && !isValidEndpointInput(editUrl)) {
      setEditError(t('rooms.errInvalidUrl'));
      return;
    }
    const normalizedUrl = sanitizeRoomEndpointInput(editUrl);
    onSaveRoom(
      {
        id: room.implicit ? `room-${Date.now()}` : room.id,
        name: trimmedName,
        endpointUrl: normalizedUrl,
      },
      room.name
    );
    setEditingId(null);
    setEditError(null);
  };

  const handleAddRoom = () => {
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setNewError(t('rooms.errEmptyNew'));
      return;
    }
    const lower = trimmedName.toLowerCase();
    if (mergedRooms.some((r) => r.name.trim().toLowerCase() === lower)) {
      setNewError(t('rooms.errDuplicate'));
      return;
    }
    if (newUrl.trim() && !isValidEndpointInput(newUrl)) {
      setNewError(t('rooms.errInvalidUrl'));
      return;
    }
    const normalizedUrl = sanitizeRoomEndpointInput(newUrl);
    onSaveRoom({
      id: `room-${Date.now()}`,
      name: trimmedName,
      endpointUrl: normalizedUrl,
    });
    setNewName('');
    setNewUrl('');
    setNewError(null);
  };

  const handleTestRoom = async (room: RoomConfig) => {
    const targetUrl = room.endpointUrl.trim()
      ? normalizeEndpointUrl(room.endpointUrl)
      : normalizeEndpointUrl(connection.endpointUrl);

    setTestState((prev) => ({ ...prev, [room.id]: { busy: true } }));
    const res = await pingEsp8266(
      {
        endpointUrl: targetUrl,
        mode: 'hardware',
        timeoutMs: Math.max(2000, connection.timeoutMs),
        strictEndpoint: !!room.endpointUrl.trim(),
      },
      apIpFallback
    );
    if (res.ok && res.info) {
      const ipLabel = res.info.staConnected && res.info.staIp ? res.info.staIp : res.info.ip;
      setTestState((prev) => ({
        ...prev,
        [room.id]: {
          busy: false,
          ok: true,
          text: t('rooms.connected', {
            ip: ipLabel,
            rssi: res.info?.staRssi ? `, ${res.info.staRssi} dBm` : '',
          }),
        },
      }));
    } else {
      setTestState((prev) => ({
        ...prev,
        [room.id]: {
          busy: false,
          ok: false,
          text: res.error ?? t('rooms.noResponse', { url: targetUrl }),
        },
      }));
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {mergedRooms.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-1">
            {t('rooms.empty')}
          </p>
        ) : (
          mergedRooms.map((room) => {
            const isEditing = editingId === room.id;
            const isConfirmingDelete = confirmDeleteId === room.id;
            const status = testState[room.id];

            if (isEditing) {
              return (
                <div
                  key={room.id}
                  className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-orange-300 dark:border-orange-700/70 space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {t('rooms.nameLabel')}
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => {
                          setEditName(e.target.value);
                          setEditError(null);
                        }}
                        placeholder={t('rooms.namePlaceholder')}
                        className="w-full min-h-[38px] px-3 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:border-orange-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {t('rooms.urlLabel')}
                      </label>
                      <input
                        type="text"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={editUrl}
                        onChange={(e) => {
                          setEditUrl(filterEndpointInput(e.target.value));
                          setEditError(null);
                        }}
                        placeholder="http://192.168.1.50"
                        className="w-full min-h-[38px] px-3 text-xs font-mono bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:border-orange-600"
                      />
                    </div>
                  </div>
                  {editError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{editError}</p>
                  )}
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditError(null);
                      }}
                      className="min-h-[34px] px-3 text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                    >
                      {t('app.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(room)}
                      className="min-h-[34px] px-3.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t('app.save')}</span>
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={room.id}
                className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {room.name}
                      </span>
                      <span className="text-[10.5px] text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                        {tPlural('plural.remote', room.deviceCount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono min-w-0">
                      <Wifi
                        className={`w-3 h-3 shrink-0 ${
                          room.endpointUrl.trim()
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-zinc-400'
                        }`}
                      />
                      <span
                        className={`truncate ${
                          room.endpointUrl.trim()
                            ? 'text-zinc-800 dark:text-zinc-200'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {room.endpointUrl.trim()
                          ? room.endpointUrl
                          : t('rooms.defaultAddr', {
                              host: connection.endpointUrl.replace(/^https?:\/\//, ''),
                            })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={status?.busy}
                      onClick={() => void handleTestRoom(room)}
                      title={t('conn.test')}
                      className="min-h-[32px] px-2 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Activity className="w-3 h-3" />
                      <span>{status?.busy ? '...' : t('rooms.test')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(room)}
                      aria-label={t('rooms.editAria', { name: room.name })}
                      title={t('rooms.editTitle')}
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {!room.implicit && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) => (prev === room.id ? null : room.id))
                        }
                        aria-label={t('rooms.deleteAria', { name: room.name })}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-red-600 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {status && !status.busy && status.text && (
                  <div
                    className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg ${
                      status.ok
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
                    }`}
                  >
                    {status.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="min-w-0 break-words">{status.text}</span>
                  </div>
                )}

                {isConfirmingDelete && !room.implicit && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-[11px]">
                    <span className="text-red-900 dark:text-red-200 truncate">
                      {t('rooms.deleteConfirm', { name: room.name })}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRoom(room.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-0.5 rounded bg-red-600 text-white font-semibold cursor-pointer"
                      >
                        {t('app.yes')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                      >
                        {t('app.no')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add new room form */}
      <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            placeholder={t('rooms.newNamePlaceholder')}
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setNewError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddRoom();
              }
            }}
            className="w-full min-h-[38px] px-3 text-xs bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
          />
          <input
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t('rooms.newUrlPlaceholder')}
            value={newUrl}
            onChange={(e) => {
              setNewUrl(filterEndpointInput(e.target.value));
              setNewError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddRoom();
              }
            }}
            className="w-full min-h-[38px] px-3 text-xs font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
          />
        </div>
        {newError && <p className="text-[11px] text-red-600 dark:text-red-400">{newError}</p>}
        <button
          type="button"
          onClick={handleAddRoom}
          className="w-full min-h-[38px] px-3 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('rooms.addBtn')}</span>
        </button>
      </div>
    </div>
  );
}

interface RoomManagerModalProps extends RoomManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RoomManagerModal({
  isOpen,
  onClose,
  ...props
}: RoomManagerModalProps) {
  const { t } = useI18n();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-600/10 text-orange-600 flex items-center justify-center shrink-0">
              <DoorOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {t('rooms.modalTitle')}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {t('rooms.modalSubtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          <RoomManagerList {...props} />
        </div>
      </div>
    </div>
  );
}
