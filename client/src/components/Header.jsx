import React from 'react';
import { CreditCard, ExternalLink, LogOut } from 'lucide-react';

const ACTION =
  'min-h-[44px] px-2 inline-flex items-center gap-2 text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer whitespace-nowrap active:opacity-70';

function Brand({ label }) {
  return (
    <>
      <img src="/logo-mark.png" alt="" className="h-10 w-10 shrink-0" />
      <span className="text-base font-extrabold text-white whitespace-nowrap">{label}</span>
    </>
  );
}

/** Baris atas. Di laptop, halaman member memakai SideNav sehingga baris ini hanya tampil untuk admin. */
export default function Header({ currentRole = 'member', onOpenCard, onLogout, onGoToLanding }) {
  const isAdmin = currentRole === 'admin';

  return (
    <header className={`pt-safe px-4 md:px-8 ${isAdmin ? '' : 'md:hidden'}`}>
      <div className="max-w-md md:max-w-3xl lg:max-w-6xl mx-auto min-h-[52px] flex items-center justify-between gap-3">
        {onGoToLanding && !isAdmin ? (
          <button type="button" onClick={onGoToLanding} title="Halaman depan gym" className="flex items-center gap-2.5 cursor-pointer">
            <Brand label="Trisis Gym" />
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <Brand label={isAdmin ? 'Admin' : 'Trisis Gym'} />
          </div>
        )}

        {isAdmin ? (
          <div className="flex items-center gap-1 sm:gap-4">
            <button type="button" onClick={onGoToLanding} className={ACTION}>
              <ExternalLink className="w-4 h-4 text-zinc-400" aria-hidden="true" />
              <span>Lihat web</span>
            </button>
            <button type="button" id="admin-logout" onClick={onLogout} className={ACTION}>
              <LogOut className="w-4 h-4 text-zinc-400" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        ) : (
          <button type="button" id="header-open-card" onClick={onOpenCard} className={ACTION}>
            <CreditCard className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <span>Kartu</span>
          </button>
        )}
      </div>
    </header>
  );
}
