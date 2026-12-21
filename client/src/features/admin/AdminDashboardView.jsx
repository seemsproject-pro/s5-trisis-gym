import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Settings,
  Users,
  CalendarCheck,
  Megaphone,
  Clock,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  Edit3,
  UserCheck,
  AlertTriangle,
  Save,
  Sparkles,
  ChevronRight,
  X,
  LogOut,
  QrCode,
  Scan,
  Lock,
  Unlock,
  Zap
} from 'lucide-react';
import { mockDataService } from '../../services/mockData';
import { apiService } from '../../services/apiService';

function playTerminalBeep(type = 'success') {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch {
    // Ignore audio autoplay restrictions
  }
}

export default function AdminDashboardView({ onSwitchToMemberView, onSettingsUpdated, showToast, onLogout }) {
  const [activeAdminTab, setActiveAdminTab] = useState('settings'); // 'settings' | 'landing_cms' | 'members' | 'attendance'
  
  // Data State dari MockService
  const [gymSettings, setGymSettings] = useState(() => mockDataService.getGymSettings());
  const [members, setMembers] = useState(() => mockDataService.getMembers());
  const [checkIns, setCheckIns] = useState(() => mockDataService.getCheckIns());
  const [adminStats, setAdminStats] = useState(() => mockDataService.getAdminStats());

  // Form State Pengaturan Gym
  const [formData, setFormData] = useState({ ...gymSettings });
  const [isSavedSettings, setIsSavedSettings] = useState(false);

  // State Manajemen Member
  const [memberSearch, setMemberSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'Aktif' | 'Kadaluarsa'
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);

  // Form Tambah Member Baru
  const [newMemberForm, setNewMemberForm] = useState({
    name: '',
    email: '',
    phone: '',
    planId: 'reguler',
    planName: 'Paket Bulanan Reguler',
    validUntil: '1 Bulan Mendatang',
    goal: 'general_fitness'
  });

  // State Meja Kasir Presensi
  const [selectedMemberForCheckIn, setSelectedMemberForCheckIn] = useState('');
  const [cashierNotes, setCashierNotes] = useState('Presensi Kasir Pintu Masuk');
  const [checkInFilterDate, setCheckInFilterDate] = useState('ALL'); // 'ALL' | 'TODAY'

  // State Terminal Scanner QR Kasir (Komputer Admin)
  const [scannerQuery, setScannerQuery] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  // State Token Booth Kasir Dinamis HMAC 60 Detik (T3)
  const [boothToken, setBoothToken] = useState('');
  const [boothCountdown, setBoothCountdown] = useState(60);
  const [todayStr] = useState(() => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }));

  useEffect(() => {
    if (activeAdminTab !== 'attendance') return;
    let active = true;

    const fetchBooth = async () => {
      try {
        const res = await apiService.fetchBoothToken();
        if (!active) return;
        if (res?.token) {
          setBoothToken(res.token);
          setBoothCountdown(Number(res.expiresInSeconds) || 60);
        }
      } catch {
        // ignore if offline
      }
    };

    fetchBooth();
    const timer = setInterval(() => {
      setBoothCountdown((prev) => {
        if (prev <= 1) {
          fetchBooth();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeAdminTab]);

  // Sinkronisasi data dari Backend Database & Local Store
  const refreshAll = useCallback(async () => {
    try {
      const [settingsRes, membersRes, checkInsRes] = await Promise.all([
        apiService.getGymSettings(),
        apiService.getMembers(),
        apiService.fetchAllCheckIns()
      ]);
      if (settingsRes && typeof settingsRes === 'object') {
        setGymSettings(settingsRes);
        setFormData({ ...settingsRes });
      }
      const memberList = Array.isArray(membersRes) ? membersRes : mockDataService.getMembers();
      const checkInList = Array.isArray(checkInsRes) ? checkInsRes : mockDataService.getCheckIns();
      setMembers(memberList);
      setCheckIns(checkInList);

      const todayLabel = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      const activeCount = memberList.filter(m => m.status === 'Aktif').length;
      const todayCheckInCount = checkInList.filter(c => c.date === todayLabel).length;
      setAdminStats({
        totalMembers: memberList.length,
        activeMembers: activeCount,
        expiredMembers: Math.max(0, memberList.length - activeCount),
        todayCheckInsCount: todayCheckInCount,
        totalCheckInsCount: checkInList.length
      });
    } catch {
      const s = mockDataService.getGymSettings();
      setGymSettings(s);
      setFormData({ ...s });
      setMembers(mockDataService.getMembers());
      setCheckIns(mockDataService.getCheckIns());
      setAdminStats(mockDataService.getAdminStats());
    }
  }, []);

  useEffect(() => {
    let active = true;
    const initAdminData = async () => {
      try {
        const [settingsRes, membersRes, checkInsRes] = await Promise.all([
          apiService.getGymSettings(),
          apiService.getMembers(),
          apiService.fetchAllCheckIns()
        ]);
        if (!active) return;
        if (settingsRes && typeof settingsRes === 'object') {
          setGymSettings(settingsRes);
          setFormData({ ...settingsRes });
        }
        const memberList = Array.isArray(membersRes) ? membersRes : mockDataService.getMembers();
        const checkInList = Array.isArray(checkInsRes) ? checkInsRes : mockDataService.getCheckIns();
        setMembers(memberList);
        setCheckIns(checkInList);

        const todayLabel = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        const activeCount = memberList.filter(m => m.status === 'Aktif').length;
        const todayCheckInCount = checkInList.filter(c => c.date === todayLabel).length;
        setAdminStats({
          totalMembers: memberList.length,
          activeMembers: activeCount,
          expiredMembers: Math.max(0, memberList.length - activeCount),
          todayCheckInsCount: todayCheckInCount,
          totalCheckInsCount: checkInList.length
        });
      } catch {
        if (!active) return;
        const s = mockDataService.getGymSettings();
        setGymSettings(s);
        setFormData({ ...s });
        setMembers(mockDataService.getMembers());
        setCheckIns(mockDataService.getCheckIns());
        setAdminStats(mockDataService.getAdminStats());
      }
    };
    initAdminData();
    return () => { active = false; };
  }, []);

  // Handler Simpan Pengaturan Operasional Gym, Beranda Utama, & Dashboard Member
  const handleSaveGymSettings = async (e) => {
    e?.preventDefault();
    await apiService.updateGymSettings(formData);
    await refreshAll();
    await onSettingsUpdated?.();
    setIsSavedSettings(true);
    showToast?.('Seluruh variabel Beranda Utama & Dashboard Member berhasil diperbarui!');
    setTimeout(() => setIsSavedSettings(false), 2500);
  };

  // Handler Tambah Member Baru
  const handleCreateMember = async (e) => {
    e.preventDefault();
    if (!newMemberForm.name.trim()) {
      alert('Nama member wajib diisi.');
      return;
    }

    let planName = 'Paket Bulanan (Monthly Pass)';
    if (newMemberForm.planId === 'tahunan') planName = 'Paket Tahunan (Annual Pass)';
    if (newMemberForm.planId === 'per_visit') planName = 'Per-Visit (Harian Flex)';

    await apiService.addMember({
      ...newMemberForm,
      planName
    });

    setIsAddModalOpen(false);
    setNewMemberForm({
      name: '',
      email: '',
      phone: '',
      planId: 'bulanan',
      planName: 'Paket Bulanan (Monthly Pass)',
      validUntil: '1 Bulan Mendatang',
      goal: 'general_fitness'
    });
    await refreshAll();
    showToast?.('Member baru berhasil didaftarkan ke database sistem!');
  };

  // Handler Update Member (Edit status / masa berlaku)
  const handleUpdateMemberSubmit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;

    await apiService.updateMember(editingMember.id, {
      name: editingMember.name,
      status: editingMember.status,
      planName: editingMember.planName,
      validUntil: editingMember.validUntil
    });

    setIsEditModalOpen(false);
    setEditingMember(null);
    await refreshAll();
    showToast?.('Data member berhasil diperbarui di database!');
  };

  // Handler Hapus Member
  const handleDeleteMember = async (id, name) => {
    if (window.confirm(`Hapus member "${name}" dari data gym?`)) {
      await apiService.deleteMember(id);
      await refreshAll();
      showToast?.(`Member "${name}" telah dihapus.`);
    }
  };

  // Handler Terminal Scanner QR Kasir (Komputer Resepsionis / Turnstile)
  const handleTerminalScan = async (queryInput) => {
    const q = (queryInput || scannerQuery || '').trim();
    if (!q) {
      alert('Masukkan atau scan ID Member / QR Code terlebih dahulu.');
      return;
    }

    setIsScanning(true);
    // Micro delay pembacaan laser scanner optik kasir
    await new Promise(r => setTimeout(r, 350));

    const currentMembers = members.length > 0 ? members : await apiService.getMembers();
    const target = currentMembers.find(m => 
      m.id?.toLowerCase() === q.toLowerCase() ||
      m.memberId?.toLowerCase() === q.toLowerCase() ||
      m.name?.toLowerCase().includes(q.toLowerCase()) ||
      m.email?.toLowerCase() === q.toLowerCase()
    );

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;

    if (!target) {
      playTerminalBeep('error');
      setScanResult({
        status: 'NOT_FOUND',
        title: 'KODE QR TIDAK DITEMUKAN',
        message: `Tidak ada data member yang cocok dengan query barcode "${q}".`,
        turnstile: 'LOCKED',
        time: timeStr
      });
      setIsScanning(false);
      return;
    }

    const isPaid = Boolean(target.hasPaid || (target.status === 'Aktif' && target.planId));

    if (!isPaid) {
      playTerminalBeep('error');
      setScanResult({
        status: 'UNPAID',
        title: 'AKSES DITOLAK! MEMBER BELUM BAYAR',
        message: `Member "${target.name}" (${target.memberId}) berstatus Menunggu Pembayaran dan belum memiliki paket aktif.`,
        tip: 'Arahkan member untuk memilih paket (Per-Visit / Bulanan / Tahunan) dan bayar melalui QRIS Midtrans di aplikasi atau bayar tunai di meja kasir.',
        member: target,
        turnstile: 'LOCKED',
        time: timeStr
      });
      setIsScanning(false);
      return;
    }

    if (target.status === 'Kadaluarsa') {
      playTerminalBeep('error');
      setScanResult({
        status: 'EXPIRED',
        title: 'AKSES DITOLAK! PAKET KADALUWARSA',
        message: `Paket ${target.planName} untuk member "${target.name}" telah habis masa berlakunya pada ${target.validUntil}.`,
        tip: 'Silakan lakukan perpanjangan paket membership untuk mengaktifkan kembali akses gym.',
        member: target,
        turnstile: 'LOCKED',
        time: timeStr
      });
      setIsScanning(false);
      return;
    }

    // SUCCESS - Member Aktif & Sudah Bayar
    try {
      await apiService.adminCheckInMember(target.id, 'Presensi Scanner QR Kasir Pintu Masuk');
      playTerminalBeep('success');
      setScanResult({
        status: 'SUCCESS',
        title: 'SILAKAN MASUK! MEMBER AKTIF',
        message: `Akses Diizinkan! Selamat datang, ${target.name}. Pintu Turnstile Terbuka.`,
        member: target,
        turnstile: 'OPEN',
        time: timeStr
      });
      await refreshAll();
      showToast?.(`✅ ${target.name} terverifikasi masuk gym!`);
    } catch (err) {
      playTerminalBeep('error');
      setScanResult({
        status: 'DUPLICATE',
        title: 'SUDAH CHECK-IN HARI INI',
        message: err.message || 'Member ini sudah tercatat check-in hari ini.',
        member: target,
        turnstile: 'OPEN_INFO',
        time: timeStr
      });
    } finally {
      setIsScanning(false);
      setScannerQuery('');
    }
  };

  // Handler Presensi Kasir Manual
  const handleCashierCheckIn = async (e) => {
    e.preventDefault();
    if (!selectedMemberForCheckIn) {
      alert('Pilih member terlebih dahulu.');
      return;
    }

    try {
      await apiService.adminCheckInMember(selectedMemberForCheckIn, cashierNotes);
      setSelectedMemberForCheckIn('');
      await refreshAll();
      showToast?.('Presensi member berhasil dicatat oleh Kasir ke database!');
    } catch (err) {
      alert(err.message);
    }
  };

  // Filter daftar member
  const filteredMembers = members.filter(m => {
    const matchesSearch = 
      m.name?.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.memberId?.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.email?.toLowerCase().includes(memberSearch.toLowerCase());
    
    if (statusFilter === 'ALL') return matchesSearch;
    return matchesSearch && m.status === statusFilter;
  });

  // Filter checkin
  const filteredCheckIns = checkIns.filter(c => {
    if (checkInFilterDate === 'TODAY') {
      return c.date === todayStr;
    }
    return true;
  });

  return (
    <div className="space-y-5 pb-12">
      {/* 1. Full-Bleed Cinematic Command Header Banner Admin */}
      <section className="relative overflow-hidden rounded-3xl p-6 md:p-8 border border-white/12 shadow-2xl animate-fade-up">
        <div className="absolute inset-0 z-0 pointer-events-none select-none">
          <img
            src="/gym-hero-banner.jpg"
            alt="Admin Panel Trisis Gym"
            className="w-full h-full object-cover object-[center_28%] brightness-[0.45] contrast-[1.08]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07080C]/90 via-[#07080C]/70 to-[#07080C]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-transparent to-transparent" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/75 backdrop-blur-md border border-amber-400/30 text-[11px] font-bold text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Otorisasi Admin & Kasir Trisis Gym</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md">
              Panel Pengelola & Kasir
            </h1>
            <p className="text-xs sm:text-sm text-zinc-200 font-medium">
              Kontrol status operasional, kapasitas live, database member, dan terminal scanner QR kasir.
            </p>
          </div>

          {/* Actions: Switch to Member View & Logout */}
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={onSwitchToMemberView}
              className="py-2.5 px-4 rounded-full bg-neutral-950/75 hover:bg-neutral-900 backdrop-blur-md text-zinc-100 hover:text-amber-300 border border-white/15 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
            >
              <span>Pratinjau Layar Member</span>
              <ChevronRight className="w-4 h-4 text-amber-400" />
            </button>

            {onLogout && (
              <button
                onClick={onLogout}
                title="Keluar dari Akun Admin"
                className="py-2.5 px-4 rounded-full bg-neutral-950/75 hover:bg-rose-500/20 backdrop-blur-md text-rose-400 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>Keluar Admin</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Glassmorphic Quick Stat Cards Over Full-Bleed Photo */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/10">
          <div className="rounded-2xl bg-neutral-950/70 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>Status Gym</span>
              <span className={`w-2 h-2 rounded-full ${gymSettings.isOpen ? 'bg-emerald-400 status-dot-live' : 'bg-rose-500'}`} />
            </div>
            <p className={`text-sm font-black ${gymSettings.isOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
              {gymSettings.isOpen ? 'BUKA OPERASIONAL' : 'TUTUP SEMENTARA'}
            </p>
          </div>

          <div className="rounded-2xl bg-neutral-950/70 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>Pengunjung Aktif</span>
              <Users className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-sm font-black text-white">
              {gymSettings.currentOccupancy} <span className="text-xs font-normal text-zinc-400">/ {gymSettings.maxCapacity} Org</span>
            </p>
          </div>

          <div className="rounded-2xl bg-neutral-950/70 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>Total Member</span>
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-sm font-black text-white">
              {adminStats.totalMembers} <span className="text-xs font-normal text-emerald-400">({adminStats.activeMembers} Aktif)</span>
            </p>
          </div>

          <div className="rounded-2xl bg-neutral-950/70 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-xs text-zinc-400 mb-1">
              <span>Presensi Hari Ini</span>
              <CalendarCheck className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-sm font-black text-amber-400">
              {adminStats.todayCheckInsCount} <span className="text-xs font-normal text-zinc-400">Check-In</span>
            </p>
          </div>
        </div>
      </section>

      {/* 2. Floating Glass Pill Admin Navigation Tabs (2x2 Grid on Mobile, 1x4 Pill Rail on Desktop) */}
      <div className="grid grid-cols-2 lg:flex items-center gap-1.5 p-1.5 bg-neutral-950/80 backdrop-blur-2xl rounded-2xl lg:rounded-full border border-white/12 w-full shadow-xl">
        <button
          onClick={() => setActiveAdminTab('settings')}
          className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl lg:rounded-full text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeAdminTab === 'settings'
              ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="sm:hidden">Operasional</span>
          <span className="hidden sm:inline">Operasional & Dashboard</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('landing_cms')}
          className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl lg:rounded-full text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeAdminTab === 'landing_cms'
              ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="sm:hidden">Konten & Harga</span>
          <span className="hidden sm:inline">Konten Beranda & Harga</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('members')}
          className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl lg:rounded-full text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeAdminTab === 'members'
              ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Member ({members.length})</span>
        </button>

        <button
          onClick={() => setActiveAdminTab('attendance')}
          className={`flex-1 py-2.5 px-3 sm:px-4 rounded-xl lg:rounded-full text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeAdminTab === 'attendance'
              ? 'bg-amber-400 text-neutral-950 font-bold shadow-md'
              : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Presensi ({checkIns.length})</span>
        </button>
      </div>

      {/* 3. TAB 1: KONTROL OPERASIONAL, OKUPANSI LIVE, & DASHBOARD MEMBER */}
      {activeAdminTab === 'settings' && (
        <form onSubmit={handleSaveGymSettings} className="space-y-5">
          {/* Siaran Pengumuman (Tampil di Beranda Utama & Dashboard Member) */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm md:text-base font-bold text-white">
                    Siaran Pengumuman Live (Beranda & Dashboard Member)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Pesan banner yang tampil langsung di halaman utama dan di atas dashboard seluruh member
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900 border border-white/10 cursor-pointer">
                <span className="text-xs font-semibold text-zinc-200">Aktifkan Siaran:</span>
                <input
                  type="checkbox"
                  checked={Boolean(formData.announcementActive)}
                  onChange={(e) => setFormData({ ...formData, announcementActive: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Teks Pengumuman Siaran Langsung
              </label>
              <textarea
                rows={2}
                value={formData.announcementText || ''}
                onChange={(e) => setFormData({ ...formData, announcementText: e.target.value })}
                placeholder="Contoh: Pemberitahuan: Sesi kelas Functional & HIIT hari Jumat pukul 16.30 WIB..."
                className="w-full bg-zinc-900/90 border border-white/10 rounded-2xl p-3.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>
          </div>

          {/* Jam Operasional, Status Buka, & Okupansi Pengunjung Realtime */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">Status Buka & Pelatih Bertugas</h3>
                </div>
                
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isOpen: !formData.isOpen })}
                  className={`py-1.5 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                    formData.isOpen
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                  }`}
                >
                  {formData.isOpen ? '● GYM BUKA' : '○ GYM TUTUP'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Jam Buka Operasional (Tampil di Beranda, Dashboard, & Lokasi)
                </label>
                <input
                  type="text"
                  value={formData.openingHours || ''}
                  onChange={(e) => setFormData({ ...formData, openingHours: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Pelatih / Staff Bertugas Hari Ini (Tampil di Sapaan Dashboard & Beranda)
                </label>
                <input
                  type="text"
                  value={formData.trainerOnDuty || ''}
                  onChange={(e) => setFormData({ ...formData, trainerOnDuty: e.target.value })}
                  placeholder="Nama pelatih bertugas..."
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Kontrol Kepadatan Pengunjung (Live Crowd) */}
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">Monitor & Kontrol Okupansi Live</h3>
                </div>
                <span className="text-[11px] text-amber-300 font-bold bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
                  {Math.min(100, Math.round(((formData.currentOccupancy || 0) / (formData.maxCapacity || 75)) * 100))}% Terisi
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Pengunjung Aktif Saat Ini
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, currentOccupancy: Math.max(0, (Number(formData.currentOccupancy) || 0) - 1) })}
                      className="px-2.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs cursor-pointer"
                    >
                      -1
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={(formData.maxCapacity || 75) * 2}
                      value={formData.currentOccupancy ?? 0}
                      onChange={(e) => setFormData({ ...formData, currentOccupancy: parseInt(e.target.value) || 0 })}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-center text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, currentOccupancy: (Number(formData.currentOccupancy) || 0) + 1 })}
                      className="px-2.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">
                    Kapasitas Maksimal Gym
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.maxCapacity ?? 75}
                    onChange={(e) => setFormData({ ...formData, maxCapacity: parseInt(e.target.value) || 75 })}
                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
                  Status Sesi Jam Aktif Default
                </label>
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {[
                    { id: 'pagi', label: 'Pagi' },
                    { id: 'siang', label: 'Siang' },
                    { id: 'sore', label: 'Sore (Peak)' },
                    { id: 'malam', label: 'Malam' }
                  ].map((crowd) => (
                    <button
                      key={crowd.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, currentCrowdStatus: crowd.id })}
                      className={`py-2 px-1 text-[11px] font-semibold rounded-xl border transition-all cursor-pointer ${
                        formData.currentCrowdStatus === crowd.id
                          ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                          : 'bg-zinc-900/60 text-zinc-400 border-white/[0.06] hover:text-white'
                      }`}
                    >
                      {crowd.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Kontrol Variabel Slot Panduan Jam Latihan (Pagi, Siang, Sore, Malam di Beranda) */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div>
              <h3 className="text-sm md:text-base font-bold text-white">
                Variabel Panduan Kepadatan 4 Slot Waktu (Widget Beranda Utama)
              </h3>
              <p className="text-xs text-zinc-400">
                Atur persentase rata-rata kepadatan, label status, dan catatan tips untuk masing-masing slot waktu latihan
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              {[
                { key: 'Pagi', title: 'Slot Pagi (07–11)' },
                { key: 'Siang', title: 'Slot Siang (11–15)' },
                { key: 'Sore', title: 'Slot Sore (16–19)' },
                { key: 'Malam', title: 'Slot Malam (19–21)' }
              ].map((slot) => {
                const pctField = `crowd${slot.key}Percent`;
                const labelField = `crowd${slot.key}Label`;
                const noteField = `crowd${slot.key}Note`;
                return (
                  <div key={slot.key} className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-white">{slot.title}</strong>
                      <span className="text-amber-400 font-bold">{formData[pctField] ?? 40}%</span>
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">Persentase Kepadatan (%)</label>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={formData[pctField] ?? 40}
                        onChange={(e) => setFormData({ ...formData, [pctField]: Number(e.target.value) })}
                        className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">Label Status</label>
                      <input
                        type="text"
                        value={formData[labelField] || ''}
                        onChange={(e) => setFormData({ ...formData, [labelField]: e.target.value })}
                        className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">Catatan Panduan</label>
                      <textarea
                        rows={2}
                        value={formData[noteField] || ''}
                        onChange={(e) => setFormData({ ...formData, [noteField]: e.target.value })}
                        className="w-full bg-zinc-950 border border-white/10 rounded-lg p-2 text-[11px] text-zinc-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tombol Simpan Perubahan */}
          <div className="flex items-center justify-end gap-3 pt-1">
            {isSavedSettings && (
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Tersimpan & langsung aktif di Beranda + Dashboard!
              </span>
            )}
            <button
              type="submit"
              className="py-3 px-6 rounded-full btn-gold-luxury text-xs flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Pengaturan Operasional</span>
            </button>
          </div>
        </form>
      )}

      {/* 3B. TAB 2: KONTEN BERANDA UTAMA, STATISTIK HERO, & HARGA PAKET (CMS) */}
      {activeAdminTab === 'landing_cms' && (
        <form onSubmit={handleSaveGymSettings} className="space-y-5">
          {/* A. Konten Hero Layar Penuh & Statistik Beranda */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <h2 className="text-sm md:text-base font-bold text-white">
                Konten Hero & Statistik Halaman Utama (Beranda Publik)
              </h2>
              <p className="text-xs text-zinc-400">
                Ubah teks judul, deskripsi, dan angka counter yang tampil di layar utama Beranda Gym
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Tagline Lencana Atas Hero</label>
                <input
                  type="text"
                  value={formData.clubTagline || ''}
                  onChange={(e) => setFormData({ ...formData, clubTagline: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Judul Utama Hero (Headline)</label>
                <input
                  type="text"
                  value={formData.heroTitle || ''}
                  onChange={(e) => setFormData({ ...formData, heroTitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white font-bold"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-zinc-300 mb-1">Subjudul Deskripsi Hero</label>
                <textarea
                  rows={2}
                  value={formData.heroSubtitle || ''}
                  onChange={(e) => setFormData({ ...formData, heroSubtitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl p-3 text-zinc-200"
                />
              </div>
            </div>

            {/* 3 Counter Statistik Beranda */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 text-xs">
              <div className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07]">
                <label className="block text-zinc-400 font-medium mb-1">Jumlah Unit Alat Beban (+)</label>
                <input
                  type="number"
                  min={1}
                  value={formData.equipmentCount ?? 50}
                  onChange={(e) => setFormData({ ...formData, equipmentCount: Number(e.target.value) || 50 })}
                  className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-black text-white"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07]">
                <label className="block text-zinc-400 font-medium mb-1">Rating Google (★)</label>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={5}
                  value={formData.googleRating ?? 4.9}
                  onChange={(e) => setFormData({ ...formData, googleRating: parseFloat(e.target.value) || 4.9 })}
                  className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-black text-amber-400"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07]">
                <label className="block text-zinc-400 font-medium mb-1">Jumlah Ulasan Google (+)</label>
                <input
                  type="number"
                  min={1}
                  value={formData.googleReviewCount ?? 57}
                  onChange={(e) => setFormData({ ...formData, googleReviewCount: Number(e.target.value) || 57 })}
                  className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-black text-white"
                />
              </div>
            </div>
          </div>

          {/* B. Harga & Detail 3 Paket Membership (Tersinkronisasi ke Beranda, Kalkulator, & Dashboard Member) */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <h2 className="text-sm md:text-base font-bold text-white">
                Variabel Harga & Nama Paket Membership (Beranda, Kalkulator, & Dashboard Member)
              </h2>
              <p className="text-xs text-zinc-400">
                Perubahan harga di bawah otomatis memperbarui kartu harga, kalkulator penghematan, dan pilihan paket di dashboard member
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {/* Paket 1: Per-Visit */}
              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Paket 1 • Harian</span>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Nama Paket</label>
                  <input
                    type="text"
                    value={formData.planPerVisitName || ''}
                    onChange={(e) => setFormData({ ...formData, planPerVisitName: e.target.value })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={formData.pricePerVisit ?? 25000}
                    onChange={(e) => setFormData({ ...formData, pricePerVisit: Number(e.target.value) || 25000 })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-amber-400 font-black text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Deskripsi Singkat</label>
                  <textarea
                    rows={2}
                    value={formData.planPerVisitDesc || ''}
                    onChange={(e) => setFormData({ ...formData, planPerVisitDesc: e.target.value })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                  />
                </div>
              </div>

              {/* Paket 2: Bulanan */}
              <div className="p-4 rounded-2xl bg-zinc-900/90 border border-amber-400/35 space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">Paket 2 • Bulanan (Populer)</span>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Nama Paket</label>
                  <input
                    type="text"
                    value={formData.planMonthlyName || ''}
                    onChange={(e) => setFormData({ ...formData, planMonthlyName: e.target.value })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={formData.priceMonthly ?? 100000}
                    onChange={(e) => setFormData({ ...formData, priceMonthly: Number(e.target.value) || 100000 })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-amber-400 font-black text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Deskripsi Singkat</label>
                  <textarea
                    rows={2}
                    value={formData.planMonthlyDesc || ''}
                    onChange={(e) => setFormData({ ...formData, planMonthlyDesc: e.target.value })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                  />
                </div>
              </div>

              {/* Paket 3: Tahunan */}
              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">Paket 3 • Tahunan</span>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Nama Paket</label>
                  <input
                    type="text"
                    value={formData.planAnnualName || ''}
                    onChange={(e) => setFormData({ ...formData, planAnnualName: e.target.value })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={10000}
                    step={50000}
                    value={formData.priceAnnual ?? 1200000}
                    onChange={(e) => setFormData({ ...formData, priceAnnual: Number(e.target.value) || 1200000 })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-amber-400 font-black text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Deskripsi Singkat</label>
                  <textarea
                    rows={2}
                    value={formData.planAnnualDesc || ''}
                    onChange={(e) => setFormData({ ...formData, planAnnualDesc: e.target.value })}
                    className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* C. Kontak Resmi, Media Sosial, & Alamat Cabang */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <h2 className="text-sm md:text-base font-bold text-white">
                Kontak Resepsionis, Instagram, & Alamat Lokasi
              </h2>
              <p className="text-xs text-zinc-400">
                Variabel kontak dan lokasi yang tampil pada seksi Lokasi dan Footer halaman utama
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Nomor WhatsApp Kasir / Resepsionis</label>
                <input
                  type="text"
                  value={formData.whatsappNumber || ''}
                  onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Username Instagram</label>
                <input
                  type="text"
                  value={formData.instagramHandle || ''}
                  onChange={(e) => setFormData({ ...formData, instagramHandle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-zinc-300 mb-1">Alamat Lengkap Trisis Gym</label>
                <input
                  type="text"
                  value={formData.addressText || ''}
                  onChange={(e) => setFormData({ ...formData, addressText: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-zinc-200"
                />
              </div>
            </div>
          </div>

          {/* D. Pengaturan Layout & Tampilan Seksi (Beranda Utama & Dashboard Member) */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <h2 className="text-sm md:text-base font-bold text-white">
                Pengaturan Layout & Komponen Tampil / Sembunyi
              </h2>
              <p className="text-xs text-zinc-400">
                Atur tata letak Hero Beranda serta pilih komponen mana saja yang ditampilkan di Beranda Utama dan Dashboard Member
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Layout Alignment Hero Beranda */}
              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                <strong className="text-white block">Gaya Tata Letak (Layout) Hero Beranda</strong>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'centered', label: 'Tengah Sinematik (Full)' },
                    { id: 'left', label: 'Rata Kiri Editorial' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, heroLayoutMode: opt.id })}
                      className={`py-2 px-3 rounded-xl font-semibold border transition-all cursor-pointer ${
                        (formData.heroLayoutMode || 'centered') === opt.id
                          ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                          : 'bg-zinc-950 text-zinc-400 border-white/10 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggle Seksi Beranda */}
              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2">
                <strong className="text-white block mb-1">Komponen Seksi di Beranda Utama</strong>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'showHeroStats', label: 'Bar 4 Statistik Hero' },
                    { key: 'showMarquee', label: 'Marquee Running Text' },
                    { key: 'showCrowdSection', label: 'Jam & Kalkulator' },
                    { key: 'showPricingSection', label: 'Seksi Paket Harga' },
                    { key: 'showFacilitySection', label: 'Seksi Bento Fasilitas' }
                  ].map((item) => {
                    const isOn = formData[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setFormData({ ...formData, [item.key]: !isOn })}
                        className={`px-3 py-2 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                          isOn
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 font-semibold'
                            : 'bg-zinc-950 border-white/10 text-zinc-500'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className="text-[10px] font-black">{isOn ? 'ON' : 'OFF'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Toggle Widget di Halaman Dashboard Member */}
            <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5 text-xs">
              <strong className="text-white block">Widget & Seksi di Halaman Dashboard Member</strong>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                {[
                  { key: 'showMemberActivityRing', label: 'Ring Target Mingguan' },
                  { key: 'showMemberDigitalPass', label: 'Kartu Member 3D & QR' },
                  { key: 'showMemberWorkoutPreview', label: 'Jadwal Workout Split' },
                  { key: 'showMemberMacroPreview', label: 'Target Kalori & Makro' }
                ].map((w) => {
                  const isOn = formData[w.key] !== false;
                  return (
                    <button
                      key={w.key}
                      type="button"
                      onClick={() => setFormData({ ...formData, [w.key]: !isOn })}
                      className={`px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                        isOn
                          ? 'bg-amber-400/15 border-amber-400/35 text-amber-300 font-bold'
                          : 'bg-zinc-950 border-white/10 text-zinc-500'
                      }`}
                    >
                      <span>{w.label}</span>
                      <span className="text-[10px] font-black">{isOn ? 'TAMPIL' : 'SEMBUNYI'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* E. Konten Teks Halaman Dashboard Member & Halaman Profil Member */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <h2 className="text-sm md:text-base font-bold text-white">
                Konten Teks di Dashboard Member & Halaman Profil Member
              </h2>
              <p className="text-xs text-zinc-400">
                Atur teks sapaan, tips pelatih harian, judul halaman profil member, dan catatan panduan biometrik
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Deskripsi Hero Dashboard Member</label>
                <textarea
                  rows={2}
                  value={formData.dashboardSubtitle || ''}
                  onChange={(e) => setFormData({ ...formData, dashboardSubtitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl p-3 text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Tips Coach Harian di Dashboard Member</label>
                <textarea
                  rows={2}
                  value={formData.dashboardCoachTip || ''}
                  onChange={(e) => setFormData({ ...formData, dashboardCoachTip: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl p-3 text-amber-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Judul Banner Halaman Profil Member</label>
                <input
                  type="text"
                  value={formData.profileHeroTitle || ''}
                  onChange={(e) => setFormData({ ...formData, profileHeroTitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Catatan Pelatih di Halaman Profil Member</label>
                <input
                  type="text"
                  value={formData.profileCoachNote || ''}
                  onChange={(e) => setFormData({ ...formData, profileCoachNote: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-amber-300"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-zinc-300 mb-1">Subjudul Penjelasan di Halaman Profil Member</label>
                <textarea
                  rows={2}
                  value={formData.profileHeroSubtitle || ''}
                  onChange={(e) => setFormData({ ...formData, profileHeroSubtitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl p-3 text-zinc-200"
                />
              </div>
            </div>
          </div>

          {/* F. Konten Seksi Fasilitas Gym di Beranda */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <h2 className="text-sm md:text-base font-bold text-white">
                Konten Seksi Fasilitas & Peralatan Gym (Beranda Utama)
              </h2>
              <p className="text-xs text-zinc-400">
                Ubah judul seksi fasilitas serta nama dan deskripsi zona latihan utama
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Judul Seksi Fasilitas</label>
                <input
                  type="text"
                  value={formData.facilityTitle || ''}
                  onChange={(e) => setFormData({ ...formData, facilityTitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-white font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-zinc-300 mb-1">Subjudul Seksi Fasilitas</label>
                <input
                  type="text"
                  value={formData.facilitySubtitle || ''}
                  onChange={(e) => setFormData({ ...formData, facilitySubtitle: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-zinc-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
              {[
                { idx: 1, label: 'Zona Fasilitas 1 (Free Weights)' },
                { idx: 2, label: 'Zona Fasilitas 2 (Bench & Power)' },
                { idx: 3, label: 'Zona Fasilitas 3 (Mesin BRTW)' }
              ].map((z) => {
                const tKey = `facility${z.idx}Title`;
                const dKey = `facility${z.idx}Desc`;
                return (
                  <div key={z.idx} className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">{z.label}</span>
                    <input
                      type="text"
                      value={formData[tKey] || ''}
                      onChange={(e) => setFormData({ ...formData, [tKey]: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                    />
                    <textarea
                      rows={2}
                      value={formData[dKey] || ''}
                      onChange={(e) => setFormData({ ...formData, [dKey]: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            {isSavedSettings && (
              <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Seluruh konten Beranda & Harga berhasil diperbarui!
              </span>
            )}
            <button
              type="submit"
              className="py-3 px-6 rounded-full btn-gold-luxury text-xs flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Konten Beranda & Harga</span>
            </button>
          </div>
        </form>
      )}

      {/* 4. TAB 2: MANAJEMEN MEMBER (MODUL 9) */}
      {activeAdminTab === 'members' && (
        <div className="space-y-4">
          {/* Controls: Search, Filter & Tambah Member */}
          <div className="bg-[#111319] rounded-2xl p-4 md:p-5 border border-white/[0.08] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama, ID member (TRISIS-...), atau email..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/80 transition-colors"
              />
            </div>

            {/* Filter Status */}
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-zinc-900/80 p-1 rounded-xl border border-white/[0.08]">
                {['ALL', 'Aktif', 'Kadaluarsa'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      statusFilter === st
                        ? 'bg-zinc-800 text-amber-400 border border-zinc-700/80 font-bold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {st === 'ALL' ? 'Semua' : st}
                  </button>
                ))}
              </div>

              {/* Tombol Tambah Member */}
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Member</span>
              </button>
            </div>
          </div>

          {/* Tabel Member */}
          <div className="bg-[#111319] rounded-2xl border border-white/[0.08] overflow-hidden">
            <div className="p-4 md:p-5 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Daftar Anggota Trisis Gym</h3>
                <p className="text-xs text-zinc-400">Total {filteredMembers.length} member ditemukan</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900/60 text-zinc-400 font-semibold uppercase tracking-wider text-[10px] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Member ID & Nama</th>
                    <th className="py-3 px-4">Paket Langganan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Masa Berlaku</th>
                    <th className="py-3 px-4 text-center">Total Hadir</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-zinc-500">
                        Tidak ada member yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-zinc-800/20 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{m.name}</div>
                          <div className="text-[11px] text-amber-400 font-mono mt-0.5">{m.memberId}</div>
                          <div className="text-[10px] text-zinc-400">{m.email}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-zinc-200">{m.planName}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                            m.status === 'Aktif'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          }`}>
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300 font-medium">
                          {m.validUntil}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="font-bold text-amber-400 text-sm">{m.totalCheckIns || 0}</span>
                          <span className="text-[10px] text-zinc-500 block">sesi</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Edit */}
                            <button
                              onClick={() => {
                                setEditingMember({ ...m });
                                setIsEditModalOpen(true);
                              }}
                              title="Edit Member"
                              className="p-2 rounded-lg bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer border border-white/[0.04]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            
                            {/* Hapus */}
                            <button
                              onClick={() => handleDeleteMember(m.id, m.name)}
                              title="Hapus Member"
                              className="p-2 rounded-lg bg-zinc-800/60 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer border border-white/[0.04]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. TAB 3: PRESENSI KASIR & LAPORAN KEHADIRAN (MODUL 9) */}
      {activeAdminTab === 'attendance' && (
        <div className="space-y-4">
          {/* A. TERMINAL SCANNER KOMPUTER KASIR / TURNSTILE GATE (SESUAI AUDIO INSTRUKSI) */}
          <div className="bg-[#111319] rounded-2xl p-5 md:p-6 border border-amber-500/30 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center shrink-0">
                  <Scan className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm md:text-base font-bold text-white">
                      Terminal Scanner QR Kasir & Turnstile
                    </h3>
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      LIVE MONITOR
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Scan QR code member dari smartphone atau tampilkan Token Booth HMAC 60 detik untuk presensi mandiri.
                  </p>
                </div>
              </div>
              {/* Token Booth Dinamis HMAC 60 Detik */}
              <div className="px-3.5 py-2 rounded-xl bg-zinc-900/90 border border-amber-400/30 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400 block">
                    Token Meja Kasir (HMAC 60 Detik)
                  </span>
                  <span className="text-xs font-mono font-bold text-white tracking-wider">
                    {boothToken || 'Memuat token...'}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-[10px] font-mono font-bold text-amber-300">
                  {boothCountdown}s
                </span>
              </div>
            </div>

            {/* Input Form Scanner Kasir */}
            <form onSubmit={(e) => { e.preventDefault(); handleTerminalScan(); }} className="mt-4 flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <QrCode className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  type="text"
                  value={scannerQuery}
                  onChange={(e) => setScannerQuery(e.target.value)}
                  placeholder="Ketik atau scan ID Member (contoh: TRISIS-2026-089) / QR Payload..."
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/80 border border-white/[0.08] rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={isScanning}
                className="py-2.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 shadow-md"
              >
                <Scan className="w-4 h-4 text-neutral-950" />
                <span>{isScanning ? 'Memindai...' : 'Pindai QR Member'}</span>
              </button>
            </form>

            {/* Pilih Cepat Member dari Database untuk Verifikasi Kasir */}
            {members.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] text-zinc-500 font-semibold uppercase tracking-wider">Pilih Cepat Member Database:</span>
                {members.slice(0, 4).map((m) => (
                  <button
                    key={m.id || m.memberId}
                    type="button"
                    onClick={() => handleTerminalScan(m.memberId)}
                    className="py-1 px-2.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium transition-colors cursor-pointer border border-white/[0.04] flex items-center gap-1"
                  >
                    <Zap className={`w-3 h-3 ${m.status === 'Aktif' ? 'text-emerald-400' : 'text-rose-400'}`} />
                    <span>{m.name} ({m.memberId})</span>
                  </button>
                ))}
              </div>
            )}

            {/* Layar Terminal Kasir / Monitor Turnstile */}
            <div className="mt-4 pt-4 border-t border-white/[0.08]">
              {!scanResult ? (
                <div className="rounded-xl bg-zinc-900/40 border border-white/[0.04] p-6 text-center text-zinc-500 space-y-2">
                  <div className="w-10 h-10 rounded-full bg-zinc-800 border border-white/[0.06] mx-auto flex items-center justify-center text-zinc-400">
                    <QrCode className="w-5 h-5 opacity-60" />
                  </div>
                  <p className="text-xs font-medium text-zinc-400">
                    Layar Kasir Siaga — Arahkan barcode QR member ke sensor scanner.
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Sistem akan memverifikasi apakah akun berstatus aktif, masa berlaku paket, dan hak akses turnstile.
                  </p>
                </div>
              ) : scanResult.status === 'SUCCESS' ? (
                /* SCREEN 1: ✅ SILAKAN MASUK! MEMBER AKTIF */
                <div className="rounded-xl bg-emerald-950/30 border-2 border-emerald-500/50 p-5 space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-500/20">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/30">
                          AKSES DIIZINKAN • TURNSTILE TERBUKA
                        </span>
                        <h4 className="text-base md:text-lg font-black text-white mt-1">
                          SILAKAN MASUK! MEMBER RESMI AKTIF
                        </h4>
                      </div>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-[10px] text-zinc-400 block">Waktu Verifikasi</span>
                      <span className="font-mono text-xs font-bold text-emerald-400">{scanResult.time}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-zinc-900/60 p-3.5 rounded-xl border border-white/[0.04]">
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase tracking-wider block">Nama Member</span>
                      <span className="font-bold text-white text-sm">{scanResult.member?.name}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase tracking-wider block">ID Keanggotaan</span>
                      <span className="font-mono font-bold text-amber-400">{scanResult.member?.memberId}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase tracking-wider block">Paket Membership</span>
                      <span className="font-semibold text-zinc-200">{scanResult.member?.planName}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 uppercase tracking-wider block">Masa Berlaku</span>
                      <span className="font-semibold text-emerald-400">s/d {scanResult.member?.validUntil}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-emerald-300">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Unlock className="w-4 h-4 text-emerald-400" />
                      Pintu turnstile otomatis terbuka untuk 1 orang
                    </span>
                    <button
                      onClick={() => setScanResult(null)}
                      className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Reset Monitor
                    </button>
                  </div>
                </div>
              ) : scanResult.status === 'UNPAID' ? (
                /* SCREEN 2: ❌ AKSES DITOLAK! MEMBER BELUM BAYAR */
                <div className="rounded-xl bg-rose-950/40 border-2 border-rose-500/50 p-5 space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-rose-500/20">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                        <XCircle className="w-7 h-7 text-rose-400" />
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-rose-400 bg-rose-500/20 px-2 py-0.5 rounded border border-rose-500/30">
                          AKSES DITOLAK • TURNSTILE TERKUNCI
                        </span>
                        <h4 className="text-base md:text-lg font-black text-rose-100 mt-1">
                          AKSES DITOLAK! MEMBER BELUM BAYAR
                        </h4>
                      </div>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-[10px] text-zinc-400 block">Waktu Percobaan</span>
                      <span className="font-mono text-xs font-bold text-rose-400">{scanResult.time}</span>
                    </div>
                  </div>

                  <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-white/[0.04] space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Nama Member:</span>
                      <strong className="text-white">{scanResult.member?.name}</strong>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">ID Member:</span>
                      <span className="font-mono font-bold text-amber-400">{scanResult.member?.memberId}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Status Pembayaran:</span>
                      <span className="font-bold text-rose-400">Belum Bayar (Menunggu Pembayaran)</span>
                    </div>
                    <div className="pt-2 border-t border-white/[0.06] text-amber-300/90 text-[11px] leading-relaxed">
                      💡 <strong>Petunjuk Kasir:</strong> {scanResult.tip}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-rose-300">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Lock className="w-4 h-4 text-rose-400" />
                      Palang turnstile tetap terkunci
                    </span>
                    <button
                      onClick={() => setScanResult(null)}
                      className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Reset Monitor
                    </button>
                  </div>
                </div>
              ) : scanResult.status === 'EXPIRED' ? (
                /* SCREEN 3: ❌ AKSES DITOLAK! PAKET KADALUWARSA */
                <div className="rounded-xl bg-amber-950/40 border-2 border-amber-500/50 p-5 space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-500/20">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-7 h-7 text-amber-400" />
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                          AKSES DITOLAK • PAKET KADALUWARSA
                        </span>
                        <h4 className="text-base md:text-lg font-black text-amber-100 mt-1">
                          MASA AKTIF PAKET TELAH HABIS
                        </h4>
                      </div>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-[10px] text-zinc-400 block">Waktu Percobaan</span>
                      <span className="font-mono text-xs font-bold text-amber-400">{scanResult.time}</span>
                    </div>
                  </div>

                  <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-white/[0.04] space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Nama Member:</span>
                      <strong className="text-white">{scanResult.member?.name}</strong>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">ID Member:</span>
                      <span className="font-mono font-bold text-amber-400">{scanResult.member?.memberId}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Paket Terakhir:</span>
                      <span className="text-zinc-200">{scanResult.member?.planName}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Kadaluarsa Pada:</span>
                      <span className="font-bold text-rose-400">{scanResult.member?.validUntil}</span>
                    </div>
                    <div className="pt-2 border-t border-white/[0.06] text-amber-300/90 text-[11px] leading-relaxed">
                      💡 <strong>Petunjuk Kasir:</strong> {scanResult.tip}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-amber-300">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Lock className="w-4 h-4 text-amber-400" />
                      Palang turnstile tetap terkunci
                    </span>
                    <button
                      onClick={() => setScanResult(null)}
                      className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Reset Monitor
                    </button>
                  </div>
                </div>
              ) : (
                /* SCREEN 4: ❌ KODE QR TIDAK DIKENALI */
                <div className="rounded-xl bg-zinc-900 border border-rose-500/30 p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                      <XCircle className="w-6 h-6 text-rose-400" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">Kode QR / ID Member Tidak Ditemukan</h4>
                      <p className="text-xs text-zinc-400 mt-0.5">{scanResult.message}</p>
                    </div>
                  </div>
                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => setScanResult(null)}
                      className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Tutup Pesan
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* B. Quick Check-in Kasir Manual Widget */}
          <div className="bg-[#111319] rounded-2xl p-5 md:p-6 border border-white/[0.08]">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm md:text-base font-bold text-white">
                  Verifikasi Presensi Manual Kasir
                </h3>
                <p className="text-xs text-zinc-400">
                  Gunakan form ini jika member lupa membawa smartphone untuk scan QR atau kartu fisik
                </p>
              </div>
            </div>

            <form onSubmit={handleCashierCheckIn} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Pilih Member
                </label>
                <select
                  value={selectedMemberForCheckIn}
                  onChange={(e) => setSelectedMemberForCheckIn(e.target.value)}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400/80"
                >
                  <option value="">-- Pilih Member Hadir --</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.memberId}) — {m.status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">
                  Catatan Kasir / Lokasi
                </label>
                <input
                  type="text"
                  value={cashierNotes}
                  onChange={(e) => setCashierNotes(e.target.value)}
                  placeholder="Contoh: Lupa bawa HP / Manual kasir"
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verifikasi Masuk Gym</span>
                </button>
              </div>
            </form>
          </div>

          {/* Rekap Log Check-In Hari Ini & Filter */}
          <div className="bg-[#111319] rounded-2xl border border-white/[0.08] overflow-hidden">
            <div className="p-4 md:p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Log Presensi Pintu Masuk / Turnstile</h3>
                <p className="text-xs text-zinc-400">Total {filteredCheckIns.length} rekaman presensi kasir</p>
              </div>

              {/* Filter Hari Ini vs Semua */}
              <div className="flex items-center gap-2">
                <div className="flex items-center bg-zinc-900/80 p-1 rounded-xl border border-white/[0.08]">
                  <button
                    onClick={() => setCheckInFilterDate('ALL')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      checkInFilterDate === 'ALL'
                        ? 'bg-zinc-800 text-amber-400 border border-zinc-700/80 font-bold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Semua Riwayat
                  </button>
                  <button
                    onClick={() => setCheckInFilterDate('TODAY')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      checkInFilterDate === 'TODAY'
                        ? 'bg-zinc-800 text-amber-400 border border-zinc-700/80 font-bold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Hari Ini ({todayStr})
                  </button>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900/60 text-zinc-400 font-semibold uppercase tracking-wider text-[10px] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Waktu & Tanggal</th>
                    <th className="py-3 px-4">Nama & ID Member</th>
                    <th className="py-3 px-4">Metode Presensi</th>
                    <th className="py-3 px-4">Lokasi / Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredCheckIns.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-zinc-500">
                        Belum ada rekaman presensi pada filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredCheckIns.map((chk) => (
                      <tr key={chk.id} className="hover:bg-zinc-800/20 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-white">{chk.time}</div>
                          <div className="text-[11px] text-zinc-400">{chk.date}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{chk.memberName || 'Budi Santoso'}</div>
                          <div className="text-[10px] text-amber-400 font-mono">{chk.memberId}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                            chk.method === 'SCAN_QR_KASIR'
                              ? 'bg-zinc-800 text-zinc-200 border-zinc-700/80'
                              : 'bg-amber-400/10 text-amber-400 border-amber-400/20'
                          }`}>
                            {chk.method === 'SCAN_QR_KASIR' ? '📱 Scan QR Kasir' : '📝 Manual Kasir'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300">
                          {chk.notes || chk.location}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL: TAMBAH MEMBER BARU */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#111319] border border-white/[0.08] rounded-2xl p-6 w-full max-w-md shadow-2xl relative space-y-4">
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-zinc-800/60 hover:bg-zinc-800 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.08]">
              <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-white">Tambah Member Baru</h3>
            </div>

            <form onSubmit={handleCreateMember} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Andi Wijaya"
                  value={newMemberForm.name}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, name: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Email</label>
                <input
                  type="email"
                  placeholder="andi@gmail.com"
                  value={newMemberForm.email}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">No. WhatsApp / HP</label>
                <input
                  type="tel"
                  placeholder="0812-3456-7890"
                  value={newMemberForm.phone}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Pilihan Paket Membership</label>
                <select
                  value={newMemberForm.planId}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, planId: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                >
                  <option value="bulanan">Paket Bulanan (Monthly Pass) — Rp 100.000 / bln</option>
                  <option value="tahunan">Paket Tahunan (Annual Pass) — Rp 1.200.000 / thn</option>
                  <option value="per_visit">Per-Visit (Harian Flex) — Rp 25.000 / visit</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Masa Berlaku Sampai</label>
                <input
                  type="text"
                  placeholder="Contoh: 15 Maret 2027"
                  value={newMemberForm.validUntil}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, validUntil: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="py-2 px-4 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="py-2 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold"
                >
                  Simpan Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. MODAL: EDIT MEMBER */}
      {isEditModalOpen && editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#111319] border border-white/[0.08] rounded-2xl p-6 w-full max-w-md shadow-2xl relative space-y-4">
            <button
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingMember(null);
              }}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-zinc-800/60 hover:bg-zinc-800 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.08]">
              <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center">
                <Edit3 className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-white">Edit Data Member</h3>
            </div>

            <form onSubmit={handleUpdateMemberSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Nama Member</label>
                <input
                  type="text"
                  required
                  value={editingMember.name}
                  onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Status Keanggotaan</label>
                <select
                  value={editingMember.status}
                  onChange={(e) => setEditingMember({ ...editingMember, status: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Kadaluarsa">Kadaluarsa (Perlu Perpanjangan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Nama Paket</label>
                <input
                  type="text"
                  value={editingMember.planName}
                  onChange={(e) => setEditingMember({ ...editingMember, planName: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Masa Berlaku Sampai</label>
                <input
                  type="text"
                  value={editingMember.validUntil}
                  onChange={(e) => setEditingMember({ ...editingMember, validUntil: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingMember(null);
                  }}
                  className="py-2 px-4 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="py-2 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
