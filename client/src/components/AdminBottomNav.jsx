import React from 'react';
import { Settings, Sparkles, Users, Scan } from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  {
    id: 'settings',
    label: 'Operasional',
    desktopLabel: 'Operasional',
    icon: Settings
  },
  {
    id: 'landing_cms',
    label: 'Konten',
    desktopLabel: 'Konten & Harga',
    icon: Sparkles
  },
  {
    id: 'members',
    label: 'Member',
    desktopLabel: 'Data Member',
    icon: Users,
    countKey: 'totalMembers'
  },
  {
    id: 'attendance',
    label: 'Presensi',
    desktopLabel: 'Kasir & Presensi',
    icon: Scan,
    countKey: 'todayCheckInsCount'
  }
];

export default function AdminBottomNav({ activeTab, onSelectTab, counts = {} }) {
  return (
    <nav
      aria-label="Navigasi Footer Admin"
      className="fixed left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[calc(100%-3rem)] md:max-w-2xl bottom-nav-safe md:bottom-4 z-40 rounded-2xl md:rounded-full bg-neutral-950/94 backdrop-blur-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.92)] px-1.5 md:px-2.5 py-1.5"
    >
      <div className="grid grid-cols-4 gap-1 md:gap-1.5">
        {ADMIN_NAV_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const badgeVal = tab.countKey !== undefined ? counts?.[tab.countKey] : undefined;

          return (
            <button
              key={tab.id}
              type="button"
              id={`admin-bottomnav-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[50px] md:min-h-[46px] py-1.5 px-1 md:px-3.5 flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 w-full rounded-xl md:rounded-full relative transition-all duration-200 cursor-pointer active:scale-95 ${
                isActive
                  ? 'bg-amber-400 text-neutral-950 font-extrabold shadow-md shadow-amber-500/20'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-4 h-4 md:w-4 md:h-4 shrink-0 transition-transform duration-200 ${
                    isActive ? 'text-neutral-950 scale-105' : 'text-zinc-400'
                  }`}
                />
                {typeof badgeVal === 'number' && badgeVal > 0 && (
                  <span
                    className={`md:hidden -top-1.5 -right-3 px-1 min-w-[15px] h-[15px] rounded-full text-[9px] font-extrabold flex items-center justify-center leading-none absolute ${
                      isActive
                        ? 'bg-neutral-950 text-amber-300'
                        : 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                    }`}
                  >
                    {badgeVal}
                  </span>
                )}
              </div>

              <span
                className={`text-[10px] md:text-xs tracking-tight leading-none truncate max-w-full ${
                  isActive ? 'font-extrabold text-neutral-950' : 'font-semibold text-zinc-300'
                }`}
              >
                <span className="md:hidden">{tab.label}</span>
                <span className="hidden md:inline">{tab.desktopLabel}</span>
              </span>

              {typeof badgeVal === 'number' && (
                <span
                  className={`hidden md:inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                    isActive
                      ? 'bg-neutral-950/85 text-amber-300'
                      : 'bg-white/[0.07] text-zinc-300 border border-white/10'
                  }`}
                >
                  {badgeVal}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
