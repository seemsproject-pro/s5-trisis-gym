import React from 'react';
import { NAV_ITEMS } from './navItems';

export default function BottomNav({ activeTab, onSelectTab }) {
  return (
    <nav
      aria-label="Navigasi Utama"
      className="md:hidden fixed left-3 right-3 bottom-nav-safe z-40 rounded-2xl bg-neutral-950/92 backdrop-blur-2xl border border-white/15 shadow-[0_18px_42px_rgba(0,0,0,0.9)] px-1.5 py-1.5"
    >
      <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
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
              className={`min-h-[50px] py-1.5 px-1 flex flex-col items-center justify-center gap-1 w-full rounded-xl relative transition-all duration-200 cursor-pointer active:scale-95 ${
                isActive
                  ? 'bg-amber-400/16 text-amber-400 border border-amber-400/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Icon
                className={`w-5 h-5 transition-transform duration-200 ${
                  isActive ? 'text-amber-400 scale-105' : 'text-zinc-400'
                }`}
              />
              <span
                className={`text-[10px] tracking-tight leading-none truncate max-w-full ${
                  isActive ? 'font-extrabold text-amber-300' : 'font-semibold text-zinc-400'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
