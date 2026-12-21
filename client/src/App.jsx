import React, { useState, useEffect, Suspense, lazy } from 'react';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import SideNav from './components/SideNav';
import MemberCardModal from './components/MemberCardModal';
import CheckInModal from './components/CheckInModal';
import RegisterMemberModal from './components/RegisterMemberModal';
import MidtransPaymentModal from './components/MidtransPaymentModal';
import { apiService } from './services/apiService';

const LoginView = lazy(() => import('./features/auth/LoginView'));
const AdminLoginView = lazy(() => import('./features/auth/AdminLoginView'));
const DashboardView = lazy(() => import('./features/dashboard/DashboardView'));
const ProfileView = lazy(() => import('./features/profile/ProfileView'));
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
  if (
    path === '/login' ||
    path === '/portal' ||
    search.includes('portal=login') ||
    search.includes('portal=member') ||
    hash === '#login'
  ) {
    return { mode: 'login', role: 'member' };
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

  // 'landing' (Profil & Tawaran Gym) | 'login' (Login Member) | 'admin_login' (Login Admin) | 'member' (Portal Member / Admin)
  const [viewMode, setViewMode] = useState(() => {
    if (initialUrlTarget.mode === 'admin_portal') {
      return auth.isAuthenticated && auth.user?.role === 'admin' ? 'member' : 'admin_login';
    }
    if (initialUrlTarget.mode === 'login') {
      return auth.isAuthenticated ? 'member' : 'login';
    }
    return 'landing';
  });
  // 'member' | 'admin'
  const [currentRole, setCurrentRole] = useState(() => {
    if (initialUrlTarget.role === 'admin') return 'admin';
    return apiService.getActiveRole() || 'member';
  });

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
          setCurrentRole('member');
          return;
        }
        setAuth({ isAuthenticated: true, user: verifiedUser });
        if (verifiedUser.role === 'admin') {
          setCurrentRole('admin');
        } else {
          setCurrentRole('member');
          if (initialUrlTarget.mode === 'admin_portal') {
            setViewMode('admin_login');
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
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [isCheckInModalOpen, setIsCheckInModalOpen] = useState(false);
  const [isGlobalRegisterOpen, setIsGlobalRegisterOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState({ id: 'bulanan', name: 'Paket Bulanan (Monthly Pass)', numericPrice: 100000 });
  const [toastMessage, setToastMessage] = useState(null);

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

  // Handler Pendaftaran Akun Member Baru (Buat akun dulu -> masuk Dashboard untuk pilih paket & bayar)
  const handleRegisterComplete = async (newMember) => {
    const res = await apiService.register(newMember);
    const createdUser = res?.user || newMember;
    apiService.setActiveRole('member');
    setAuth({ isAuthenticated: true, user: createdUser });
    setCurrentRole('member');
    setActiveTab('dashboard');
    setViewMode('member');
    await refreshState();
    showToast(`Akun ${createdUser.name} berhasil dibuat! Silakan pilih paket keanggotaan di Dashboard.`);
    return createdUser;
  };

  const handleToggleRole = () => {
    if (auth.user?.role !== 'admin') {
      showToast('Akses ditolak: Hanya akun berotorisasi Admin yang dapat membuka Panel Admin.');
      return;
    }
    const nextRole = currentRole === 'admin' ? 'member' : 'admin';
    apiService.setActiveRole(nextRole);
    setCurrentRole(nextRole);
    refreshState();
    showToast(nextRole === 'admin' ? 'Beralih ke Panel Kontrol Admin Gym.' : 'Beralih ke Dashboard Member.');
  };

  const handleLogin = async (user) => {
    const role = user.role === 'admin' ? 'admin' : 'member';
    apiService.setActiveRole(role);
    setCurrentRole(role);
    setAuth({ isAuthenticated: true, user });
    await refreshState();
    const needsProfileSetup = role === 'member' && user?.profileCompleted === false;
    setActiveTab(needsProfileSetup ? 'profile' : 'dashboard');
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
    await apiService.logout();
    setAuth({ isAuthenticated: false, user: null });
    setCurrentRole('member');
    setViewMode('landing');
    showToast('Sesi diakhiri dengan aman. Anda telah keluar dari akun.');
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
        localStorage.setItem('trisis_app_auth', JSON.stringify({ isAuthenticated: true, user: mergedUser }));
      } catch {
        // ignore storage quota errors
      }
      return { ...prev, user: mergedUser };
    });
    refreshState();
    showToast(res?.message || 'Profil berhasil diperbarui!');
    return res;
  };

  const handleCheckInSuccess = async (notes, checkInToken) => {
    const res = await apiService.performCheckIn(notes, undefined, checkInToken);
    refreshState();
    showToast('Presensi check-in gym berhasil dicatat!');
    return res;
  };

  const handleResetTodayCheckIn = async () => {
    await apiService.resetTodayCheckIn();
    refreshState();
    showToast('Presensi hari ini telah direset.');
  };

  const handleOpenPayment = (plan) => {
    if (plan) setPaymentPlan(plan);
    setIsPaymentModalOpen(true);
  };

  const handleActivateMembership = async (planId) => {
    const res = await apiService.activateMembership(planId);
    if (res.user) {
      setAuth(prev => ({ ...prev, user: res.user }));
    }
    refreshState();
    showToast('Pembayaran Midtrans berhasil! Paket membership Anda telah aktif.');
    return res;
  };

  // 1. TAMPILAN HALAMAN DEPAN: PROFIL & PENAWARAN GYM (PUBLIK)
  if (viewMode === 'landing') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#090A0E]"><ViewLoadingFallback /></div>}>
        <GymLandingView
          auth={auth}
          gymSettings={stats?.gymSettings}
          onOpenLogin={() => {
            if (window.location.pathname !== '/login') {
              window.history.pushState({}, '', '/login');
            }
            setViewMode('login');
          }}
          onRegisterComplete={handleRegisterComplete}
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
            if (window.location.pathname !== '/') {
              window.history.pushState({}, '', '/');
            }
            setViewMode('landing');
          }}
          onGoToMemberLogin={() => {
            if (window.location.pathname !== '/login') {
              window.history.pushState({}, '', '/login');
            }
            setViewMode('login');
          }}
        />
      </Suspense>
    );
  }

  // 2B. HALAMAN LOGIN MEMBER (/login)
  if (viewMode === 'login' || !auth.isAuthenticated) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#07080C]"><ViewLoadingFallback /></div>}>
        <LoginView
          onLoginSuccess={handleLogin}
          onBackToLanding={() => {
            if (window.location.pathname !== '/') {
              window.history.pushState({}, '', '/');
            }
            setViewMode('landing');
          }}
          onOpenRegister={() => setIsGlobalRegisterOpen(true)}
        />
        <RegisterMemberModal
          isOpen={isGlobalRegisterOpen}
          onClose={() => setIsGlobalRegisterOpen(false)}
          onRegisterComplete={handleRegisterComplete}
          onGoogleSuccess={handleLogin}
          onOpenLogin={() => {
            setIsGlobalRegisterOpen(false);
            setViewMode('login');
          }}
        />
      </Suspense>
    );
  }

  // 3. TAMPILAN PORTAL MEMBER (DASHBOARD & FITUR PENDAMPING)
  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100 flex font-sans selection:bg-amber-400 selection:text-neutral-950 relative overflow-x-hidden">
      {/* Subtle Classic Ambient Gold Lighting */}
      <div className="glow-ambient-gold w-[420px] h-[420px] -top-36 left-1/4 opacity-40 animate-pulse-glow fixed" />
      <div className="glow-ambient-gold w-[360px] h-[360px] bottom-10 right-10 opacity-25 animate-pulse-glow fixed" />

      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-zinc-900/95 backdrop-blur-md text-amber-300 border border-amber-400/35 font-bold text-xs rounded-full shadow-2xl shadow-black/70 animate-scale-in">
          {toastMessage}
        </div>
      )}

      {/* Sidebar / Rail Navigation (>= 768 px) */}
      <SideNav 
        activeTab={activeTab} 
        onSelectTab={setActiveTab} 
        currentRole={currentRole}
        userRole={auth.user?.role}
        onToggleRole={handleToggleRole}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <Header
          user={auth.user}
          currentRole={currentRole}
          onToggleRole={handleToggleRole}
          onOpenCard={() => setIsCardModalOpen(true)}
          onLogout={handleLogout}
          onGoToLanding={() => setViewMode('landing')}
        />

        {/* Main Content Area: mobile 1 kolom, melebar di tablet/desktop */}
        <main className="flex-1 w-full max-w-md md:max-w-3xl lg:max-w-6xl mx-auto px-4 md:px-8 pt-4 md:pt-6 pb-24 md:pb-10">
          <Suspense fallback={<ViewLoadingFallback />}>
            {currentRole === 'admin' && auth.user?.role === 'admin' ? (
              <AdminDashboardView
                onSwitchToMemberView={handleToggleRole}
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
                    onNavigateTab={setActiveTab}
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
                    onNavigateTab={setActiveTab}
                  />
                )}

                {activeTab === 'profile' && (
                  <ProfileView
                    user={auth.user}
                    profile={profile}
                    gymSettings={stats?.gymSettings}
                    onUpdateProfile={handleUpdateProfile}
                    onNavigateTab={setActiveTab}
                    onOpenCard={() => setIsCardModalOpen(true)}
                    onOpenPayment={handleOpenPayment}
                    onLogout={handleLogout}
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
                  <span className="text-[11px] text-zinc-500">Portal Member & Rekomendasi Latihan Terintegrasi</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px]">
                <button onClick={() => setViewMode('landing')} className="hover:text-amber-400 transition-colors cursor-pointer">
                  Beranda Gym
                </button>
                <button onClick={() => setIsCardModalOpen(true)} className="hover:text-amber-400 transition-colors cursor-pointer">
                  Kartu Digital 3D
                </button>
                <button onClick={() => setIsCheckInModalOpen(true)} className="hover:text-amber-400 transition-colors cursor-pointer">
                  Presensi QR
                </button>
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

      {/* Fixed Bottom Navigation (4 Destinations, < 768 px, khusus member) */}
      {currentRole === 'member' && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
        />
      )}

      {/* Digital Member Card Modal */}
      <MemberCardModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        user={auth.user}
        onOpenPayment={handleOpenPayment}
      />

      {/* Gym Presensi Check-In Modal */}
      <CheckInModal
        isOpen={isCheckInModalOpen}
        onClose={() => setIsCheckInModalOpen(false)}
        onCheckInSuccess={handleCheckInSuccess}
        onResetTodayCheckIn={handleResetTodayCheckIn}
        user={auth.user}
        onOpenPayment={handleOpenPayment}
        onViewActivity={() => {
          setIsCheckInModalOpen(false);
          setActiveTab('activity');
        }}
      />

      {/* Simulasi Pembayaran Demo Modal (mount ulang saat dibuka agar state & order ID bersih) */}
      {isPaymentModalOpen && (
        <MidtransPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          selectedPlan={paymentPlan}
          gymSettings={stats?.gymSettings}
          onPaymentSuccess={handleActivateMembership}
        />
      )}
    </div>
  );
}
