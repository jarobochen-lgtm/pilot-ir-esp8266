import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>Zainstaluj aplikację (PWA)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Zainstaluj na iPhone / iPad</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-zinc-200 p-6 shadow-xl">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                <h3 className="font-display text-base font-semibold text-zinc-900">
                  Instalacja na iOS Safari
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Zamknij"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-zinc-600 list-decimal list-inside">
                <li>Naciśnij ikonę <strong>Udostępnij</strong> na pasku Safari.</li>
                <li>Przewiń w dół i wybierz <strong>Do ekranu początkowego</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 cursor-pointer"
              >
                Zamknij
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="w-full min-h-[44px] px-4 py-2.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>Instalacja na Androidzie (PWA)</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-zinc-200 p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100">
              <h3 className="font-display text-base font-semibold text-zinc-900">
                Instalacja na telefonie Android
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Zamknij"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-2 text-sm text-zinc-600 list-decimal list-inside leading-relaxed">
              <li>Otwórz tę aplikację w przeglądarce <strong>Chrome</strong> na Androidzie (przez udostępniony link aplikacji).</li>
              <li>Kliknij menu <strong>⋮</strong> w prawym górnym rogu i wybierz <strong>Zainstaluj aplikację</strong> (lub <strong>Dodaj do ekranu głównego</strong>).</li>
              <li>Po instalacji aplikacja działa również offline podczas połączenia z siecią Wi-Fi AP modułu ESP8266.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 cursor-pointer"
            >
              Rozumiem
            </button>
          </div>
        </div>
      )}
    </>
  );
}
