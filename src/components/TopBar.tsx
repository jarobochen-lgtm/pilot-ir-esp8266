import { Cpu, Moon, Radio, SlidersHorizontal, Smartphone, Sun, TvMinimal } from 'lucide-react';
import { AppExperienceMode } from '../types/ir';

export type AppTab = 'remote' | 'learn' | 'ap' | 'firmware' | 'simulator';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenConnection: () => void;
  connectionLabel: string;
  appMode: AppExperienceMode;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const STUDIO_NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string }[] = [
  { id: 'remote', label: 'Pilot', mobileLabel: 'Pilot' },
  { id: 'learn', label: 'Uczenie IR', mobileLabel: 'Uczenie' },
  { id: 'ap', label: 'Tryb AP', mobileLabel: 'Tryb AP' },
  { id: 'firmware', label: 'Kod ESP8266', mobileLabel: 'Kod .ino' },
  { id: 'simulator', label: 'Symulator PWA', mobileLabel: 'Symulator' },
];

const PILOT_NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string }[] = [
  { id: 'remote', label: 'Pilot', mobileLabel: 'Pilot' },
  { id: 'learn', label: 'Uczenie IR', mobileLabel: 'Uczenie IR' },
  { id: 'ap', label: 'Ustawienia', mobileLabel: 'Ustawienia' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenConnection,
  connectionLabel,
  appMode,
  darkMode,
  onToggleDarkMode,
}: TopBarProps) {
  const navItems = appMode === 'pilot' ? PILOT_NAV_ITEMS : STUDIO_NAV_ITEMS;

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => onSelectTab('remote')}
            className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
          >
            {appMode === 'pilot' ? 'IR Pilot' : 'IR Studio'}
          </button>

          <nav
            aria-label="Nawigacja główna"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 ${
                    isActive
                      ? 'text-zinc-900 dark:text-white font-semibold'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-orange-600 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Włącz tryb jasny' : 'Włącz tryb nocny'}
              title={darkMode ? 'Tryb jasny' : 'Tryb nocny'}
              className="w-10 h-10 flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-amber-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenConnection}
              className="px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-zinc-900 dark:bg-orange-600 hover:bg-zinc-800 dark:hover:bg-orange-700 rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              {connectionLabel}
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Nawigacja mobilna"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe"
      >
        <div className={`grid ${appMode === 'pilot' ? 'grid-cols-3' : 'grid-cols-5'} h-[60px]`}>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const Icon =
              item.id === 'remote'
                ? TvMinimal
                : item.id === 'learn'
                  ? Radio
                  : item.id === 'ap'
                    ? SlidersHorizontal
                    : item.id === 'firmware'
                      ? Cpu
                      : Smartphone;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="text-[11px] font-medium mt-1 whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
