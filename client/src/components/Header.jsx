import React from 'react';
import { CreditCard, LogOut, Building2, ShieldCheck } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function Header({
  user,
  currentRole = 'member',
  onToggleRole,
  onOpenCard,
  onLogout,
  onGoToLanding
}) {
  return (
    <header className="sticky top-0 z-30 px-3 sm:px-4 md:px-8 pt-safe pb-1">
      <div className="max-w-md md:max-w-3xl lg:max-w-6xl mx-auto rounded-full bg-neutral-950/88 backdrop-blur-2xl border border-white/15 shadow-[0_12px_32px_rgba(0,0,0,0.78)] px-3 sm:px-5 py-1.5 sm:py-2 flex items-center justify-between gap-2">
        {/* Brand Logo & Name (Mobile) */}
        <div className="flex items-center gap-2 md:hidden min-w-0">
          <img
            src="/logo.png"
            alt="Trisis Gym Logo"
            className="h-7 sm:h-8 w-auto object-contain shrink-0 drop-shadow-sm"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-[13px] sm:text-sm tracking-tight text-white whitespace-nowrap">
                TRISIS<span className="text-amber-400">GYM</span>
              </span>
              <span className="hidden sm:inline-flex">
                <StatusBadge status={currentRole === 'admin' ? 'ADMIN' : 'MEMBER'} size="xs" />
              </span>
            </div>
            <p className="text-[8px] text-zinc-400 font-semibold tracking-wider uppercase leading-none whitespace-nowrap">
              Bogor Club
            </p>
          </div>
        </div>

        {/* Member/Admin Greeting on Desktop/Tablet header */}
        <div className="hidden md:flex items-center gap-2.5">
          <span className="text-xs font-semibold text-zinc-200 bg-white/[0.04] border border-white/[0.08] px-3.5 py-1.5 rounded-full flex items-center gap-2">
            {currentRole === 'admin' ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Panel Pengelola &amp; Kasir</span>
              </>
            ) : (
              <>
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user?.name || 'Member'}
                    className="w-5 h-5 rounded-full object-cover border border-amber-400/50 shrink-0"
                  />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 status-dot-live" />
                )}
                <span>{user?.name || 'Member Trisis Gym'}</span>
              </>
            )}
          </span>
        </div>

        {/* Quick Actions — Generous >=38px Touch Targets on Mobile */}
        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0">
          {onToggleRole && user?.role === 'admin' && (
            <button
              type="button"
              id="header-toggle-role"
              onClick={onToggleRole}
              title={`Beralih ke mode ${currentRole === 'admin' ? 'Member' : 'Admin'}`}
              aria-label="Ganti Peran Antara Member dan Admin"
              className={`flex items-center justify-center gap-1 min-h-[38px] text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95 ${
                currentRole === 'admin'
                  ? 'bg-amber-400 text-neutral-950 border-amber-400 hover:bg-amber-300'
                  : 'bg-zinc-900 text-zinc-300 hover:text-white border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  currentRole === 'admin' ? 'text-neutral-950' : 'text-amber-400'
                }`}
              />
              <span className="hidden sm:inline">
                {currentRole === 'admin' ? 'Panel Admin' : 'Mode Admin'}
              </span>
              <span className="sm:hidden">Admin</span>
            </button>
          )}

          {onGoToLanding && (
            <button
              type="button"
              onClick={onGoToLanding}
              title="Halaman Depan Gym"
              aria-label="Halaman Depan Gym"
              className="flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] text-[11px] sm:text-xs font-medium px-2.5 sm:px-3 py-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
            >
              <Building2 className="w-4 h-4 text-zinc-300 shrink-0" />
              <span className="hidden sm:inline">Profil Gym</span>
            </button>
          )}

          {currentRole !== 'admin' && (
            <button
              type="button"
              id="header-open-card"
              onClick={onOpenCard}
              title="Lihat Kartu Member Digital"
              aria-label="Lihat Kartu Member Digital"
              className="flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] text-[11px] sm:text-xs font-semibold px-3 py-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-100 border border-amber-400/25 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
            >
              <CreditCard className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden min-[350px]:inline">Kartu</span>
            </button>
          )}

          <button
            type="button"
            id="header-logout"
            onClick={onLogout}
            title="Keluar Akun"
            aria-label="Keluar Akun"
            className="flex items-center justify-center gap-1.5 min-h-[38px] min-w-[38px] text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-full bg-zinc-900 hover:bg-rose-950/30 text-zinc-300 hover:text-rose-300 border border-zinc-800 hover:border-rose-900/40 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
          >
            <LogOut className="w-4 h-4 text-rose-400/90 shrink-0" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
}
