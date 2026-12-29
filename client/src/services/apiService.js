/**
 * API Service — Trisis Gym
 * Berkomunikasi dengan Backend Node.js Express + MySQL di http://localhost:5000/api
 * Memiliki fallback otomatis ke local storage (mockDataService) jika backend belum dinyalakan.
 */

import { mockDataService } from './mockData.js';
import { disableGoogleAutoSelect } from '../utils/googleAuth.js';
import { summarizeWeek } from '../utils/weeklyProgress.js';

async function loadClientRandomForest() {
  const mod = await import('./randomForestClient.js');
  return mod.clientRandomForest;
}

function resolveApiBaseUrl() {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalBrowser = host === 'localhost' || host === '127.0.0.1';
    if (!isLocalBrowser) {
      if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
        return '/api';
      }
    }
  }
  return envUrl || '/api';
}

const API_BASE_URL = resolveApiBaseUrl();
const LEGACY_TOKEN_KEY = 'trisis_auth_token';
const LEGACY_AUTH_STORAGE_KEY = 'trisis_app_auth';
const MEMBER_AUTH_STORAGE_KEY = 'trisis_member_auth';
const ADMIN_AUTH_STORAGE_KEY = 'trisis_admin_auth';
const ROLE_STORAGE_KEY = 'trisis_app_active_role';

export function getPortalContext() {
  if (typeof window === 'undefined') return 'member';
  const pathname = window.location.pathname.toLowerCase();
  const search = window.location.search.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (
    pathname === '/admin' ||
    pathname === '/login-admin' ||
    search.includes('portal=admin') ||
    search.includes('role=admin') ||
    hash === '#admin'
  ) {
    return 'admin';
  }
  return 'member';
}

function getAuthStorageKey(portalOverride) {
  const portal = portalOverride || getPortalContext();
  return portal === 'admin' ? ADMIN_AUTH_STORAGE_KEY : MEMBER_AUTH_STORAGE_KEY;
}

// Hapus sisa token lama di localStorage (migrasi ke HttpOnly cookie sesuai IMPLEMENTATION_PLAN §4.3)
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
  }
} catch {
  // ignore
}

function saveSessionUser(user) {
  const cleanUser = user?.user && user?.user?.id ? user.user : user;
  if (cleanUser) {
    const role = cleanUser.role === 'admin' ? 'admin' : 'member';
    const key = getAuthStorageKey(role);
    localStorage.setItem(key, JSON.stringify({ isAuthenticated: true, user: cleanUser }));
    localStorage.setItem(ROLE_STORAGE_KEY, JSON.stringify(role));
  }
}

