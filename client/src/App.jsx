import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import AdminBottomNav from './components/AdminBottomNav';
import SideNav from './components/SideNav';
import MemberCardModal from './components/MemberCardModal';
import CheckInModal from './components/CheckInModal';
import MidtransPaymentModal from './components/MidtransPaymentModal';
import { apiService } from './services/apiService';
import { isRunningInNativeApp, initNativeMobileBridge } from './utils/nativeApp';

const LoginView = lazy(() => import('./features/auth/LoginView'));
const AdminLoginView = lazy(() => import('./features/auth/AdminLoginView'));
const DashboardView = lazy(() => import('./features/dashboard/DashboardView'));
const ProfileView = lazy(() => import('./features/profile/ProfileView'));
const EditProfileView = lazy(() => import('./features/profile/EditProfileView'));
const RecommendationsView = lazy(() => import('./features/recommendations/RecommendationsView'));
const ActivityView = lazy(() => import('./features/activity/ActivityView'));
const GymLandingView = lazy(() => import('./features/landing/GymLandingView'));
const AdminDashboardView = lazy(() => import('./features/admin/AdminDashboardView'));

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[45vh] flex flex-col items-center justify-center gap-3 text-zinc-400 py-16"
    >
      <div className="w-8 h-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
      <p className="text-xs font-medium tracking-wide">Memuat tampilan Trisis Gym...</p>
    </div>
  );
}

// Deteksi URL langsung (/admin, /login, ?portal=admin, #admin)
function getInitialUrlTarget() {
  if (typeof window === 'undefined') return { mode: 'landing', role: null };
  const path = window.location.pathname.toLowerCase();
  const search = window.location.search.toLowerCase();
  const hash = window.location.hash.toLowerCase();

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
  // Saat dibuka dari Aplikasi Android (/?app=android), langsung masuk ke Beranda Member atau Login Member
  if (isRunningInNativeApp() && (path === '/' || path === '')) {
    return { mode: 'member_tab', role: 'member', tab: 'dashboard' };
  }
  return { mode: 'landing', role: null };
}

