import React from 'react';
import { Settings, Tag, Users, Scan } from 'lucide-react';

const ADMIN_NAV_ITEMS = [
  { id: 'settings', label: 'Operasional', icon: Settings },
  { id: 'landing_cms', label: 'Konten', desktopLabel: 'Konten & harga', icon: Tag },
  { id: 'members', label: 'Member', icon: Users, countKey: 'totalMembers' },
  { id: 'attendance', label: 'Kasir', desktopLabel: 'Kasir & presensi', icon: Scan, countKey: 'todayCheckInsCount' }
];

export default function AdminBottomNav({ activeTab, onSelectTab, counts = {} }) {
  const activeIndex = Math.max(0, ADMIN_NAV_ITEMS.findIndex((tab) => tab.id === activeTab));

  return (
    <nav
      aria-label="Navigasi Admin"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0E1016] pb-[var(--safe-bottom)]"
    >
      <div className="relative max-w-3xl mx-auto grid grid-cols-4">
        <span
          aria-hidden="true"
          className="nav-marker absolute -top-px left-0 w-1/4 flex justify-center"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <span className="w-9 md:w-24 h-[3px] rounded-b-full bg-amber-400" />
        </span>

        {ADMIN_NAV_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const count = tab.countKey ? counts?.[tab.countKey] : undefined;
          return (
            <button
              key={tab.id}
              type="button"
              id={`admin-bottomnav-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group min-h-[60px] flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2.5 cursor-pointer ${
                isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon
                className={`w-5 h-5 shrink-0 transition-transform duration-200 group-active:scale-75 ${isActive ? 'text-amber-400' : ''}`}
                aria-hidden="true"
              />
              <span className={`text-xs md:text-sm leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}>
                <span className={tab.desktopLabel ? 'md:hidden' : ''}>{tab.label}</span>
                {tab.desktopLabel && <span className="hidden md:inline">{tab.desktopLabel}</span>}
              </span>
              {typeof count === 'number' && <span className="hidden md:inline text-sm leading-none text-zinc-400">{count}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
