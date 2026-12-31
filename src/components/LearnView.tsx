import { useEffect, useState } from 'react';
import { Radio, Check, Plus } from 'lucide-react';
import {
  CapturedSignal,
  ConnectionSettings,
  IRProtocol,
  RemoteButton,
  RemoteDevice,
} from '../types/ir';
import { SAMPLE_CAPTURED_FRAMES } from '../data/presets';
import { pollIrLearning, startIrLearning } from '../utils/espClient';
import { hapticCapture } from '../utils/haptics';

interface LearnViewProps {
  devices: RemoteDevice[];
  connection: ConnectionSettings;
  onAssignSignal: (
    deviceId: string,
    targetButtonId: string | 'new',
    newButtonLabel: string,
    signal: { protocol: IRProtocol; code: string; bits: number; raw?: number[] }
  ) => void;
  hapticsEnabled: boolean;
}

export function LearnView({ devices, connection, onAssignSignal, hapticsEnabled }: LearnViewProps) {
  const [listening, setListening] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Skieruj oryginalny pilot w stronę odbiornika TSOP na ESP8266 i rozpocznij nasłuch.'
  );
  const [captured, setCaptured] = useState<CapturedSignal | null>(null);

  const [targetDeviceId, setTargetDeviceId] = useState(devices[0]?.id ?? '');
  const [targetButtonId, setTargetButtonId] = useState<string>('new');
  const [newButtonLabel, setNewButtonLabel] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const targetDevice = devices.find((d) => d.id === targetDeviceId) ?? devices[0];

  useEffect(() => {
    if (!listening || connection.mode !== 'hardware') return;
    let cancelled = false;
    let inFlight = false;

    const interval = window.setInterval(async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const res = await pollIrLearning(connection);
        if (!cancelled && res.ok && res.data?.captured) {
          setCaptured({
            ...res.data,
            raw: Array.isArray(res.data.raw) ? res.data.raw : [],
            timestamp: new Date().toLocaleTimeString('pl-PL'),
          });
          setListening(false);
          hapticCapture(hapticsEnabled);
          setStatusMessage('Odebrano i zdekodowano ramkę IR z odbiornika ESP8266.');
        }
      } finally {
        inFlight = false;
      }
    }, 900);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [listening, connection, hapticsEnabled]);

  const handleStartListen = async () => {
    setSavedNotice(null);
    if (connection.mode === 'preview') {
      setListening(true);
      setStatusMessage(
        'Tryb podglądu aktywny — kliknij dowolną próbkę ramki poniżej, aby przetestować dekoder i przypisanie do przycisku.'
      );
      return;
    }

    const res = await startIrLearning(connection);
    if (res.ok) {
      setListening(true);
      setStatusMessage('Oczekiwanie na sygnał IR z odbiornika podpiętego do ESP8266...');
    } else {
      setListening(false);
      setStatusMessage(res.error ?? 'Nie udało się uruchomić trybu uczenia na ESP8266.');
    }
  };

  const handleSimulateSample = (idx: number) => {
    const sample = SAMPLE_CAPTURED_FRAMES[idx];
    setListening(false);
    setCaptured({
      captured: true,
      protocol: sample.protocol,
      code: sample.code,
      bits: sample.bits,
      raw: sample.raw,
      timestamp: new Date().toLocaleTimeString('pl-PL'),
    });
    setNewButtonLabel(sample.name);
    setStatusMessage(`Zdekodowano przykładową ramkę: ${sample.name}`);
  };

  const handleSaveToRemote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captured || !targetDevice) return;
    if (targetButtonId === 'new' && !newButtonLabel.trim()) return;

    onAssignSignal(
      targetDevice.id,
      targetButtonId,
      newButtonLabel.trim() || 'Przechwycony kod',
      {
        protocol: captured.protocol,
        code: captured.code,
        bits: captured.bits,
        raw: captured.protocol === 'RAW' || captured.bits > 64 ? captured.raw : undefined,
      }
    );

    setSavedNotice(
      `Zapisano sygnał ${captured.protocol} (${captured.code}) w urządzeniu "${targetDevice.name}".`
    );
    setNewButtonLabel('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-6 min-w-0">
        <div className="bg-white border border-zinc-200 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-100">
            <div>
              <h1 className="font-display text-xl font-semibold text-zinc-900">
                Uczenie kodów IR z oryginalnego pilota
              </h1>
              <p className="text-sm text-zinc-500 mt-1">
                Odbiornik podczerwieni TSOP4838 / VS1838B rejestruje impulsy 38 kHz przez ESP8266.
              </p>
            </div>
            <button
              type="button"
              onClick={listening ? () => setListening(false) : handleStartListen}
              className={`min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-xl flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                listening
                  ? 'bg-orange-600 text-white hover:bg-orange-700'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>{listening ? 'Zatrzymaj nasłuch' : 'Rozpocznij nasłuch'}</span>
            </button>
          </div>

          <div className="mt-5 p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-700">
            {statusMessage}
          </div>

          {/* Przykładowe ramki w trybie podglądu */}
          <div className="mt-5">
            <div className="text-xs font-medium text-zinc-500 mb-2.5">
              Symulacja odczytu (do testów bez podpiętej płytki):
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_CAPTURED_FRAMES.map((sample, index) => (
                <button
                  key={sample.code}
                  type="button"
                  onClick={() => handleSimulateSample(index)}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
                >
                  {sample.name} ({sample.protocol})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Wizualizacja przechwyconej ramki */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 min-w-0 overflow-hidden">
          <h2 className="font-display text-base font-semibold text-zinc-900 mb-4">
            Analizator przechwyconej ramki
          </h2>

          {captured ? (
            <div className="space-y-5 min-w-0">
              <div className="space-y-4 pb-4 border-b border-zinc-100">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500">Kod HEX</div>
                  <div className="font-mono text-base sm:text-lg font-semibold text-orange-600 mt-0.5 break-all">
                    {captured.code}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 min-w-0">
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500">Protokół</div>
                    <div className="font-mono text-sm sm:text-base font-semibold text-zinc-900 mt-0.5 break-words">
                      {captured.protocol}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500">Długość</div>
                    <div className="font-mono text-sm sm:text-base font-semibold text-zinc-900 mt-0.5 tabular-nums">
                      {captured.bits} bitów
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500">Czas odczytu</div>
                    <div className="font-mono text-xs sm:text-sm font-medium text-zinc-700 mt-1 tabular-nums">
                      {captured.timestamp}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-zinc-500 mb-2">
                  <span>Przebieg impulsów RAW (mikrosekundy)</span>
                  <span className="font-mono tabular-nums">{captured.raw.length} próbek</span>
                </div>
                <div className="bg-zinc-950 rounded-xl p-4 overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${Math.max(captured.raw.length * 10, 300)} 76`}
                    className="w-full h-20 min-w-[320px]"
                    role="img"
                    aria-label="Wykres impulsów podczerwieni RAW"
                  >
                    {captured.raw.map((val, idx) => {
                      const isMark = idx % 2 === 0;
                      const height = Math.min(58, Math.max(8, Math.round(val / 80)));
                      const y = isMark ? 64 - height : 64 - Math.min(18, height / 2);
                      return (
                        <rect
                          key={idx}
                          x={idx * 10}
                          y={y}
                          width={6}
                          height={isMark ? height : 4}
                          rx={1}
                          fill={isMark ? '#ea580c' : '#3f3f46'}
                        />
                      );
                    })}
                  </svg>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-600 mb-1.5">Surowe czasy (µs)</div>
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 font-mono text-xs text-zinc-700 break-all max-h-24 overflow-y-auto">
                  [{captured.raw.join(', ')}]
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-zinc-500">
              Brak przechwyconej ramki. Uruchom nasłuch z ESP8266 lub wybierz próbkę testową powyżej.
            </div>
          )}
        </div>
      </div>

      {/* Prawa kolumna: Przypisanie kodu do przycisku */}
      <aside className="lg:col-span-5">
        <form
          onSubmit={handleSaveToRemote}
          className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-zinc-900">
            Przypisz przechwycony kod do pilota
          </h2>

          <div>
            <label htmlFor="assign-device" className="block text-xs font-medium text-zinc-600 mb-1">
              Urządzenie docelowe
            </label>
            <select
              id="assign-device"
              value={targetDevice?.id ?? ''}
              onChange={(e) => {
                setTargetDeviceId(e.target.value);
                setTargetButtonId('new');
              }}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.brand})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assign-button" className="block text-xs font-medium text-zinc-600 mb-1">
              Przycisk na pilocie
            </label>
            <select
              id="assign-button"
              value={targetButtonId}
              onChange={(e) => setTargetButtonId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl bg-white focus:outline-none focus:border-orange-600"
            >
              <option value="new">+ Utwórz nowy własny przycisk</option>
              {targetDevice?.buttons
                .filter((b: RemoteButton) => b.role !== 'spacer')
                .flatMap((b: RemoteButton) => {
                  if (b.role === 'dual') {
                    return [
                      <option key={`${b.id}::primary`} value={`${b.id}::primary`}>
                        Nadpisz: {b.label} ({b.primaryLabel || '+'}) [{b.signal.code}]
                      </option>,
                      <option key={`${b.id}::secondary`} value={`${b.id}::secondary`}>
                        Nadpisz: {b.label} ({b.secondaryLabel || '-'}) [
                        {b.secondarySignal?.code ?? '0x0'}]
                      </option>,
                    ];
                  }
                  return [
                    <option key={b.id} value={b.id}>
                      Nadpisz: {b.label} ({b.signal.code})
                    </option>,
                  ];
                })}
            </select>
          </div>

          {targetButtonId === 'new' && (
            <div>
              <label htmlFor="new-learned-label" className="block text-xs font-medium text-zinc-600 mb-1">
                Nazwa nowego przycisku
              </label>
              <input
                id="new-learned-label"
                type="text"
                required
                placeholder="np. HDMI 2 lub Smart TV"
                value={newButtonLabel}
                onChange={(e) => setNewButtonLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-300 rounded-xl focus:outline-none focus:border-orange-600"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={!captured}
            className="w-full min-h-[46px] px-4 py-2.5 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-zinc-300 disabled:text-zinc-500 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Zapisz kod na pilocie</span>
          </button>

          {savedNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
              <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
              <span>{savedNotice}</span>
            </div>
          )}
        </form>
      </aside>
    </div>
  );
}
