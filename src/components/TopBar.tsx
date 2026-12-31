import { Cpu, Radio, SlidersHorizontal, Smartphone, TvMinimal } from 'lucide-react';

export type AppTab = 'remote' | 'learn' | 'ap' | 'firmware' | 'simulator';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenConnection: () => void;
  connectionLabel: string;
}

const NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string }[] = [
  { id: 'remote', label: 'Pilot', mobileLabel: 'Pilot' },
  { id: 'learn', label: 'Uczenie IR', mobileLabel: 'Uczenie' },
  { id: 'ap', label: 'Tryb AP', mobileLabel: 'Tryb AP' },
  { id: 'firmware', label: 'Kod ESP8266', mobileLabel: 'Kod .ino' },
  { id: 'simulator', label: 'Symulator PWA', mobileLabel: 'Symulator' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenConnection,
  connectionLabel,
}: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 md:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onSelectTab('remote')}
            className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
          >
            IR Studio
          </button>

          <nav
            aria-label="Nawigacja główna"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 ${
                    isActive
                      ? 'text-zinc-900 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-900'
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

          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenConnection}
              className="px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              {connectionLabel}
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Nawigacja mobilna"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {NAV_ITEMS.map((item) => {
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
                  isActive ? 'text-orange-600' : 'text-zinc-500 hover:text-zinc-900'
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
