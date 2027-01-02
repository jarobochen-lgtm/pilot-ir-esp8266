import { useMemo, useState } from 'react';
import { Check, Copy, Download, Maximize2, SlidersHorizontal, X } from 'lucide-react';
import { APConfig, RoomConfig } from '../types/ir';
import { generateEsp8266Firmware, sanitizeMdnsHostname } from '../utils/espFirmware';
import { useI18n } from '../i18n';
import { IrWiringSchematic } from './IrWiringSchematic';

interface FirmwareViewProps {
  apConfig: APConfig;
  onChangeApConfig: (next: APConfig) => void;
  roomConfigs: RoomConfig[];
  onGoToApConfig: () => void;
}

export function FirmwareView({
  apConfig,
  onChangeApConfig,
  roomConfigs,
  onGoToApConfig,
}: FirmwareViewProps) {
  const { lang, t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [schematicZoomOpen, setSchematicZoomOpen] = useState(false);

  const mdnsHost = useMemo(
    () => sanitizeMdnsHostname(apConfig.mdnsHostname),
    [apConfig.mdnsHostname]
  );
  const downloadFileName = mdnsHost === 'ir-pilot' ? 'esp8266_ir_ap.ino' : `esp8266_${mdnsHost}.ino`;
  const firmwareCode = useMemo(() => generateEsp8266Firmware(apConfig, lang), [apConfig, lang]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(firmwareCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([firmwareCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Lewa część: Wygenerowany kod .ino */}
      <section className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-zinc-200 dark:border-zinc-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                {t('fw.title', { file: downloadFileName })}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                SSID <span className="font-mono text-zinc-800 dark:text-zinc-200">{apConfig.apSsid}</span> · IP{' '}
                <span className="font-mono text-zinc-800 dark:text-zinc-200">{apConfig.apIp}</span> · mDNS{' '}
                <span className="font-mono text-orange-600">{mdnsHost}.local</span> · TX GPIO{apConfig.irTxPin} · RX GPIO{apConfig.irRxPin}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-100 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t('fw.copied') : t('fw.copy')}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t('fw.download')}</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="fw-mdns-host"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300 shrink-0"
              >
                {t('fw.mdnsLabel')}
              </label>
              <input
                id="fw-mdns-host"
                type="text"
                maxLength={32}
                placeholder="ir-salon"
                value={apConfig.mdnsHostname ?? ''}
                onChange={(e) => onChangeApConfig({ ...apConfig, mdnsHostname: e.target.value })}
                onBlur={() =>
                  onChangeApConfig({
                    ...apConfig,
                    mdnsHostname: sanitizeMdnsHostname(apConfig.mdnsHostname),
                  })
                }
                className="flex-1 min-h-[36px] px-3 text-xs font-mono bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700 rounded-lg focus:outline-none focus:border-orange-600"
              />
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                http://{mdnsHost}.local
              </span>
            </div>
            {roomConfigs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{t('fw.quickRoom')}</span>
                {roomConfigs.map((room) => {
                  const suggested = sanitizeMdnsHostname(`ir-${room.name}`);
                  const active = mdnsHost === suggested;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onChangeApConfig({ ...apConfig, mdnsHostname: suggested })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-orange-600 text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {room.name} ({suggested})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <pre className="p-5 bg-zinc-950 text-zinc-200 font-mono text-xs leading-relaxed overflow-x-auto max-h-[640px]">
          <code>{firmwareCode}</code>
        </pre>
      </section>

      {/* Prawa część: Schemat podłączenia i instrukcja Arduino IDE */}
      <aside className="lg:col-span-5 space-y-6">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t('fw.schematicTitle')}
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSchematicZoomOpen(true)}
                className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{t('fw.zoom')}</span>
              </button>
              <button
                type="button"
                onClick={onGoToApConfig}
                className="text-xs font-medium text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t('fw.changePins')}</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSchematicZoomOpen(true)}
            className="block w-full bg-white border border-zinc-200 rounded-xl p-2 overflow-hidden cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            aria-label={t('fw.zoom')}
          >
            <IrWiringSchematic apConfig={apConfig} compact />
          </button>

          {/* Quick GPIO preset examples — updates both the schematic and generated .ino code */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {t('fw.svg.examplesLabel')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {
                    key: 'nodemcu_default',
                    label: t('fw.svg.exampleDefault'),
                    patch: { boardPreset: 'nodemcu' as const, irTxPin: 4, irRxPin: 14, statusLedPin: 2 },
                  },
                  {
                    key: 'nodemcu_alt',
                    label: t('fw.svg.exampleAltPins'),
                    patch: { boardPreset: 'nodemcu' as const, irTxPin: 12, irRxPin: 13, statusLedPin: 2 },
                  },
                  {
                    key: 'esp01',
                    label: t('fw.svg.exampleEsp01'),
                    patch: { boardPreset: 'esp01' as const, irTxPin: 2, irRxPin: 0, statusLedPin: 1 },
                  },
                  {
                    key: 'custom',
                    label: t('fw.svg.exampleCustom'),
                    patch: { boardPreset: 'custom' as const, irTxPin: 12, irRxPin: 13, statusLedPin: 2 },
                  },
                ]
              ).map((ex) => {
                const isActive =
                  apConfig.boardPreset === ex.patch.boardPreset &&
                  apConfig.irTxPin === ex.patch.irTxPin &&
                  apConfig.irRxPin === ex.patch.irRxPin;
                return (
                  <button
                    key={ex.key}
                    type="button"
                    onClick={() => onChangeApConfig({ ...apConfig, ...ex.patch })}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium font-mono cursor-pointer transition-colors border ${
                      isActive
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-zinc-50 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-orange-400 dark:hover:border-orange-500'
                    }`}
                  >
                    {ex.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5 leading-relaxed">
            {apConfig.irTxPin === apConfig.irRxPin && (
              <p className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                {t('fw.svg.pinConflict', { pin: apConfig.irTxPin })}
              </p>
            )}
            <p>
              <strong className="text-zinc-900 dark:text-zinc-100">{t('fw.q1Title')}</strong>{' '}
              {t('fw.q1Body')}
            </p>
            <p>
              <strong className="text-zinc-900 dark:text-zinc-100">{t('fw.tsopTitle')}</strong>{' '}
              {t('fw.tsopBodyPrefix')} <span className="font-mono">3.3V</span>{' '}
              {t('fw.tsopBodyMid')} <span className="font-mono">C1 100 nF</span>{' '}
              {t('fw.tsopBodyEnd')}
            </p>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-zinc-900">
            {t('fw.ideTitle')}
          </h3>
          <ol className="text-xs text-zinc-600 space-y-2 list-decimal list-inside leading-relaxed">
            <li>
              {t('fw.step1Prefix')} (<span className="font-mono text-zinc-800">esp8266 by ESP8266 Community</span>).
            </li>
            <li>
              {t('fw.step2Prefix')} <span className="font-mono text-zinc-800">IRremoteESP8266</span> {t('fw.step2And')}{' '}
              <span className="font-mono text-zinc-800">ArduinoJson</span>.
            </li>
            <li>
              {t('fw.step3Prefix')} <span className="font-mono text-zinc-800">{downloadFileName}</span> {t('fw.step3Suffix')}
            </li>
            <li>
              {t('fw.step4Prefix')} <span className="font-mono text-zinc-800">{apConfig.apSsid}</span>{' '}
              {t('fw.step4Mid')} <span className="font-mono text-zinc-800">http://{apConfig.apIp}</span>{' '}
              {t('fw.step4Or')} <span className="font-mono text-zinc-800">http://{mdnsHost}.local</span>).
            </li>
            <li>
              {t('fw.step5Prefix')} <span className="font-mono text-zinc-800">http://{mdnsHost}.local/update</span>{' '}
              {t('fw.step5Mid')} <span className="font-mono text-zinc-800">{mdnsHost}</span>).
            </li>
          </ol>
        </div>
      </aside>

      {schematicZoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('fw.schematicZoomAria')}
          onClick={() => setSchematicZoomOpen(false)}
        >
          <div
            className="w-full max-w-4xl bg-white rounded-2xl p-3 sm:p-4 shadow-2xl space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="font-display text-sm font-semibold text-zinc-900">
                {t('fw.schematicTitle')}
              </span>
              <button
                type="button"
                onClick={() => setSchematicZoomOpen(false)}
                aria-label={t('app.close')}
                className="w-9 h-9 rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[78vh] overflow-auto rounded-lg border border-zinc-200 p-1">
              <IrWiringSchematic apConfig={apConfig} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
