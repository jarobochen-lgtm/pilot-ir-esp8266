import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n';

export function PWAInstallButton() {
  const { t } = useI18n();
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
        <span>{t('pwa.install')}</span>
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
          <span>{t('pwa.installIos')}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('pwa.installIos')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label={t('app.close')}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 list-decimal list-inside">
                <li>{t('pwa.iosStep1Prefix')} <strong>{t('pwa.iosStep1Action')}</strong></li>
                <li><strong>{t('pwa.iosStep2Action')}</strong></li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-zinc-900 dark:bg-orange-600 text-white text-sm font-semibold hover:bg-zinc-800 dark:hover:bg-orange-500 cursor-pointer"
              >
                {t('app.close')}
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
        <span>{t('pwa.installAndroid')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('pwa.installAndroid')}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t('app.close')}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-300 list-decimal list-inside leading-relaxed">
              <li>{t('pwa.androidStep1Prefix')} <strong>⋮</strong> → <strong>{t('pwa.androidStep1Action')}</strong></li>
              <li>{t('app.offline')}</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-zinc-900 dark:bg-orange-600 text-white text-sm font-semibold hover:bg-zinc-800 dark:hover:bg-orange-500 cursor-pointer"
            >
              {t('app.understand')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
