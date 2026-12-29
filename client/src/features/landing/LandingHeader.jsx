import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

/** Baris atas halaman utama: transparan di atas foto, berwarna polos setelah halaman digulir. */
export default function LandingHeader({ links, isLoggedIn, onOpenAccount, onRegister, onLogout }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const accountLabel = isLoggedIn ? 'Halaman member' : 'Masuk';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 pt-[var(--safe-top)] border-b transition-colors duration-200 ${
        isScrolled || isMenuOpen ? 'bg-[#0E1016] border-white/[0.08]' : 'border-transparent'
      }`}
    >
      <div className="max-w-6xl mx-auto h-16 px-4 md:px-8 flex items-center justify-between gap-4">
        <a href="#hero" className="flex items-center gap-2.5 shrink-0">
          <img src="/logo-mark.png" alt="" className="h-11 w-11" />
          <span className="text-lg font-extrabold text-white whitespace-nowrap">Trisis Gym</span>
        </a>

        <nav aria-label="Navigasi halaman" className="hidden lg:flex items-center gap-8 text-sm font-semibold text-zinc-200">
          {links.map(({ href, label }) => (
            <a key={href} href={href} className="py-2 hover:text-amber-400 transition-colors">{label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenAccount}
            className={`min-h-[44px] px-3 text-sm font-semibold text-white hover:text-amber-400 cursor-pointer ${isLoggedIn ? 'hidden lg:block' : 'hidden sm:block'}`}
          >
            {accountLabel}
          </button>
          {isLoggedIn ? (
            <button type="button" onClick={onLogout} className="hidden sm:block min-h-[44px] px-3 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer">
              Keluar
            </button>
          ) : (
            <button type="button" onClick={onRegister} className="min-h-[44px] px-5 rounded-xl btn-gold-luxury text-sm cursor-pointer">
              Daftar
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? 'Tutup menu' : 'Buka menu'}
            className="lg:hidden w-11 h-11 -mr-2 flex items-center justify-center text-white cursor-pointer"
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {isMenuOpen && (
        <nav aria-label="Menu" className="lg:hidden px-4 pb-4 animate-fade-up">
          <ul className="divide-y divide-white/[0.08] text-base font-semibold text-white">
            {links.map(({ href, label }) => (
              <li key={href}>
                <a href={href} onClick={() => setIsMenuOpen(false)} className="min-h-[52px] flex items-center">{label}</a>
              </li>
            ))}
            <li>
              <button type="button" onClick={onOpenAccount} className="w-full min-h-[52px] text-left cursor-pointer">{accountLabel}</button>
            </li>
            {isLoggedIn && (
              <li>
                <button type="button" onClick={onLogout} className="w-full min-h-[52px] text-left text-zinc-300 cursor-pointer">Keluar</button>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