function clearSessionStorage(portalOverride) {
  const portal = portalOverride || getPortalContext();
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    localStorage.removeItem(getAuthStorageKey(portal));
    if (portal === 'member') {
      localStorage.removeItem('trisis_gym_profile');
      disableGoogleAutoSelect();
      mockDataService.logout();
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(getAuthStorageKey(portal));
      sessionStorage.removeItem(LEGACY_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function isNetworkFailure(err) {
  const msg = String(err?.message || '');
  return msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('Load failed');
}

async function request(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-Portal-Context': getPortalContext(),
    ...options.headers
  };

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed with status ${res.status}`);
    error.status = res.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

export const apiService = {
  // 1. Autentikasi & Keamanan Sesi Server (HttpOnly Cookie)
  async login(email, password) {
    try {
      const data = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      saveSessionUser(data.user);
      return { success: true, user: data.user };
    } catch (err) {
      if (!isNetworkFailure(err)) {
        throw err;
      }
      console.warn('[API Fallback] Backend offline saat login:', err.message);
      return mockDataService.login(email, password);
    }
  },

  async googleLogin(googleData) {
    const payload = {
      credential: googleData?.credential,
      intent: googleData?.intent === 'register' ? 'register' : 'login'
    };
    const data = await request('/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    saveSessionUser(data.user);
    return {
      success: true,
      user: data.user,
      authMethod: data.authMethod,
      isNewUser: Boolean(data.isNewUser)
    };
  },

  async register(registerData) {
    try {
      const data = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(registerData)
      });
      saveSessionUser(data.user);
      return { success: true, user: data.user, data: data.user };
    } catch (err) {
      if (!isNetworkFailure(err)) {
        throw err;
      }
      console.warn('[API Fallback] Register via local service:', err.message);
      const created = await mockDataService.addMember({
        ...registerData,
        planId: null,
        planName: 'Belum Memiliki Paket',
        status: 'Belum Aktif',
        hasPaid: false
      });
      const pendingUser = {
        ...created,
        planId: null,
        planName: 'Belum Memiliki Paket',
        status: 'Belum Aktif',
        hasPaid: false,
        validUntil: '-'
      };
      saveSessionUser(pendingUser);
      return { success: true, user: pendingUser, data: pendingUser };
    }
  },

  async verifySession() {
    try {
      const data = await request('/auth/me');
      if (data.success && data.user) {
        saveSessionUser(data.user);
        return { isAuthenticated: true, user: data.user };
      }
      clearSessionStorage();
      return { isAuthenticated: false, user: null };
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearSessionStorage();
        return { isAuthenticated: false, user: null };
      }
      return this.getAuthStatus();
    }
  },

  // Payment Gateway Resmi — Midtrans Snap Sandbox / Production
  async getMidtransConfig() {
    const res = await request('/payments/midtrans/config');
    return res.data;
  },

  async createMidtransTransaction(planId) {
    const res = await request('/payments/midtrans/create-transaction', {
      method: 'POST',
      body: JSON.stringify({ planId })
    });
    return res.data;
  },

  async verifyMidtransTransaction(orderId) {
    const res = await request('/payments/midtrans/verify', {
      method: 'POST',
      body: JSON.stringify({ orderId })
    });
    let updatedUser = null;
    if (res.paid) {
      const me = await request('/auth/me').catch(() => null);
      if (me?.user) {
        saveSessionUser(me.user);
        updatedUser = me.user;
      }
    }
    return {
      ...res,
      user: updatedUser
    };
  },

  async getMyPaymentTransactions() {
    const res = await request('/payments/my-transactions');
    return res.data || [];
  },

  async logout() {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      // Tetap bersihkan sesi client meskipun server sedang tidak terjangkau
    }
    clearSessionStorage();
    return { success: true };
  },

  getAuthStatus(portalOverride) {
    const portal = portalOverride || getPortalContext();
    try {
      const raw = localStorage.getItem(getAuthStorageKey(portal));
      if (!raw) return { isAuthenticated: false, user: null };
      const parsed = JSON.parse(raw);
      const user = parsed?.user?.user?.id ? parsed.user.user : parsed?.user;
      if (!user) return { isAuthenticated: false, user: null };
      // Pastikan portal admin hanya memuat akun admin, dan portal member hanya memuat akun member
      if (portal === 'admin' && user.role !== 'admin') {
        return { isAuthenticated: false, user: null };
      }
      if (portal === 'member' && user.role === 'admin') {
        return { isAuthenticated: false, user: null };
      }
      return { isAuthenticated: true, user };
    } catch {
      return { isAuthenticated: false, user: null };
    }
  },

  async getCoachStatus() {
    return request('/coach/status');
  },

  async callCoach(payload) {
    return request('/coach', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  getActiveRole() {
    const auth = this.getAuthStatus();
    if (auth?.user?.role !== 'admin') {
      return 'member';
    }
    return mockDataService.getActiveRole();
  },

  setActiveRole(role) {
    const auth = this.getAuthStatus();
    // Keamanan: Hanya akun dengan role 'admin' yang boleh beralih ke mode 'admin'
    const safeRole = auth?.user?.role === 'admin' ? role : 'member';
    return mockDataService.setActiveRole(safeRole);
  },

  // 2. Profil Kebugaran
  async getProfile() {
    try {
      const res = await request('/profile');
      if (res?.data) {
        localStorage.setItem('trisis_gym_profile', JSON.stringify(res.data));
      }
      return res.data;
    } catch {
      return mockDataService.getProfile();
    }
  },

  async updateProfile(profileData) {
    try {
      const res = await request('/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData)
      });
      if (res?.data) {
        localStorage.setItem('trisis_gym_profile', JSON.stringify(res.data));
      }
      mockDataService.updateProfile(profileData);
      return res;
    } catch (err) {
      if (!isNetworkFailure(err)) throw err;
      return mockDataService.updateProfile(profileData);
    }
  },

  // Rekomendasi Machine Learning (Random Forest)
  async getRecommendations(profile) {
    try {
      const res = await request('/recommendations');
      if (res && res.data) {
        return res.data;
      }
      const rf = await loadClientRandomForest();
      return rf.predict(profile);
    } catch {
      const rf = await loadClientRandomForest();
      return rf.predict(profile);
    }
  },

  async getModelMetrics() {
    try {
      const res = await request('/recommendations/metrics');
      if (res && res.data) {
        return res.data;
      }
      const rf = await loadClientRandomForest();
      return rf.evaluationMetrics;
    } catch {
      const rf = await loadClientRandomForest();
      return rf.evaluationMetrics;
    }
  },

  // 3. Presensi & Check-in (Token Dinamis HMAC 60 Detik + Sinkron Backend & Database)
  async fetchCheckInToken() {
    return request('/checkins/token');
  },

  async fetchCheckInToday() {
    const res = await request('/checkins/today');
    return res.data;
  },

  // Notifikasi HP (Firebase Cloud Messaging)
  async registerPushDevice(token) {
    return request('/notifications/device', { method: 'POST', body: JSON.stringify({ token }) });
  },

  async removePushDevice(token) {
    return request('/notifications/device/remove', { method: 'POST', body: JSON.stringify({ token }) });
  },

  async getNotificationPreferences() {
    const res = await request('/notifications/preferences');
    return res.data;
  },

  async updateNotificationPreferences(changes) {
    const res = await request('/notifications/preferences', { method: 'PUT', body: JSON.stringify(changes) });
    return res.data;
  },

  async getPromoAudience() {
    const res = await request('/notifications/promo/audience');
    return res.data;
  },

  async sendPromo(promo) {
    const res = await request('/notifications/promo', { method: 'POST', body: JSON.stringify(promo) });
    return res.data;
  },

  async fetchBoothToken() {
    return request('/checkins/booth-token');
  },

  async performCheckIn(notes, location, checkInToken) {
    try {
      const res = await request('/checkins', {
        method: 'POST',
        body: JSON.stringify({ notes, location, checkInToken })
      });
      return res;
    } catch (err) {
      if (!isNetworkFailure(err)) {
        throw err;
      }
      return mockDataService.performCheckIn(notes);
    }
  },

  async adminCheckInMember(userId, notes) {
    try {
      const res = await request('/checkins/admin', {
        method: 'POST',
        body: JSON.stringify({ userId, notes, method: 'QR_SCAN_KASIR' })
      });
      return res;
    } catch (err) {
      if (!isNetworkFailure(err)) {
        throw err;
      }
      return mockDataService.adminCheckInMember(userId, notes);
    }
  },

  /**
   * Verifikasi QR Code member langsung ke database server (MySQL).
   * Mengembalikan payload penuh profil member + status aktif/kadaluarsa + sisa hari
   * untuk status 201 (ACTIVE), 409 (DUPLICATE), 403 (EXPIRED/UNPAID), dan 404 (NOT_FOUND).
   */
  async adminScanQrCheckIn(qrCode, notes = '', { manual = false } = {}) {
    const res = await fetch(`${API_BASE_URL}/checkins/admin-scan`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Portal-Context': 'admin'
      },
      body: JSON.stringify({ qrCode, notes, manual })
    });
    const data = await res.json().catch(() => ({}));
    return {
      httpStatus: res.status,
      ok: res.ok,
      ...data
    };
  },

  async adminDeleteCheckIn(checkInId) {
    return request(`/checkins/admin/${encodeURIComponent(checkInId)}`, {
      method: 'DELETE'
    });
  },

  async fetchMyCheckIns() {
    try {
      const res = await request('/checkins/my');
      return res.data || [];
    } catch {
      return mockDataService.getCheckIns();
    }
  },

  async fetchAllCheckIns() {
    try {
      const res = await request('/checkins/all');
      return res.data || [];
    } catch {
      return mockDataService.getCheckIns();
    }
  },

  async fetchWorkouts() {
    const res = await request('/workouts');
    return res.data || [];
  },

  async saveWorkout({ date, sessionName, exercises }) {
    const res = await request('/workouts', { method: 'PUT', body: JSON.stringify({ date, sessionName, exercises }) });
    return res.data;
  },

  async deleteWorkout(id) {
    return request(`/workouts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async fetchDashboardState() {
    try {
      const [settingsRes, checkInsRes, meRes] = await Promise.all([
        request('/gym-settings').catch(() => ({ data: mockDataService.getGymSettings() })),
        request('/checkins/my').catch(() => ({ data: [] })),
        request('/auth/me').catch(() => null)
      ]);

      const gymSettings = settingsRes?.data || mockDataService.getGymSettings();
      const myCheckIns = checkInsRes?.data || [];
      const freshUser = meRes?.user || null;
      if (freshUser) {
        saveSessionUser(freshUser);
      }

      const activities = myCheckIns.map((chk) => ({
        id: `act_${chk.id}`,
        type: 'CHECK_IN',
        dateKey: chk.dateKey,
        title: 'Presensi Scan QR Kasir Berhasil',
        description: `${chk.notes || 'Sesi latihan beban'} di ${chk.location || 'Trisis Gym Bogor'}`,
        timestamp: `${chk.date}, ${chk.time}`,
        methodBadge: 'AKTIF'
      }));

      const stats = {
        totalCheckIns: myCheckIns.length,
        totalVisits: myCheckIns.length,
        week: summarizeWeek(myCheckIns),
        lastCheckIn: myCheckIns.length > 0 ? `${myCheckIns[0].date}, ${myCheckIns[0].time}` : 'Belum ada presensi',
        gymSettings
      };

      mockDataService.updateGymSettings(gymSettings);
      return { activities, stats, gymSettings, user: freshUser };
    } catch {
      return {
        activities: mockDataService.getActivities(),
        stats: mockDataService.getStats(),
        gymSettings: mockDataService.getGymSettings(),
        user: null
      };
    }
  },

  getActivities() {
    return mockDataService.getActivities();
  },

  getCheckIns() {
    return mockDataService.getCheckIns();
  },

  getStats() {
    return mockDataService.getStats();
  },

  // 4. Operasional Gym & Dashboard
  async getGymSettings() {
    try {
      const res = await request('/gym-settings');
      const merged = { ...mockDataService.getGymSettings(), ...(res.data || {}) };
      mockDataService.updateGymSettings(merged);
      return merged;
    } catch {
      return mockDataService.getGymSettings();
    }
  },

  async updateGymSettings(newSettings) {
    try {
      const res = await request('/gym-settings', {
        method: 'PUT',
        body: JSON.stringify(newSettings)
      });
      const updated = res?.data || newSettings;
      mockDataService.updateGymSettings(updated);
      return res;
    } catch (err) {
      if (!isNetworkFailure(err)) throw err;
      return mockDataService.updateGymSettings(newSettings);
    }
  },

  // 5. Manajemen Member Admin
  async getMembers() {
    try {
      const res = await request('/memberships/all');
      return res.data || [];
    } catch {
      return mockDataService.getMembers();
    }
  },

  async addMember(memberData) {
    try {
      const res = await request('/memberships', {
        method: 'POST',
        body: JSON.stringify(memberData)
      });
      return res.data;
    } catch (err) {
      if (!isNetworkFailure(err)) throw err;
      return mockDataService.addMember(memberData);
    }
  },

  async updateMember(id, memberData) {
    try {
      const res = await request(`/memberships/${id}`, {
        method: 'PUT',
        body: JSON.stringify(memberData)
      });
      return res;
    } catch (err) {
      if (!isNetworkFailure(err)) throw err;
      return mockDataService.updateMember(id, memberData);
    }
  },

  async deleteMember(id) {
    try {
      const res = await request(`/memberships/${id}`, { method: 'DELETE' });
      return res;
    } catch (err) {
      if (!isNetworkFailure(err)) throw err;
      return mockDataService.deleteMember(id);
    }
  },

  getAdminStats() {
    return mockDataService.getAdminStats();
  },

  resetToDefaults() {
    return mockDataService.resetToDefaults();
  }
};

export default apiService;
