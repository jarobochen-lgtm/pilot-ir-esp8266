import { useEffect, useState } from 'react';
import { Check, Download, X } from 'lucide-react';
import { RemoteDevice } from '../types/ir';
import { useI18n } from '../i18n';

interface ImportRemoteModalProps {
  isOpen: boolean;
  devices: RemoteDevice[];
  fileName: string;
  onConfirm: (selectedDevices: RemoteDevice[]) => void;
  onClose: () => void;
}

export function ImportRemoteModal({
  isOpen,
  devices,
  fileName,
  onConfirm,
  onClose,
}: ImportRemoteModalProps) {
  const { t, tPlural } = useI18n();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSelectedIds(devices.map((d) => d.id));
    }
  }, [isOpen, devices]);

  if (!isOpen) return null;

  const allSelected = selectedIds.length === devices.length && devices.length > 0;

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : devices.map((d) => d.id));
  };

  const handleConfirm = () => {
    const chosen = devices.filter((d) => selectedIds.includes(d.id));
    if (chosen.length === 0) return;
    onConfirm(chosen);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-100">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-zinc-900">
              {t('importModal.title')}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 truncate" title={fileName}>
              {t('importModal.file', { name: fileName })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 flex items-center justify-between border-b border-zinc-100 bg-zinc-50/70">
          <span className="text-xs font-medium text-zinc-600">
            {t('importModal.selected')} <strong className="text-zinc-900">{selectedIds.length}</strong> / {devices.length}
          </span>
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            {allSelected ? t('importModal.deselectAll') : t('importModal.selectAll')}
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 px-3 py-1">
          {devices.map((dev) => {
            const checked = selectedIds.includes(dev.id);
            const irCount = dev.buttons.filter((b) => b.role !== 'spacer').length;
            return (
              <button
                key={dev.id}
                type="button"
                onClick={() => toggleId(dev.id)}
                className="w-full px-2.5 py-3 flex items-center gap-3 text-left rounded-xl hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    checked
                      ? 'bg-orange-600 border-orange-600 text-white'
                      : 'bg-white border-zinc-300 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-zinc-900 truncate">{dev.name}</div>
                  <div className="text-xs text-zinc-500 truncate">
                    {dev.brand} · {dev.room} · {tPlural('plural.button', irCount)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-4 border-t border-zinc-100 bg-zinc-50/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-xl cursor-pointer"
          >
            {t('app.cancel')}
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleConfirm}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-40 rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('importModal.confirm', { count: selectedIds.length })}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