export default function App() {
  const [initialUrlTarget] = useState(() => getInitialUrlTarget());
  const [auth, setAuth] = useState(() => apiService.getAuthStatus());
  const [profile, setProfile] = useState(() => {
    try {
      const stored = localStorage.getItem('trisis_gym_profile');
      if (stored) return JSON.parse(stored);
    } catch {}
    return {
      age: 23,
      gender: 'male',
      height: 172,
      weight: 68,
      targetWeight: 72,
      daysPerWeek: 4,
      experienceLevel: 'intermediate',
      fitnessGoal: 'muscle_building'
    };
  });
  const [activities, setActivities] = useState(() => apiService.getActivities());
  const [stats, setStats] = useState(() => apiService.getStats());

  // 'landing' (Profil & Tawaran Gym) | 'login' (Login Member Google) | 'admin_login' (Login Admin Manual) | 'member' (Dashboard Member / Panel Admin)
  const [viewMode, setViewMode] = useState(() => {
    if (initialUrlTarget.mode === 'admin_portal') {
      return auth.isAuthenticated && auth.user?.role === 'admin' ? 'member' : 'admin_login';
    }
    if (initialUrlTarget.mode === 'member_tab') {
      return auth.isAuthenticated && auth.user?.role !== 'admin' ? 'member' : 'login';
    }
    if (initialUrlTarget.mode === 'login') {
      return auth.isAuthenticated && auth.user?.role !== 'admin' ? 'member' : 'login';
    }
    return 'landing';
  });
  // 'member' | 'admin'
  const [currentRole, setCurrentRole] = useState(() => {
    return initialUrlTarget.mode === 'admin_portal' ? 'admin' : 'member';
  });
  const [activeTab, setActiveTab] = useState(() => initialUrlTarget.tab || 'dashboard');
  const [activeAdminTab, setActiveAdminTab] = useState('settings');
  const [adminNavCounts, setAdminNavCounts] = useState({ totalMembers: 0, todayCheckInsCount: 0 });
  const [editProfileCategory, setEditProfileCategory] = useState('general');
  const [loginInitialMode, setLoginInitialMode] = useState('login');
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState({ id: 'bulanan', name: 'Paket Bulanan (Monthly Pass)', numericPrice: 100000 });
  const [toastMessage, setToastMessage] = useState(null);

  const hardwareBackRef = useRef(null);
  useEffect(() => {
    hardwareBackRef.current = () => {
      if (isPaymentModalOpen) {
        setIsPaymentModalOpen(false);
        return true;
      }
      if (isCheckInModalOpen) {
        setIsCheckInModalOpen(false);
        return true;
      }
      if (isCardModalOpen) {
        setIsCardModalOpen(false);
        return true;
      }
      if (viewMode === 'member' && currentRole === 'member' && activeTab === 'edit_profile') {
        setActiveTab('profile');
        return true;
      }
      if (viewMode === 'member' && currentRole === 'member' && activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }
      return false;
    };
  });

  // Inisialisasi bridge Capacitor Android (StatusBar #07080C, SplashScreen, & tombol Back fisik)
  useEffect(() => {
    let cleanup = null;
    initNativeMobileBridge(() => hardwareBackRef.current?.() || false).then((fn) => {
      cleanup = fn;
    });
    return () => {
      cleanup?.();
    };
  }, []);

  // Verifikasi sesi JWT & sinkronisasi profil/aktivitas dari backend saat aplikasi dibuka
  useEffect(() => {
    let active = true;
    const syncBackendSession = async () => {
      try {
        if (!auth.isAuthenticated) {
          const gymSettings = await apiService.getGymSettings();
          if (!active) return;
          if (gymSettings) {
            setStats((prev) => ({ ...(prev || {}), gymSettings }));
          }
          return;
        }

        const sessionRes = await apiService.verifySession();
        if (!active) return;
        const verifiedUser = sessionRes?.user || (sessionRes?.id ? sessionRes : null);
        if (!verifiedUser) {
          setAuth({ isAuthenticated: false, user: null });
          if (initialUrlTarget.mode === 'admin_portal') {
            setCurrentRole('admin');
            setViewMode('admin_login');
          } else {
            setCurrentRole('member');
          }
          return;
        }
        // Pisahkan ketat: portal /admin hanya menerima admin, portal member hanya menerima member
        if (initialUrlTarget.mode === 'admin_portal' && verifiedUser.role !== 'admin') {
          setAuth({ isAuthenticated: false, user: null });
          setCurrentRole('admin');
          setViewMode('admin_login');
          return;
        }
        if (initialUrlTarget.mode !== 'admin_portal' && verifiedUser.role === 'admin') {
          setAuth({ isAuthenticated: false, user: null });
          setCurrentRole('member');
          return;
        }
        setAuth({ isAuthenticated: true, user: verifiedUser });
        setCurrentRole(verifiedUser.role === 'admin' ? 'admin' : 'member');

        // Jika kembali dari halaman redirect Midtrans (?midtrans_order=...), verifikasi otomatis ke backend Midtrans
        const params = new URLSearchParams(window.location.search);
        const returnMidtransOrder = params.get('midtrans_order');
        if (returnMidtransOrder && verifiedUser.role !== 'admin') {
          params.delete('midtrans_order');
          const nextSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', cleanUrl);
          setViewMode('member');
          try {
            const verifyRes = await apiService.verifyMidtransTransaction(returnMidtransOrder);
            if (active && verifyRes?.paid) {
              if (verifyRes.user) {
                setAuth({ isAuthenticated: true, user: verifyRes.user });
              }
              setToastMessage('Pembayaran Midtrans terverifikasi! Paket membership Anda telah aktif.');
              setTimeout(() => setToastMessage(null), 3500);
            }
          } catch {
            // Diabaikan bila order tidak valid
          }
        }

        const [p, dash] = await Promise.all([
          apiService.getProfile(),
          apiService.fetchDashboardState()
        ]);
        if (!active) return;
        if (p && typeof p === 'object') {
          setProfile(p);
        }
        if (dash) {
          setActivities(dash.activities || apiService.getActivities());
          setStats(dash.stats || apiService.getStats());
        }
      } catch (err) {
        console.warn('Gagal menyinkronkan sesi backend:', err);
      }
    };
    syncBackendSession();
    return () => { active = false; };
  }, [auth.isAuthenticated, auth.user?.id, initialUrlTarget.mode]);

  // Sinkronisasi otomatis lintas tab (ketika Admin mengubah pengaturan, harga, status member, atau presensi di tab lain)
  useEffect(() => {
    let active = true;
    const syncLiveCrossTab = async () => {
      try {
        const gymSettings = await apiService.getGymSettings();
        if (!active) return;
        if (gymSettings) {
          setStats((prev) => ({ ...(prev || {}), gymSettings }));
        }
        if (auth.isAuthenticated && currentRole === 'member') {
          const [p, dash] = await Promise.all([
            apiService.getProfile(),
            apiService.fetchDashboardState()
          ]);
          if (!active) return;
          if (p && typeof p === 'object') setProfile(p);
          if (dash) {
            setActivities(dash.activities || apiService.getActivities());
            setStats(dash.stats || apiService.getStats());
            if (dash.user) {
              setAuth((prev) => (prev.isAuthenticated ? { ...prev, user: dash.user } : prev));
            }
          }
        }
      } catch {
        // Abaikan bila offline sementara
      }
    };

    const onWindowFocus = () => {
      syncLiveCrossTab();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncLiveCrossTab();
      }
    };

    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [auth.isAuthenticated, currentRole]);

  // Segarkan gymSettings saat kembali ke halaman utama (landing)
  useEffect(() => {
    if (viewMode !== 'landing') return;
    let active = true;
    apiService
      .getGymSettings()
      .then((gymSettings) => {
        if (active && gymSettings) {
          setStats((prev) => ({ ...(prev || {}), gymSettings }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [viewMode]);

  // Sinkronisasi tombol Back browser antara Halaman Profil (/profil) dan Halaman Edit Profil (/profil/edit)
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (path === '/profil/edit' || path === '/profile/edit') {
        setActiveTab('edit_profile');
      } else if (path === '/profil' || path === '/profile') {
        setActiveTab('profile');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectMemberTab = (tabId) => {
    setActiveTab(tabId);
    if (currentRole === 'member') {
      const targetPath =
        tabId === 'profile'
          ? '/profil'
          : tabId === 'edit_profile'
          ? '/profil/edit'
          : '/member';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAdminTab = (nextAdminTab) => {
    setActiveAdminTab(nextAdminTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEditProfile = (category = 'general') => {
    setEditProfileCategory(category === 'fitness' ? 'fitness' : 'general');
    setActiveTab('edit_profile');
    if (window.location.pathname !== '/profil/edit') {
      window.history.pushState({}, '', '/profil/edit');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToProfile = () => {
    setActiveTab('profile');
    if (window.location.pathname !== '/profil') {
      window.history.pushState({}, '', '/profil');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Sinkronisasi data saat aksi terjadi
  const refreshState = async () => {
    try {
      const [p, dash] = await Promise.all([
        apiService.getProfile(),
        apiService.fetchDashboardState()
      ]);
      if (p && typeof p === 'object') setProfile(p);
      if (dash) {
        setActivities(dash.activities || apiService.getActivities());
        setStats(dash.stats || apiService.getStats());
        if (dash.user) {
          setAuth(prev => prev.isAuthenticated ? { ...prev, user: dash.user } : prev);
        }
      }
    } catch {
      setActivities(apiService.getActivities());
      setStats(apiService.getStats());
    }
  };

  const handleOpenMemberSite = () => {
    window.open('/', '_blank', 'noopener,noreferrer');
  };

  const handleLogin = async (user) => {
    const role = user.role === 'admin' ? 'admin' : 'member';
    apiService.setActiveRole(role);
    setCurrentRole(role);
    setAuth({ isAuthenticated: true, user });
    await refreshState();
    const needsProfileSetup = role === 'member' && user?.profileCompleted === false;
    if (role === 'member') {
      const targetPath = needsProfileSetup ? '/profil/edit' : '/member';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      if (needsProfileSetup) {
        setEditProfileCategory('general');
      }
    }
    setActiveTab(needsProfileSetup ? 'edit_profile' : 'dashboard');
    setViewMode('member');
    showToast(
      role === 'admin'
        ? 'Selamat datang di Panel Admin Trisis Gym!'
        : needsProfileSetup
        ? `Selamat datang, ${user.name}! Lengkapi nomor WhatsApp & profil fisik Anda terlebih dahulu.`
        : `Selamat datang, ${user.name}!`
    );
  };

  const handleLogout = async () => {
    const wasAdminPortal = currentRole === 'admin' || initialUrlTarget.mode === 'admin_portal';
    setIsCardModalOpen(false);
    setIsCheckInModalOpen(false);
    setIsPaymentModalOpen(false);
    await apiService.logout();
    setAuth({ isAuthenticated: false, user: null });
    setActivities([]);
    setActiveTab('dashboard');
    setLoginInitialMode('login');
    if (wasAdminPortal) {
      setCurrentRole('admin');
      if (window.location.pathname !== '/admin') {
        window.history.pushState({}, '', '/admin');
      }
      setViewMode('admin_login');
      showToast('Anda telah keluar dari Panel Admin.');
    } else {
      setCurrentRole('member');
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/');
      }
      setViewMode('landing');
      showToast('Anda telah keluar sepenuhnya dari sistem Trisis Gym.');
    }
  };

  const handleUpdateProfile = async (newProfileData) => {
    const res = await apiService.updateProfile(newProfileData);
    const updatedProfile = res?.data || newProfileData;
    setProfile(updatedProfile);
    setAuth((prev) => {
      if (!prev.isAuthenticated || !prev.user) return prev;
      const mergedUser = {
        ...prev.user,
        name: updatedProfile.name || prev.user.name,
        email: updatedProfile.email || prev.user.email,
        phone: updatedProfile.phone !== undefined ? updatedProfile.phone : prev.user.phone,
        avatarUrl: updatedProfile.avatarUrl !== undefined ? updatedProfile.avatarUrl : prev.user.avatarUrl,
        emergencyContact: updatedProfile.emergencyContact !== undefined ? updatedProfile.emergencyContact : prev.user.emergencyContact,
        address: updatedProfile.address !== undefined ? updatedProfile.address : prev.user.address,
        profileCompleted:
          updatedProfile.profileCompleted !== undefined
            ? Boolean(updatedProfile.profileCompleted)
            : Boolean(updatedProfile.phone || prev.user.phone)
      };
      try {
        localStorage.setItem('trisis_member_auth', JSON.stringify({ isAuthenticated: true, user: mergedUser }));
      } catch {
        // ignore storage quota errors
      }
      return { ...prev, user: mergedUser };
    });
    refreshState();
    showToast(res?.message || 'Profil berhasil diperbarui!');
    return res;
  };

  const handleOpenPayment = (plan) => {
    if (plan) setPaymentPlan(plan);
    setIsPaymentModalOpen(true);
  };

  const handleMidtransPaymentVerified = async (verifyResult) => {
    if (verifyResult?.user) {
      setAuth((prev) => ({ ...prev, user: verifyResult.user }));
    } else {
      const verified = await apiService.verifySession();
      if (verified.isAuthenticated && verified.user) {
        setAuth(verified);
      }
    }
    refreshState();
    showToast('Pembayaran terkonfirmasi oleh Midtrans! Paket membership Anda telah aktif.');
    return verifyResult;
  };

  // 1. TAMPILAN HALAMAN DEPAN: PROFIL & PENAWARAN GYM (PUBLIK)
  if (viewMode === 'landing') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#090A0E]"><ViewLoadingFallback /></div>}>
        <GymLandingView
          auth={auth}
          gymSettings={stats?.gymSettings}
          onOpenLogin={(mode = 'login') => {
            if (auth.isAuthenticated && auth.user?.role !== 'admin') {
              setActiveTab('dashboard');
              setViewMode('member');
              return;
            }
            setLoginInitialMode(mode === 'register' ? 'register' : 'login');
            if (window.location.pathname !== '/login') {
              window.history.pushState({}, '', '/login');
            }
            setViewMode('login');
          }}
          onGoogleSuccess={handleLogin}
          onGoToDashboard={(selectedPlanFromLanding) => {
            if (auth.isAuthenticated) {
              setActiveTab('dashboard');
              setViewMode('member');
              if (selectedPlanFromLanding && selectedPlanFromLanding.id) {
                setPaymentPlan(selectedPlanFromLanding);
                setIsPaymentModalOpen(true);
              }
            } else {
              if (window.location.pathname !== '/login') {
                window.history.pushState({}, '', '/login');
              }
              setViewMode('login');
            }
          }}
          onLogout={handleLogout}
        />
      </Suspense>
    );
  }

  // 2A. HALAMAN KHUSUS LOGIN ADMIN (/admin) — TERPISAH DARI LOGIN MEMBER
  if (viewMode === 'admin_login') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#07080C]"><ViewLoadingFallback /></div>}>
        <AdminLoginView
          onLoginSuccess={handleLogin}
          onBackToLanding={() => {
            window.location.href = '/';
          }}
          onGoToMemberLogin={() => {
            window.location.href = '/login';
          }}
        />
      </Suspense>
    );
  }

  // 2B. HALAMAN LOGIN & DAFTAR MEMBER (/login — LOGIN KHUSUS AKUN TERDAFTAR & DAFTAR AKUN BARU)
  if (viewMode === 'login' || !auth.isAuthenticated) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#07080C]"><ViewLoadingFallback /></div>}>
        <LoginView
          key={loginInitialMode}
          initialMode={loginInitialMode}
          onLoginSuccess={handleLogin}
          onBackToLanding={() => {
            if (window.location.pathname !== '/') {
              window.history.pushState({}, '', '/');
            }
            setViewMode('landing');
          }}
        />
      </Suspense>
    );
  }

  // 3. TAMPILAN PORTAL MEMBER (DASHBOARD & FITUR PENDAMPING)
  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#0B0D14] text-slate-100 flex font-sans selection:bg-amber-400 selection:text-neutral-950 relative overflow-x-clip">
      {/* Subtle Classic Ambient Gold Lighting */}
      <div className="glow-ambient-gold w-[420px] h-[420px] -top-36 left-1/4 opacity-40 animate-pulse-glow fixed" />
      <div className="glow-ambient-gold w-[360px] h-[360px] bottom-10 right-10 opacity-25 animate-pulse-glow fixed" />

      {/* Toast Notification (Aman di layar HP sempit 320px tanpa keluar layar) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-18 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md z-50 px-4 py-2.5 bg-zinc-900/95 backdrop-blur-md text-amber-300 border border-amber-400/35 font-bold text-xs text-center rounded-2xl sm:rounded-full shadow-2xl shadow-black/75 animate-scale-in"
        >
          {toastMessage}
        </div>
      )}

      {/* Sidebar / Rail Navigation (>= 768 px, khusus Portal Member; Admin memakai Navigasi Footer Bawah) */}
      {currentRole === 'member' && (
        <SideNav 
          activeTab={activeTab === 'edit_profile' ? 'profile' : activeTab} 
          onSelectTab={handleSelectMemberTab} 
          currentRole={currentRole}
          userRole={auth.user?.role}
          onLogout={handleLogout}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <Header
          user={auth.user}
          currentRole={currentRole}
          onOpenCard={() => setIsCardModalOpen(true)}
          onLogout={handleLogout}
          onGoToLanding={() => {
            if (currentRole === 'admin') {
              window.open('/', '_blank', 'noopener,noreferrer');
              return;
            }
            if (window.location.pathname !== '/') {
              window.history.pushState({}, '', '/');
            }
            setViewMode('landing');
          }}
        />

        {/* Main Content Area: ruang bawah aman untuk BottomNav (Member mobile & Admin mobile+desktop) */}
        <main
          className={`flex-1 w-full max-w-md md:max-w-3xl lg:max-w-6xl mx-auto px-3.5 sm:px-4 md:px-8 pt-3.5 md:pt-6 ${
            currentRole === 'admin' ? 'pb-28 md:pb-28' : 'pb-28 md:pb-10'
          }`}
        >
          <Suspense fallback={<ViewLoadingFallback />}>
            {currentRole === 'admin' && auth.user?.role === 'admin' ? (
              <AdminDashboardView
                activeAdminTab={activeAdminTab}
                onSelectAdminTab={handleSelectAdminTab}
                onStatsChange={setAdminNavCounts}
                onSwitchToMemberView={handleOpenMemberSite}
                onSettingsUpdated={refreshState}
                showToast={showToast}
                onLogout={handleLogout}
              />
            ) : (
              <>
                {activeTab === 'dashboard' && (
                  <DashboardView
                    user={auth.user}
                    profile={profile}
                    stats={stats}
                    onOpenCheckIn={() => setIsCheckInModalOpen(true)}
                    onOpenCard={() => setIsCardModalOpen(true)}
                    onNavigateTab={handleSelectMemberTab}
                    onOpenEditProfile={handleOpenEditProfile}
                    onOpenPayment={handleOpenPayment}
                  />
                )}

                {activeTab === 'activity' && (
                  <ActivityView
                    activities={activities}
                    onOpenCheckIn={() => setIsCheckInModalOpen(true)}
                  />
                )}

                {activeTab === 'recommendations' && (
                  <RecommendationsView
                    profile={profile}
                    onNavigateTab={handleSelectMemberTab}
                  />
                )}

                {activeTab === 'profile' && (
                  <ProfileView
                    user={auth.user}
                    profile={profile}
                    gymSettings={stats?.gymSettings}
                    onOpenEditProfile={handleOpenEditProfile}
                    onOpenCard={() => setIsCardModalOpen(true)}
                    onOpenPayment={handleOpenPayment}
                    onLogout={handleLogout}
                  />
                )}

                {activeTab === 'edit_profile' && (
                  <EditProfileView
                    key={editProfileCategory}
                    user={auth.user}
                    profile={profile}
                    gymSettings={stats?.gymSettings}
                    initialCategory={editProfileCategory}
                    onUpdateProfile={handleUpdateProfile}
                    onBackToProfile={handleBackToProfile}
                  />
                )}
              </>
            )}
          </Suspense>

          {/* Architectural Portal Footer & Watermark */}
          <footer className="mt-10 pt-8 border-t border-white/[0.07] text-xs text-zinc-500 overflow-hidden">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <img src="/logo.png" alt="Trisis Gym" className="h-7 w-auto object-contain opacity-90" />
                <div>
                  <span className="font-bold text-zinc-300 block">TRISIS GYM CENTRE BOGOR</span>
                  <span className="text-[11px] text-zinc-500">
                    {currentRole === 'admin'
                      ? 'Panel Pengelola, Kasir QR & Sinkronisasi Database MySQL'
                      : 'Portal Member & Rekomendasi Latihan Terintegrasi'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px]">
                {currentRole === 'admin' ? (
                  <>
                    <button onClick={handleOpenMemberSite} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Beranda Publik
                    </button>
                    <button onClick={() => handleSelectAdminTab('settings')} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Operasional
                    </button>
                    <button onClick={() => handleSelectAdminTab('landing_cms')} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Konten &amp; Harga
                    </button>
                    <button onClick={() => handleSelectAdminTab('members')} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Data Member
                    </button>
                    <button onClick={() => handleSelectAdminTab('attendance')} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Kasir &amp; Presensi
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setViewMode('landing')} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Beranda Gym
                    </button>
                    <button onClick={() => setIsCardModalOpen(true)} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Kartu Digital 3D
                    </button>
                    <button onClick={() => setIsCheckInModalOpen(true)} className="hover:text-amber-400 transition-colors cursor-pointer">
                      Presensi QR
                    </button>
                  </>
                )}
                <span>© 2026 Trisis Gym</span>
              </div>
            </div>
            <div
              aria-hidden="true"
              className="mt-4 text-center font-black tracking-tighter leading-none text-[10vw] text-white/[0.02] select-none pointer-events-none"
            >
              TRISIS GYM
            </div>
          </footer>
        </main>
      </div>

      {/* Fixed Bottom Navigation: Member (<768px) & Admin Footer (Mobile + Normal Website Desktop) */}
      {currentRole === 'member' ? (
        <BottomNav
          activeTab={activeTab === 'edit_profile' ? 'profile' : activeTab}
          onSelectTab={handleSelectMemberTab}
        />
      ) : (
        auth.user?.role === 'admin' && (
          <AdminBottomNav
            activeTab={activeAdminTab}
            onSelectTab={handleSelectAdminTab}
            counts={adminNavCounts}
          />
        )
      )}

      {/* Digital Member Card Modal */}
      <MemberCardModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        user={auth.user}
        onOpenPayment={handleOpenPayment}
      />

      {/* Modal Tampilan QR Masuk Gym (Dipindai oleh Kamera Komputer Kasir Admin) */}
      <CheckInModal
        isOpen={isCheckInModalOpen}
        onClose={() => setIsCheckInModalOpen(false)}
        onRefreshState={refreshState}
        user={auth.user}
        onOpenPayment={handleOpenPayment}
      />

      {/* Modal Pembayaran Resmi Midtrans Snap (Sandbox / Production) */}
      {isPaymentModalOpen && (
        <MidtransPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          selectedPlan={paymentPlan}
          gymSettings={stats?.gymSettings}
          onPaymentSuccess={handleMidtransPaymentVerified}
        />
      )}
    </div>
  );
}
