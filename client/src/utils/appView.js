/** Menentukan tampilan pertama dari URL langsung (/admin, /login, ?portal=admin, #admin). */
export function getInitialUrlTarget(location, inApp) {
  const path = location.pathname.toLowerCase();
  const search = location.search.toLowerCase();
  const hash = location.hash.toLowerCase();

  if (
    path === '/admin' ||
    path === '/login-admin' ||
    search.includes('portal=admin') ||
    search.includes('role=admin') ||
    hash === '#admin'
  ) {
    return { mode: 'admin_portal', role: 'admin' };
  }
  if (path === '/profil/edit' || path === '/profile/edit') {
    return { mode: 'member_tab', role: 'member', tab: 'edit_profile' };
  }
  if (path === '/profil' || path === '/profile') {
    return { mode: 'member_tab', role: 'member', tab: 'profile' };
  }
  if (
    path === '/login' ||
    path === '/portal' ||
    search.includes('portal=login') ||
    search.includes('portal=member') ||
    hash === '#login'
  ) {
    return { mode: 'login', role: 'member' };
  }
  if (inApp) return { mode: 'member_tab', role: 'member', tab: 'dashboard' };
  return { mode: 'landing', role: null };
}

/**
 * Aplikasi Android khusus area member: halaman depan web diganti area member,
 * yang menampilkan form login bila belum masuk.
 */
export function resolveViewMode(viewMode, inApp) {
  return inApp && viewMode === 'landing' ? 'member' : viewMode;
}
