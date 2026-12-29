import React from 'react';
import { CreditCard, Globe, LogOut } from 'lucide-react';
import { NAV_ITEMS } from './navItems';

const ROW =
  'w-full min-h-[44px] flex items-center justify-center lg:justify-start gap-3 px-3 rounded-xl text-sm cursor-pointer transition-colors';

/** Menu samping halaman member untuk tablet (ikon saja) dan laptop. */
export default function SideNav({ activeTab, onSelectTab, onOpenCard, onGoToLanding, onLogout }) {
  const shortcuts = [
    { id: 'card', label: 'Kartu member', icon: CreditCard, onClick: onOpenCard },
    onGoToLanding && { id: 'landing', label: 'Halaman depan gym', icon: Globe, onClick: onGoToLanding },
    { id: 'logout', label: 'Keluar', icon: LogOut, onClick: onLogout, buttonId: 'sidenav-logout' }
  ].filter(Boolean);

  return (
    <aside className="hidden md:flex sticky top-0 h-screen shrink-0 flex-col w-20 lg:w-60 px-3 py-6 border-r border-white/[0.07]">
      <div className="flex items-center justify-center lg:justify-start gap-3 lg:px-2">
        <img src="/logo-mark.png" alt="" className="w-12 h-12 shrink-0" />
        <span className="hidden lg:inline text-base font-extrabold text-white">Trisis Gym</span>
      </div>

      <nav aria-label="Navigasi Utama" className="flex-1 pt-8">
        <ul className="space-y-1">
          {NAV_ITEMS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <li key={tab.id}>
                <button
                  type="button"
                  id={`sidenav-${tab.id}`}
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={tab.label}
                  title={tab.label}
                  className={`${ROW} ${isActive ? 'bg-white/[0.07] text-white font-semibold' : 'text-zinc-400 hover:text-white'}`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-amber-400' : ''}`} aria-hidden="true" />
                  <span className="hidden lg:inline">{tab.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <ul className="pt-4 border-t border-white/[0.07] space-y-1">
        {shortcuts.map(({ id, label, icon: Icon, onClick, buttonId }) => (
          <li key={id}>
            <button type="button" id={buttonId} onClick={onClick} aria-label={label} title={label} className={`${ROW} text-zinc-400 hover:text-white`}>
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
