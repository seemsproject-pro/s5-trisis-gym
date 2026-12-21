import React from 'react';
import { NAV_ITEMS } from './navItems';

export default function BottomNav({ activeTab, onSelectTab }) {
  return (
    <nav
      aria-label="Navigasi Utama"
      className="md:hidden fixed bottom-3 left-3 right-3 z-40 rounded-full bg-neutral-950/85 backdrop-blur-2xl border border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.85)] px-2 py-1.5"
    >
      <div className="max-w-md mx-auto grid grid-cols-4 h-13">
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
              className={`flex flex-col items-center justify-center gap-1 w-full h-full rounded-full relative transition-all duration-300 cursor-pointer ${
                isActive
                  ? 'bg-amber-400/15 text-amber-400'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className={`w-4.5 h-4.5 transition-all duration-300 ${isActive ? 'text-amber-400 scale-110' : 'text-zinc-400'}`} />
              <span className={`text-[10px] tracking-tight leading-none ${isActive ? 'font-bold text-amber-400' : 'font-medium text-zinc-400'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
