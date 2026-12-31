import { useMemo, useState } from 'react';
import { Check, Copy, Download, SlidersHorizontal } from 'lucide-react';
import { APConfig } from '../types/ir';
import { generateEsp8266Firmware } from '../utils/espFirmware';

interface FirmwareViewProps {
  apConfig: APConfig;
  onGoToApConfig: () => void;
}

export function FirmwareView({ apConfig, onGoToApConfig }: FirmwareViewProps) {
  const [copied, setCopied] = useState(false);

  const firmwareCode = useMemo(() => generateEsp8266Firmware(apConfig), [apConfig]);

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
    a.download = 'esp8266_ir_ap.ino';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Lewa część: Wygenerowany kod .ino */}
      <section className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-zinc-900">
              Firmware ESP8266 (esp8266_ir_ap.ino)
            </h1>
            <p className="text-xs text-zinc-500 mt-1">
              Kod automatycznie uwzględnia SSID <span className="font-mono text-zinc-800">{apConfig.apSsid}</span> · IP{' '}
              <span className="font-mono text-zinc-800">{apConfig.apIp}</span> · TX GPIO{apConfig.irTxPin} · RX GPIO{apConfig.irRxPin}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Skopiowano' : 'Kopiuj'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Pobierz .ino</span>
            </button>
          </div>
        </div>

        <pre className="p-5 bg-zinc-950 text-zinc-200 font-mono text-xs leading-relaxed overflow-x-auto max-h-[640px]">
          <code>{firmwareCode}</code>
        </pre>
      </section>

      {/* Prawa część: Schemat podłączenia i instrukcja Arduino IDE */}
      <aside className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-zinc-900">
              Schemat podłączenia IR
            </h2>
            <button
              type="button"
              onClick={onGoToApConfig}
              className="text-xs font-medium text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Zmień piny</span>
            </button>
          </div>

          <div className="bg-zinc-950 rounded-xl p-4 overflow-x-auto">
            <svg
              viewBox="0 0 420 270"
              className="w-full h-auto min-w-[320px]"
              role="img"
              aria-label="Schemat podłączenia diody IR TX i odbiornika IR RX do ESP8266"
            >
              {/* Płytka ESP8266 */}
              <rect x="20" y="24" width="130" height="220" rx="10" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
              <text x="85" y="48" textAnchor="middle" fill="#f4f4f5" fontSize="12" fontWeight="600" fontFamily="monospace">
                ESP8266
              </text>
              <text x="85" y="64" textAnchor="middle" fill="#a1a1aa" fontSize="10" fontFamily="monospace">
                NodeMCU / D1 Mini
              </text>

              {/* Piny na ESP */}
              <circle cx="150" cy="90" r="4" fill="#ea580c" />
              <text x="138" y="94" textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                GPIO{apConfig.irTxPin} (TX)
              </text>

              <circle cx="150" cy="145" r="4" fill="#38bdf8" />
              <text x="138" y="149" textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                GPIO{apConfig.irRxPin} (RX)
              </text>

              <circle cx="150" cy="185" r="4" fill="#22c55e" />
              <text x="138" y="189" textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                3.3V
              </text>

              <circle cx="150" cy="220" r="4" fill="#71717a" />
              <text x="138" y="224" textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                GND
              </text>

              {/* Gałąź nadajnika IR TX z tranzystorem NPN */}
              <line x1="154" y1="90" x2="205" y2="90" stroke="#ea580c" strokeWidth="1.5" />
              <rect x="205" y="82" width="44" height="16" rx="3" fill="#27272a" stroke="#ea580c" />
              <text x="227" y="94" textAnchor="middle" fill="#fed7aa" fontSize="9" fontFamily="monospace">
                220 Ω
              </text>
              <line x1="249" y1="90" x2="282" y2="90" stroke="#ea580c" strokeWidth="1.5" />

              {/* Tranzystor NPN 2N2222 / BC547 */}
              <circle cx="300" cy="90" r="18" fill="#27272a" stroke="#71717a" strokeWidth="1.5" />
              <text x="300" y="93" textAnchor="middle" fill="#f4f4f5" fontSize="9" fontFamily="monospace">
                2N2222
              </text>

              {/* Kolektor -> Dioda IR -> 47 Ohm -> 3.3V/5V */}
              <line x1="300" y1="72" x2="300" y2="45" stroke="#ea580c" strokeWidth="1.5" />
              <line x1="300" y1="45" x2="370" y2="45" stroke="#ea580c" strokeWidth="1.5" />
              <rect x="335" y="37" width="48" height="16" rx="3" fill="#27272a" stroke="#a1a1aa" />
              <text x="359" y="49" textAnchor="middle" fill="#f4f4f5" fontSize="9" fontFamily="monospace">
                IR 940nm
              </text>
              <text x="392" y="49" fill="#22c55e" fontSize="9" fontFamily="monospace">
                +5V
              </text>

              {/* Emiter -> GND */}
              <line x1="300" y1="108" x2="300" y2="220" stroke="#71717a" strokeWidth="1.5" />

              {/* Odbiornik TSOP4838 */}
              <rect x="255" y="135" width="110" height="62" rx="8" fill="#27272a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="310" y="156" textAnchor="middle" fill="#e0f2fe" fontSize="11" fontWeight="600" fontFamily="monospace">
                TSOP4838
              </text>
              <text x="310" y="172" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                Odbiornik 38kHz
              </text>
              <text x="310" y="187" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                OUT · GND · VCC
              </text>

              {/* Połączenia RX, 3.3V, GND */}
              <line x1="154" y1="145" x2="255" y2="145" stroke="#38bdf8" strokeWidth="1.5" />
              <line x1="154" y1="185" x2="255" y2="185" stroke="#22c55e" strokeWidth="1.5" />
              <line x1="154" y1="220" x2="300" y2="220" stroke="#71717a" strokeWidth="1.5" />
              <line x1="310" y1="197" x2="310" y2="220" stroke="#71717a" strokeWidth="1.5" />
            </svg>
          </div>

          <div className="text-xs text-zinc-600 space-y-1.5 leading-relaxed">
            <p>
              <strong className="text-zinc-900">Dlaczego tranzystor 2N2222 / BC547?</strong> Pin GPIO ESP8266 daje maksymalnie 12 mA. Z tranzystorem dioda IR osiąga zasięg 6–10 metrów w całym pokoju.
            </p>
            <p>
              <strong className="text-zinc-900">Odbiornik TSOP4838 / VS1838B:</strong> zasilaj z pinu <span className="font-mono">3.3V</span>, aby nie uszkodzić wejścia GPIO ESP8266.
            </p>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-zinc-900">
            Instrukcja wgrania (Arduino IDE)
          </h3>
          <ol className="text-xs text-zinc-600 space-y-2 list-decimal list-inside leading-relaxed">
            <li>
              Zainstaluj obsługę płytek ESP8266 w menedżerze płytek (<span className="font-mono text-zinc-800">esp8266 by ESP8266 Community</span>).
            </li>
            <li>
              W Library Manager zainstaluj <span className="font-mono text-zinc-800">IRremoteESP8266</span> oraz <span className="font-mono text-zinc-800">ArduinoJson</span>.
            </li>
            <li>
              Wgraj pobrany plik <span className="font-mono text-zinc-800">esp8266_ir_ap.ino</span> na płytkę przez USB.
            </li>
            <li>
              Po uruchomieniu połącz telefon z siecią Wi-Fi <span className="font-mono text-zinc-800">{apConfig.apSsid}</span> i używaj pilota pod adresem <span className="font-mono text-zinc-800">http://{apConfig.apIp}</span> (lub <span className="font-mono text-zinc-800">http://ir-pilot.local</span>).
            </li>
            <li>
              Kolejne aktualizacje możesz wgrywać bezprzewodowo (OTA) pod adresem <span className="font-mono text-zinc-800">http://{apConfig.apIp}/update</span> lub bezpośrednio z Arduino IDE (port sieciowy <span className="font-mono text-zinc-800">ir-pilot</span>).
            </li>
          </ol>
        </div>
      </aside>
    </div>
  );
}
