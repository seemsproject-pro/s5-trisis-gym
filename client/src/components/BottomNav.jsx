import React from 'react';
import { NAV_ITEMS } from './navItems';

export default function BottomNav({ activeTab, onSelectTab }) {
  const activeIndex = Math.max(0, NAV_ITEMS.findIndex((tab) => tab.id === activeTab));

  return (
    <nav
      aria-label="Navigasi Utama"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0E1016] pb-[var(--safe-bottom)]"
    >
      <div className="relative max-w-md mx-auto grid grid-cols-4">
        <span
          aria-hidden="true"
          className="nav-marker absolute -top-px left-0 w-1/4 flex justify-center"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        >
          <span className="w-9 h-[3px] rounded-b-full bg-amber-400" />
        </span>

        {NAV_ITEMS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              id={`bottomnav-${tab.id}`}
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group min-h-[60px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                isActive ? 'text-white' : 'text-zinc-400'
              }`}
            >
              <Icon
                className={`w-[22px] h-[22px] transition-transform duration-200 group-active:scale-75 ${isActive ? 'text-amber-400' : ''}`}
                aria-hidden="true"
              />
              <span className={`text-xs leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
