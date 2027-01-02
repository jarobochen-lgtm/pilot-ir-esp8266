import { useEffect, useState } from 'react';
import { X, Wifi, CheckCircle2, AlertCircle } from 'lucide-react';
import { ConnectionSettings, EspDeviceInfo } from '../types/ir';
import { pingEsp8266 } from '../utils/espClient';
import { filterEndpointInput, isValidEndpointInput } from '../utils/networkValidation';
import { useI18n } from '../i18n';

function formatEndpointUrl(raw: string, fallbackIp: string): string {
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) return `http://${fallbackIp}`;
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    return cleaned;
  }
  return `http://${cleaned}`;
}

interface ConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ConnectionSettings;
  onSaveSettings: (next: ConnectionSettings) => void;
  espInfo: EspDeviceInfo | null;
  onUpdateEspInfo: (info: EspDeviceInfo | null) => void;
  apIpFallback: string;
}

export function ConnectionModal({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  espInfo,
  onUpdateEspInfo,
  apIpFallback,
}: ConnectionModalProps) {
  const { t } = useI18n();
  const [draftUrl, setDraftUrl] = useState(settings.endpointUrl);
  const [draftMode, setDraftMode] = useState<'hardware' | 'preview'>(settings.mode);
  const [draftTimeout, setDraftTimeout] = useState(settings.timeoutMs);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftUrl(settings.endpointUrl);
      setDraftMode(settings.mode);
      setDraftTimeout(settings.timeoutMs);
      setTestResult(null);
    }
  }, [isOpen, settings.endpointUrl, settings.mode, settings.timeoutMs]);

  if (!isOpen) return null;

  const urlInvalid = draftUrl.trim().length > 0 && !isValidEndpointInput(draftUrl);

  const handleTest = async () => {
    if (urlInvalid) {
      setTestResult({ ok: false, text: t('conn.urlInvalid') });
      return;
    }
    setTesting(true);
    setTestResult(null);
    const normalized = formatEndpointUrl(draftUrl, apIpFallback);
    setDraftUrl(normalized);
    const candidate: ConnectionSettings = {
      endpointUrl: normalized,
      mode: 'hardware',
      timeoutMs: draftTimeout,
    };
    const res = await pingEsp8266(candidate);
    setTesting(false);
    if (res.ok && res.info) {
      onUpdateEspInfo(res.info);
      setDraftMode('hardware');
      const staPart =
        res.info.staConnected && res.info.staIp
          ? ` · STA: ${res.info.staIp}`
          : '';
      setTestResult({
        ok: true,
        text: t('conn.connected', {
          ssid: res.info.apSsid,
          ip: res.info.ip,
          sta: staPart,
          tx: res.info.txPin,
        }),
      });
    } else {
      onUpdateEspInfo(null);
      setTestResult({
        ok: false,
        text: res.error ?? t('conn.errorGeneric'),
      });
    }
  };

  const handleSave = () => {
    if (urlInvalid) {
      setTestResult({ ok: false, text: t('conn.urlInvalid') });
      return;
    }
    onSaveSettings({
      endpointUrl: formatEndpointUrl(draftUrl, apIpFallback),
      mode: draftMode,
      timeoutMs: draftTimeout,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="conn-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-zinc-800 dark:text-zinc-200" />
            <h2 id="conn-modal-title" className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {t('conn.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.close')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <span className="block text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-2">
              {t('conn.modeLabel')}
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
              <button
                type="button"
                onClick={() => setDraftMode('hardware')}
                className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  draftMode === 'hardware'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {t('conn.modeHardware')}
              </button>
              <button
                type="button"
                onClick={() => setDraftMode('preview')}
                className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  draftMode === 'preview'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {t('conn.modePreview')}
              </button>
            </div>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {t('conn.subtitle')} <span className="font-mono text-zinc-700 dark:text-zinc-300">http://{apIpFallback}</span> /{' '}
              <span className="font-mono text-zinc-700 dark:text-zinc-300">http://ir-pilot.local</span>
            </p>
          </div>

          <div>
            <label htmlFor="esp-url-input" className="block text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1.5">
              {t('conn.urlLabel')}
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="esp-url-input"
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={draftUrl}
                aria-invalid={urlInvalid}
                onChange={(e) => setDraftUrl(filterEndpointInput(e.target.value))}
                placeholder="http://192.168.4.1"
                className={`flex-1 min-w-[200px] min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border rounded-xl focus:outline-none ${
                  urlInvalid
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-zinc-300 dark:border-zinc-700 focus:border-orange-600'
                }`}
              />
              <button
                type="button"
                onClick={() => setDraftUrl(`http://${apIpFallback}`)}
                className="px-3 min-h-[44px] text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('conn.infoApIp')}
              </button>
              <button
                type="button"
                onClick={() => setDraftUrl('http://ir-pilot.local')}
                className="px-3 min-h-[44px] text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                ir-pilot.local
              </button>
              {espInfo?.staConnected && espInfo.staIp && (
                <button
                  type="button"
                  onClick={() => setDraftUrl(`http://${espInfo.staIp}`)}
                  className="px-3 min-h-[44px] text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('conn.infoStaIp')} ({espInfo.staIp})
                </button>
              )}
            </div>
            {urlInvalid && (
              <p className="mt-1.5 text-xs text-red-600">{t('conn.urlInvalid')}</p>
            )}
          </div>

          <div>
            <label htmlFor="esp-timeout-input" className="block text-sm font-medium text-zinc-800 dark:text-zinc-200 mb-1.5">
              {t('conn.timeoutLabel')}
            </label>
            <input
              id="esp-timeout-input"
              type="number"
              min={500}
              max={10000}
              step={250}
              value={draftTimeout}
              onChange={(e) => setDraftTimeout(Number(e.target.value) || 2500)}
              className="w-36 min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:outline-none focus:border-orange-600"
            />
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-sm ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" />
              )}
              <span>{testResult.text}</span>
            </div>
          )}

          {espInfo && !testResult && (
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 space-y-1">
              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                {t('conn.infoChip')} · {t('conn.infoApIp')}
              </div>
              <div className="font-mono">
                {espInfo.apSsid} · AP: {espInfo.ip}
                {espInfo.staConnected && espInfo.staIp ? ` · STA: ${espInfo.staIp}` : ''} · TX GPIO{espInfo.txPin} · RX GPIO{espInfo.rxPin}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row gap-2.5 justify-end">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing || urlInvalid}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            {testing ? t('conn.testing') : t('conn.test')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={urlInvalid}
            className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            {t('conn.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
