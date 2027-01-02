import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Database,
  Download,
  FileCode2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { IRMacro, IrDatabaseSource, RemoteButton, RemoteDevice } from '../types/ir';
import {
  DatabaseTreeEntry,
  fetchAndParseDatabaseEntry,
  fetchDatabaseEntries,
} from '../utils/irDatabaseClient';
import { useI18n } from '../i18n';

interface DatabaseImportModalProps {
  isOpen: boolean;
  sources: IrDatabaseSource[];
  initialSourceId?: string | null;
  activeDevice: RemoteDevice | null;
  onImportDevices: (devices: RemoteDevice[], macros: IRMacro[]) => void;
  onAppendButtons: (targetDeviceId: string, buttons: RemoteButton[], sourceName: string) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

const PAGE_SIZE = 60;

export function DatabaseImportModal({
  isOpen,
  sources,
  initialSourceId = null,
  activeDevice,
  onImportDevices,
  onAppendButtons,
  onOpenSettings,
  onClose,
}: DatabaseImportModalProps) {
  const { t, tPlural } = useI18n();
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [customUrl, setCustomUrl] = useState('');
  const [showCustomUrl, setShowCustomUrl] = useState(false);

  const [loadingTree, setLoadingTree] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [entries, setEntries] = useState<DatabaseTreeEntry[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  // Preview state after picking a file
  const [loadingFile, setLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    entry: DatabaseTreeEntry;
    devices: RemoteDevice[];
    macros: IRMacro[];
    fileName: string;
  } | null>(null);
  const [previewDeviceIdx, setPreviewDeviceIdx] = useState(0);
  const [selectedBtnIds, setSelectedBtnIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setPreview(null);
    setFileError(null);
    setQuery('');
    setActiveCategory('ALL');
    setVisibleLimit(PAGE_SIZE);
    const nextId =
      (initialSourceId && sources.some((s) => s.id === initialSourceId) ? initialSourceId : null) ??
      sources[0]?.id ??
      '';
    setSelectedSourceId(nextId);
  }, [isOpen, initialSourceId, sources]);

  const activeSource = sources.find((s) => s.id === selectedSourceId) ?? null;

  const loadFromUrl = async (targetUrl: string, forceRefresh = false) => {
    setLoadingTree(true);
    setTreeError(null);
    setFileError(null);
    setPreview(null);
    setActiveCategory('ALL');
    setVisibleLimit(PAGE_SIZE);

    const res = await fetchDatabaseEntries(targetUrl, forceRefresh);
    setLoadingTree(false);
    if (!res.ok) {
      setEntries([]);
      setTruncated(false);
      setTreeError(res.error);
      return;
    }
    setEntries(res.entries);
    setTruncated(!!res.truncated);

    // If the URL points directly to a single .ir / .json file, auto-open its preview!
    if (res.mode === 'direct' && res.entries[0]) {
      void handleSelectEntry(res.entries[0]);
    }
  };

  useEffect(() => {
    if (!isOpen || showCustomUrl || !activeSource) return;
    void loadFromUrl(activeSource.url, false);
  }, [isOpen, selectedSourceId, showCustomUrl]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of entries) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return entries.filter((item) => {
      if (activeCategory !== 'ALL' && item.category !== activeCategory) return false;
      if (tokens.length === 0) return true;
      const hay = `${item.name} ${item.folder} ${item.path}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [entries, activeCategory, query]);

  const visibleEntries = filteredEntries.slice(0, visibleLimit);

  const handleSelectEntry = async (entry: DatabaseTreeEntry) => {
    setLoadingFile(true);
    setFileError(null);
    const res = await fetchAndParseDatabaseEntry(entry);
    setLoadingFile(false);
    if (!res.ok) {
      setFileError(res.error);
      return;
    }
    setPreview({
      entry,
      devices: res.devices,
      macros: res.macros,
      fileName: res.fileName,
    });
    setPreviewDeviceIdx(0);
    setSelectedBtnIds(res.devices[0]?.buttons.map((b) => b.id) ?? []);
  };

  const previewDevice = preview?.devices[previewDeviceIdx] ?? null;

  const toggleBtn = (btnId: string) => {
    setSelectedBtnIds((prev) =>
      prev.includes(btnId) ? prev.filter((id) => id !== btnId) : [...prev, btnId]
    );
  };

  const allPreviewSelected =
    !!previewDevice &&
    previewDevice.buttons.length > 0 &&
    selectedBtnIds.length === previewDevice.buttons.length;

  const handleImportAsNew = () => {
    if (!preview || !previewDevice) return;
    const chosenButtons = previewDevice.buttons.filter((b) => selectedBtnIds.includes(b.id));
    if (chosenButtons.length === 0) return;
    const imported: RemoteDevice = {
      ...previewDevice,
      buttons: chosenButtons,
    };
    onImportDevices([imported], preview.macros);
    onClose();
  };

  const handleAppendToActive = () => {
    if (!preview || !previewDevice || !activeDevice) return;
    const chosenButtons = previewDevice.buttons.filter((b) => selectedBtnIds.includes(b.id));
    if (chosenButtons.length === 0) return;
    onAppendButtons(activeDevice.id, chosenButtons, previewDevice.name);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
          <div className="min-w-0 flex items-center gap-2.5">
            {preview && (
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setFileError(null);
                }}
                aria-label={t('dbModal.backToList')}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Database className="w-4 h-4 text-orange-600 shrink-0" />
                <span className="truncate">
                  {preview ? previewDevice?.name || t('dbModal.title') : t('dbModal.title')}
                </span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                {preview ? preview.fileName : t('dbModal.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source toolbar (when browsing list) */}
        {!preview && (
          <div className="px-5 py-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              {!showCustomUrl && sources.length > 0 ? (
                <select
                  value={selectedSourceId}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                  aria-label={t('dbModal.selectSourceAria')}
                  className="flex-1 min-w-[180px] min-h-[38px] px-3 text-xs font-medium bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
                >
                  {sources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.name}
                    </option>
                  ))}
                </select>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (customUrl.trim()) void loadFromUrl(customUrl.trim(), false);
                  }}
                  className="flex-1 min-w-[200px] flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo lub link do .ir"
                    className="flex-1 min-w-0 min-h-[38px] px-3 text-xs font-mono bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
                  />
                  <button
                    type="submit"
                    disabled={loadingTree || !customUrl.trim()}
                    className="min-h-[38px] px-3 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:opacity-45 rounded-xl cursor-pointer shrink-0"
                  >
                    {t('ap.dbOpen')}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => setShowCustomUrl((v) => !v)}
                className="min-h-[38px] px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer whitespace-nowrap"
              >
                {showCustomUrl ? t('ap.dbTitle') : t('dbModal.customUrl')}
              </button>

              {!showCustomUrl && activeSource && (
                <button
                  type="button"
                  disabled={loadingTree}
                  onClick={() => void loadFromUrl(activeSource.url, true)}
                  title={t('dbModal.refresh')}
                  aria-label={t('dbModal.refresh')}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingTree ? 'animate-spin' : ''}`} />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                title={t('dbModal.settings')}
                aria-label={t('dbModal.settings')}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>

            {entries.length > 0 && (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setVisibleLimit(PAGE_SIZE);
                    }}
                    placeholder={t('dbModal.searchPlaceholder')}
                    className="w-full min-h-[38px] pl-8 pr-3 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
                  />
                </div>

                {categories.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('ALL');
                        setVisibleLimit(PAGE_SIZE);
                      }}
                      className={`min-h-[28px] px-2.5 py-0.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        activeCategory === 'ALL'
                          ? 'bg-orange-600 text-white'
                          : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {t('dbModal.allCategories')} ({entries.length})
                    </button>
                    {categories.map(([cat, count]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setActiveCategory(cat);
                          setVisibleLimit(PAGE_SIZE);
                        }}
                        className={`min-h-[28px] px-2.5 py-0.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                          activeCategory === cat
                            ? 'bg-orange-600 text-white'
                            : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {cat} ({count})
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-3 min-h-[220px]">
          {fileError && (
            <div className="mb-3 p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200">
              {fileError}
            </div>
          )}

          {!preview ? (
            loadingTree || loadingFile ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                <Loader2 className="w-6 h-6 animate-spin text-orange-600" />
                <span>
                  {loadingFile ? t('dbModal.loadingFile') : t('dbModal.loading')}
                </span>
              </div>
            ) : treeError ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-red-600 dark:text-red-400 max-w-md mx-auto">
                  {treeError}
                </p>
                <button
                  type="button"
                  onClick={() => setShowCustomUrl(true)}
                  className="min-h-[36px] px-3.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl cursor-pointer"
                >
                  {t('dbModal.pasteOtherUrl')}
                </button>
              </div>
            ) : sources.length === 0 && !showCustomUrl ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t('dbModal.emptySources')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="min-h-[38px] px-4 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 rounded-xl cursor-pointer"
                >
                  {t('dbModal.openSettings')}
                </button>
              </div>
            ) : visibleEntries.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t('dbModal.noMatches')}
              </div>
            ) : (
              <div className="space-y-1">
                {truncated && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 pb-2">
                    {t('dbModal.truncated')}
                  </p>
                )}
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visibleEntries.map((entry) => (
                    <button
                      key={entry.rawUrl}
                      type="button"
                      onClick={() => void handleSelectEntry(entry)}
                      className="w-full py-2.5 px-2.5 flex items-center justify-between gap-3 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <FileCode2 className="w-4 h-4 text-orange-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {entry.name}
                          </div>
                          {entry.folder && (
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                              {entry.folder}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                        .{entry.format}
                      </span>
                    </button>
                  ))}
                </div>
                {filteredEntries.length > visibleLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                    className="w-full mt-2 min-h-[38px] text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl cursor-pointer"
                  >
                    {t('dbModal.showMore', {
                      shown: Math.min(visibleLimit, filteredEntries.length),
                      total: filteredEntries.length,
                    })}
                  </button>
                )}
              </div>
            )
          ) : previewDevice ? (
            <div className="space-y-3">
              {preview.devices.length > 1 && (
                <div className="flex items-center gap-2">
                  <label className="text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                    {t('dbModal.deviceInFile')}
                  </label>
                  <select
                    value={previewDeviceIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setPreviewDeviceIdx(idx);
                      setSelectedBtnIds(preview.devices[idx]?.buttons.map((b) => b.id) ?? []);
                    }}
                    className="flex-1 min-h-[36px] px-2.5 text-xs bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                  >
                    {preview.devices.map((d, idx) => (
                      <option key={d.id} value={idx}>
                        {d.name} ({tPlural('plural.code', d.buttons.length)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between text-xs pb-2 border-b border-zinc-100 dark:border-zinc-800">
                <span className="text-zinc-600 dark:text-zinc-400">
                  {t('dbModal.selectedCodes')} <strong className="text-zinc-900 dark:text-zinc-100">{selectedBtnIds.length}</strong> / {previewDevice.buttons.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedBtnIds(
                      allPreviewSelected ? [] : previewDevice.buttons.map((b) => b.id)
                    )
                  }
                  className="font-semibold text-orange-600 hover:text-orange-500 cursor-pointer"
                >
                  {allPreviewSelected ? t('importModal.deselectAll') : t('importModal.selectAll')}
                </button>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {previewDevice.buttons.map((btn) => {
                  const checked = selectedBtnIds.includes(btn.id);
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => toggleBtn(btn.id)}
                      className="w-full py-2 px-2 flex items-center gap-3 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-orange-600 border-orange-600 text-white'
                            : 'bg-white dark:bg-zinc-950 border-zinc-300 dark:border-zinc-700 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {btn.label}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                          {btn.signal.protocol} · {btn.signal.code}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {!preview ? (
            <>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {entries.length > 0
                  ? t('dbModal.foundFiles', { files: tPlural('plural.file', filteredEntries.length) })
                  : t('dbModal.pickSourceFooter')}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
              >
                {t('app.close')}
              </button>
            </>
          ) : (
            <>
              {activeDevice ? (
                <button
                  type="button"
                  disabled={selectedBtnIds.length === 0}
                  onClick={handleAppendToActive}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {t('dbModal.appendToActive', {
                      name: activeDevice.name,
                      count: selectedBtnIds.length,
                    })}
                  </span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                disabled={selectedBtnIds.length === 0}
                onClick={handleImportAsNew}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:opacity-40 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('dbModal.importAsNew', { count: selectedBtnIds.length })}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
