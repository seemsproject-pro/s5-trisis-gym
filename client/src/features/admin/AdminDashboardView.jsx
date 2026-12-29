import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Users,
  CalendarCheck,
  Megaphone,
  Clock,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  UserCheck,
  Save,
  Sparkles,
  ChevronRight,
  X,
  LogOut,
  QrCode,
  Scan,
  Pencil,
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  LayoutGrid,
  Eye
} from 'lucide-react';
import { mockDataService } from '../../services/mockData';
import { apiService } from '../../services/apiService';
import AdminLiveCameraScanner from '../../components/AdminLiveCameraScanner';
import AdminScanResultCard from '../../components/AdminScanResultCard';
import PromoNotificationCard from './PromoNotificationCard';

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

function formatRupiah(val) {
  return `Rp ${Number(val || 0).toLocaleString('id-ID')}`;
}

function computeDefaultValidUntilIso(planId) {
  const days = planId === 'per_visit' ? 1 : planId === 'tahunan' ? 365 : 30;
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const CROWD_SLOT_META = [
  { key: 'Pagi', id: 'pagi', title: 'Slot Pagi', defaultTime: '07.30 - 11.00 WIB' },
  { key: 'Siang', id: 'siang', title: 'Slot Siang', defaultTime: '11.00 - 15.30 WIB' },
  { key: 'Sore', id: 'sore', title: 'Slot Sore (Peak)', defaultTime: '16.00 - 19.30 WIB' },
  { key: 'Malam', id: 'malam', title: 'Slot Malam', defaultTime: '19.30 - 21.30 WIB' }
];

const LANDING_VISIBILITY_ITEMS = [
  { key: 'showHeroStats', label: 'Bar 4 Statistik Hero' },
  { key: 'showMarquee', label: 'Marquee Running Text' },
  { key: 'showCrowdSection', label: 'Jam Ramai & Kalkulator' },
  { key: 'showPricingSection', label: 'Seksi Paket Harga' },
  { key: 'showFacilitySection', label: 'Seksi Bento Fasilitas' },
  { key: 'showLocationSection', label: 'Seksi Lokasi & Google Maps' }
];

const MEMBER_VISIBILITY_ITEMS = [
  { key: 'showMemberActivityRing', label: 'Ring Target Mingguan' },
  { key: 'showMemberDigitalPass', label: 'Kartu Member 3D & QR' },
  { key: 'showMemberWorkoutPreview', label: 'Jadwal Workout Split' },
  { key: 'showMemberMacroPreview', label: 'Target Kalori & Makro' },
  { key: 'showProfileBmiCard', label: 'Kartu Analisis BMI Profil' }
];

export default function AdminDashboardView({
  activeAdminTab: controlledTab,
  onStatsChange,
  onSwitchToMemberView,
  onSettingsUpdated,
  showToast,
  onLogout
}) {
  const [internalTab, setInternalTab] = useState('settings');
  const activeAdminTab = controlledTab || internalTab;

  // Mode Tampil Dulu vs Halaman Edit (sama seperti konsep Profil Member -> Edit Profil)
  // Otomatis kembali ke tampilan Read-Only (null) setiap berpindah tab Footer Admin tanpa ekstra render
  const [editScreenState, setEditScreenState] = useState({ tab: null, screen: null });
  const editScreen = editScreenState.tab === activeAdminTab ? editScreenState.screen : null;
  const setEditScreen = (nextScreen) =>
    setEditScreenState({ tab: activeAdminTab, screen: nextScreen });
  // Kategori aktif saat di Halaman Edit Konten & Harga: 'pricing' | 'hero' | 'contact' | 'layout'
  const [cmsEditSection, setCmsEditSection] = useState('pricing');

  // Data State dari Backend MySQL (fallback MockService jika offline)
  const [gymSettings, setGymSettings] = useState(() => mockDataService.getGymSettings());
  const [members, setMembers] = useState(() => mockDataService.getMembers());
  const [checkIns, setCheckIns] = useState(() => mockDataService.getCheckIns());
  const [adminStats, setAdminStats] = useState(() => mockDataService.getAdminStats());

  // Form State Pengaturan Gym (hanya disunting saat masuk Halaman Edit)
  const [formData, setFormData] = useState({ ...gymSettings });
  const [savingSettings, setSavingSettings] = useState(false);

  // State Manajemen Member
  const [memberSearch, setMemberSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'Aktif' | 'Belum Aktif' | 'Kadaluarsa'
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  // Modal Detail Member: tampilkan Read-Only dulu ('view'), baru klik tombol untuk Edit ('edit')
  const [selectedMemberModalMode, setSelectedMemberModalMode] = useState(null); // null | 'view' | 'edit'
  const [editingMember, setEditingMember] = useState(null);
  const [savingMember, setSavingMember] = useState(false);

  // Form Tambah Member Baru
  const [newMemberForm, setNewMemberForm] = useState(() => ({
    name: '',
    email: '',
    phone: '',
    planId: 'bulanan',
    status: 'Aktif',
    validUntilDate: computeDefaultValidUntilIso('bulanan'),
    goal: 'general_fitness'
  }));

  // State Meja Kasir Presensi
  const [selectedMemberForCheckIn, setSelectedMemberForCheckIn] = useState('');
  const [cashierNotes, setCashierNotes] = useState('Presensi Kasir Pintu Masuk');
  const [checkInFilterDate, setCheckInFilterDate] = useState('ALL'); // 'ALL' | 'TODAY'

  // State Terminal Scanner QR Kasir (Komputer Admin Stay-On Camera)
  const [scannerQuery, setScannerQuery] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const terminalMonitorRef = useRef(null);
  const scanResetTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scanResetTimerRef.current) clearTimeout(scanResetTimerRef.current);
    };
  }, []);

  const showTimedScanResult = useCallback((resultObj) => {
    setScanResult(resultObj);
    if (scanResetTimerRef.current) clearTimeout(scanResetTimerRef.current);
    scanResetTimerRef.current = setTimeout(() => {
      setScanResult(null);
      scanResetTimerRef.current = null;
    }, 6500);
  }, []);

  // State Token Booth Kasir Dinamis HMAC 60 Detik
  const [boothToken, setBoothToken] = useState('');
  const [boothCountdown, setBoothCountdown] = useState(60);
  const [todayStr] = useState(() =>
    new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  );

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

  // Sinkronisasi penuh dari Backend Database MySQL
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

      const todayLabel = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
      const activeCount = memberList.filter((m) => m.status === 'Aktif').length;
      const unpaidCount = memberList.filter((m) => m.status === 'Belum Aktif').length;
      const expiredCount = memberList.filter((m) => m.status === 'Kadaluarsa').length;
      const todayCheckInCount = checkInList.filter((c) => c.date === todayLabel).length;
      const nextStats = {
        totalMembers: memberList.length,
        activeMembers: activeCount,
        unpaidMembers: unpaidCount,
        expiredMembers: expiredCount,
        todayCheckInsCount: todayCheckInCount,
        totalCheckInsCount: checkInList.length
      };
      setAdminStats(nextStats);
      onStatsChange?.({
        totalMembers: nextStats.totalMembers,
        todayCheckInsCount: nextStats.todayCheckInsCount
      });
    } catch {
      const s = mockDataService.getGymSettings();
      setGymSettings(s);
      setFormData({ ...s });
      const mList = mockDataService.getMembers();
      const cList = mockDataService.getCheckIns();
      setMembers(mList);
      setCheckIns(cList);
      const fallbackStats = mockDataService.getAdminStats();
      setAdminStats(fallbackStats);
      onStatsChange?.({
        totalMembers: mList.length,
        todayCheckInsCount: fallbackStats?.todayCheckInsCount || 0
      });
    }
  }, [onStatsChange]);

  useEffect(() => {
    let active = true;
    const initLoad = async () => {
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

        const todayLabel = new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
        const activeCount = memberList.filter((m) => m.status === 'Aktif').length;
        const unpaidCount = memberList.filter((m) => m.status === 'Belum Aktif').length;
        const expiredCount = memberList.filter((m) => m.status === 'Kadaluarsa').length;
        const todayCheckInCount = checkInList.filter((c) => c.date === todayLabel).length;
        const nextStats = {
          totalMembers: memberList.length,
          activeMembers: activeCount,
          unpaidMembers: unpaidCount,
          expiredMembers: expiredCount,
          todayCheckInsCount: todayCheckInCount,
          totalCheckInsCount: checkInList.length
        };
        setAdminStats(nextStats);
        onStatsChange?.({
          totalMembers: nextStats.totalMembers,
          todayCheckInsCount: nextStats.todayCheckInsCount
        });
      } catch {
        if (!active) return;
        const s = mockDataService.getGymSettings();
        setGymSettings(s);
        setFormData({ ...s });
        const mList = mockDataService.getMembers();
        const cList = mockDataService.getCheckIns();
        setMembers(mList);
        setCheckIns(cList);
        const fallbackStats = mockDataService.getAdminStats();
        setAdminStats(fallbackStats);
        onStatsChange?.({
          totalMembers: mList.length,
          todayCheckInsCount: fallbackStats?.todayCheckInsCount || 0
        });
      }
    };
    initLoad();
    return () => {
      active = false;
    };
  }, [onStatsChange]);

  const resolveDynamicPlanName = (planId) => {
    if (planId === 'per_visit') return gymSettings.planPerVisitName || 'Per-Visit (Harian Flex)';
    if (planId === 'tahunan') return gymSettings.planAnnualName || 'Paket Tahunan (Annual Pass)';
    if (planId === 'none' || planId === 'belum_aktif') return 'Belum Memiliki Paket';
    return gymSettings.planMonthlyName || 'Paket Bulanan (Monthly Pass)';
  };

  // Buka Halaman Edit Operasional / Konten & Harga dengan data terbaru
  const openEditOperational = () => {
    setFormData({ ...gymSettings });
    setEditScreen('settings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditCms = (section = 'pricing') => {
    setFormData({ ...gymSettings });
    setCmsEditSection(section);
    setEditScreen('landing_cms');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handler Simpan Pengaturan Operasional, Konten Beranda, Harga, & Dashboard Member
  const handleSaveGymSettings = async (e) => {
    e?.preventDefault();
    setSavingSettings(true);
    try {
      await apiService.updateGymSettings(formData);
      await refreshAll();
      await onSettingsUpdated?.();
      setEditScreen(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast?.('Perubahan tersimpan ke database & langsung terhubung ke Beranda, Member, dan Midtrans!');
    } catch (err) {
      showToast?.(err?.message || 'Gagal menyimpan pengaturan ke server.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Handler Tambah Member Baru
  const handleCreateMember = async (e) => {
    e.preventDefault();
    if (!newMemberForm.name.trim()) {
      alert('Nama member wajib diisi.');
      return;
    }

    setSavingMember(true);
    try {
      const isUnpaid = newMemberForm.status === 'Belum Aktif' || newMemberForm.planId === 'none';
      const planName = isUnpaid ? 'Belum Memiliki Paket' : resolveDynamicPlanName(newMemberForm.planId);

      await apiService.addMember({
        name: newMemberForm.name.trim(),
        email: newMemberForm.email.trim(),
        phone: newMemberForm.phone.trim(),
        planId: isUnpaid ? 'none' : newMemberForm.planId,
        planName,
        status: newMemberForm.status,
        validUntilDate: isUnpaid ? null : newMemberForm.validUntilDate,
        goal: newMemberForm.goal
      });

      setIsAddModalOpen(false);
      setNewMemberForm({
        name: '',
        email: '',
        phone: '',
        planId: 'bulanan',
        status: 'Aktif',
        validUntilDate: computeDefaultValidUntilIso('bulanan'),
        goal: 'general_fitness'
      });
      await refreshAll();
      await onSettingsUpdated?.();
      showToast?.('Member baru berhasil didaftarkan ke database MySQL!');
    } catch (err) {
      alert(err?.message || 'Gagal menambahkan member baru.');
    } finally {
      setSavingMember(false);
    }
  };

  // Buka Modal Detail Member (Tampil Read-Only Dulu)
  const openMemberDetail = (member, mode = 'view') => {
    const inferredPlanId =
      member.status === 'Belum Aktif'
        ? 'none'
        : member.planId === 'per_visit' || member.planId === 'harian'
        ? 'per_visit'
        : member.planId === 'tahunan' || member.planId === 'annual'
        ? 'tahunan'
        : 'bulanan';

    setEditingMember({
      ...member,
      phone: member.phone === '-' ? '' : (member.phone || ''),
      planId: inferredPlanId,
      planName: member.planName || resolveDynamicPlanName(inferredPlanId),
      validUntilDate: member.validUntilIso || computeDefaultValidUntilIso(inferredPlanId)
    });
    setSelectedMemberModalMode(mode);
  };

  // Handler Update Member (Nama, Email, WA, Paket, Status, Tanggal Masa Berlaku)
  const handleUpdateMemberSubmit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;

    setSavingMember(true);
    try {
      const isUnpaid = editingMember.status === 'Belum Aktif' || editingMember.planId === 'none';
      await apiService.updateMember(editingMember.id, {
        name: editingMember.name,
        email: editingMember.email,
        phone: editingMember.phone,
        planId: isUnpaid ? 'none' : editingMember.planId,
        planName: isUnpaid ? 'Belum Memiliki Paket' : editingMember.planName,
        status: editingMember.status,
        validUntilDate: isUnpaid ? null : editingMember.validUntilDate
      });

      setSelectedMemberModalMode(null);
      setEditingMember(null);
      await refreshAll();
      await onSettingsUpdated?.();
      showToast?.('Data member berhasil diperbarui & tersinkron ke Portal Member dan Scanner Kasir!');
    } catch (err) {
      alert(err?.message || 'Gagal memperbarui data member.');
    } finally {
      setSavingMember(false);
    }
  };

  // Handler Hapus Member
  const handleDeleteMember = async (id, name) => {
    if (window.confirm(`Hapus member "${name}" beserta riwayat keanggotaannya dari database gym?`)) {
      try {
        await apiService.deleteMember(id);
        if (editingMember?.id === id) {
          setSelectedMemberModalMode(null);
          setEditingMember(null);
        }
        await refreshAll();
        await onSettingsUpdated?.();
        showToast?.(`Member "${name}" telah dihapus dari database.`);
      } catch (err) {
        alert(err?.message || 'Gagal menghapus member.');
      }
    }
  };

  // Handler Hapus Log Presensi Kasir
  const handleDeleteCheckInLog = async (checkInId, memberName) => {
    if (!window.confirm(`Hapus rekaman presensi "${memberName || 'Member'}" ini dari database?`)) return;
    try {
      await apiService.adminDeleteCheckIn(checkInId);
      await refreshAll();
      await onSettingsUpdated?.();
      showToast?.('Rekaman log presensi berhasil dihapus & disinkronkan.');
    } catch (err) {
      alert(err?.message || 'Gagal menghapus log presensi.');
    }
  };

  // Handler Terminal Scanner QR Kasir — Verifikasi langsung ke Database MySQL via POST /api/checkins/admin-scan
  const handleTerminalScan = async (queryInput) => {
    const isManual = !queryInput;
    const raw = String(queryInput || scannerQuery || '').trim();
    if (!raw) {
      alert('Scan QR Code member di kamera atau masukkan ID Member terlebih dahulu.');
      return;
    }

    setIsScanning(true);

    const now = new Date();
    const fallbackTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')} WIB`;

    try {
      const res = await apiService.adminScanQrCheckIn(
        raw,
        isManual ? 'Presensi Input Manual Kasir' : 'Presensi Kamera QR Kasir Pintu Masuk',
        { manual: isManual }
      );
      const scanStatus = res?.scanStatus || (res?.ok ? 'ACTIVE' : 'NOT_FOUND');
      const timeStr = res?.verifiedAt || fallbackTime;

      if (scanStatus === 'ACTIVE') {
        playTerminalBeep('success');
        showTimedScanResult({
          status: 'SUCCESS',
          scannedCode: res.scannedCode,
          databaseSource: res.databaseSource,
          message: res.message,
          member: res.member,
          membership: res.membership,
          time: timeStr
        });
        await refreshAll();
        await onSettingsUpdated?.();
        showToast?.(
          `✅ ${res.member?.name || 'Member'} terverifikasi aktif (${res.membership?.durationLabel || 'Aktif'})!`
        );
      } else if (scanStatus === 'DUPLICATE') {
        playTerminalBeep('error');
        showTimedScanResult({
          status: 'DUPLICATE',
          scannedCode: res.scannedCode,
          databaseSource: res.databaseSource,
          message: res.message,
          member: res.member,
          membership: res.membership,
          todayCheckInTime: res.todayCheckInTime,
          time: timeStr
        });
      } else if (scanStatus === 'EXPIRED') {
        playTerminalBeep('error');
        showTimedScanResult({
          status: 'EXPIRED',
          scannedCode: res.scannedCode,
          databaseSource: res.databaseSource,
          message: res.message,
          tip: res.tip,
          member: res.member,
          membership: res.membership,
          time: timeStr
        });
      } else if (scanStatus === 'UNPAID') {
        playTerminalBeep('error');
        showTimedScanResult({
          status: 'UNPAID',
          scannedCode: res.scannedCode,
          databaseSource: res.databaseSource,
          message: res.message,
          tip: res.tip,
          member: res.member,
          membership: res.membership,
          time: timeStr
        });
      } else {
        playTerminalBeep('error');
        showTimedScanResult({
          status: 'NOT_FOUND',
          title:
            scanStatus === 'QR_INVALID'
              ? 'QR Kedaluwarsa atau Tidak Valid'
              : 'Kode QR / ID Member Tidak Ditemukan di Database',
          badgeLabel: scanStatus === 'QR_INVALID' ? 'AKSES DITOLAK • QR TIDAK VALID' : undefined,
          scannedCode: res?.scannedCode || (raw.includes('|') ? raw.split('|')[0].trim() : raw),
          databaseSource: res?.databaseSource,
          message: res?.message || `Tidak ada data member di database yang cocok dengan kode QR "${raw}".`,
          time: timeStr
        });
      }
    } catch (err) {
      playTerminalBeep('error');
      showTimedScanResult({
        status: 'SERVER_ERROR',
        title: 'Gagal Menghubungi Database Server',
        scannedCode: raw.includes('|') ? raw.split('|')[0].trim() : raw,
        message: err?.message || 'Koneksi ke server database gagal. Pastikan backend Express & MySQL aktif.',
        time: fallbackTime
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
      await onSettingsUpdated?.();
      showToast?.('Presensi member berhasil dicatat oleh Kasir ke database!');
    } catch (err) {
      alert(err.message);
    }
  };

  // Filter daftar member
  const filteredMembers = members.filter((m) => {
    const q = memberSearch.toLowerCase();
    const matchesSearch =
      m.name?.toLowerCase().includes(q) ||
      m.memberId?.toLowerCase().includes(q) ||
      m.email?.toLowerCase().includes(q) ||
      m.phone?.toLowerCase().includes(q);

    if (statusFilter === 'ALL') return matchesSearch;
    return matchesSearch && m.status === statusFilter;
  });

  // Filter checkin
  const filteredCheckIns = checkIns.filter((c) => {
    if (checkInFilterDate === 'TODAY') {
      return c.date === todayStr;
    }
    return true;
  });

  const occupancyPct = Math.min(
    100,
    Math.round(((Number(gymSettings.currentOccupancy) || 0) / (Number(gymSettings.maxCapacity) || 75)) * 100)
  );

  const crowdStatusLabelMap = {
    pagi: 'Pagi (07.30–11.00)',
    siang: 'Siang (11.00–15.30)',
    sore: 'Sore / Peak (16.00–19.30)',
    malam: 'Malam (19.30–21.30)'
  };

  const renderMemberStatusPill = (status) => {
    if (status === 'Aktif') {
      return 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25';
    }
    if (status === 'Belum Aktif') {
      return 'bg-amber-400/12 text-amber-300 border-amber-400/30';
    }
    return 'bg-rose-500/12 text-rose-400 border-rose-500/25';
  };

  return (
    <div className="space-y-5 pb-8">
      {/* ============================================================== */}
      {/* 1. HEADER UTAMA PANEL PENGELOLA & KASIR (TANPA TAB KOTAK ATAS) */}
      {/* ============================================================== */}
      <section className="relative overflow-hidden rounded-3xl p-5 sm:p-6 md:p-8 border border-white/12 shadow-2xl animate-fade-up">
        <div className="absolute inset-0 z-0 pointer-events-none select-none">
          <img
            src="/gym-hero-banner.jpg"
            alt="Admin Panel Trisis Gym"
            className="w-full h-full object-cover object-[center_28%] brightness-[0.42] contrast-[1.08]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07080C]/92 via-[#07080C]/75 to-[#07080C]/50" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#07080C] via-transparent to-transparent" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-neutral-950/75 backdrop-blur-md border border-amber-400/30 text-[11px] font-bold text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Otorisasi Admin &amp; Kasir Trisis Gym</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md">
              Panel Pengelola &amp; Kasir
            </h1>
            <p className="text-xs sm:text-sm text-zinc-200 font-medium">
              Seluruh perubahan langsung tersinkron ke Database MySQL, Beranda Utama, Portal Member &amp; Midtrans.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={onSwitchToMemberView}
              className="min-h-[40px] py-2 px-4 rounded-full bg-neutral-950/80 hover:bg-neutral-900 backdrop-blur-md text-zinc-100 hover:text-amber-300 border border-white/15 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span>Lihat Beranda Publik</span>
              <ChevronRight className="w-4 h-4 text-amber-400" />
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Keluar dari Akun Admin"
                className="min-h-[40px] py-2 px-4 rounded-full bg-neutral-950/80 hover:bg-rose-500/20 backdrop-blur-md text-rose-400 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>Keluar</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Kartu Ringkasan Cepat (Bisa diklik untuk loncat antar seksi) */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mt-5 pt-5 border-t border-white/10">
          <div
            onClick={() => (!controlledTab ? setInternalTab('settings') : null)}
            className="rounded-2xl bg-neutral-950/75 backdrop-blur-xl border border-white/12 p-3.5"
          >
            <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
              <span>Status Gym</span>
              <span className={`w-2 h-2 rounded-full ${gymSettings.isOpen ? 'bg-emerald-400 status-dot-live' : 'bg-rose-500'}`} />
            </div>
            <p className={`text-xs sm:text-sm font-black ${gymSettings.isOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
              {gymSettings.isOpen ? 'BUKA OPERASIONAL' : 'TUTUP SEMENTARA'}
            </p>
          </div>

          <div className="rounded-2xl bg-neutral-950/75 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
              <span>Okupansi Live</span>
              <Users className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-xs sm:text-sm font-black text-white">
              {gymSettings.currentOccupancy}{' '}
              <span className="text-[11px] font-normal text-zinc-400">/ {gymSettings.maxCapacity} Org ({occupancyPct}%)</span>
            </p>
          </div>

          <div className="rounded-2xl bg-neutral-950/75 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
              <span>Database Member</span>
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-xs sm:text-sm font-black text-white">
              {adminStats.totalMembers}{' '}
              <span className="text-[11px] font-normal text-emerald-400">({adminStats.activeMembers} Aktif)</span>
            </p>
          </div>

          <div className="rounded-2xl bg-neutral-950/75 backdrop-blur-xl border border-white/12 p-3.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
              <span>Presensi Hari Ini</span>
              <CalendarCheck className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-xs sm:text-sm font-black text-amber-400">
              {adminStats.todayCheckInsCount}{' '}
              <span className="text-[11px] font-normal text-zinc-400">Hadir ({adminStats.totalCheckInsCount || checkIns.length} Total)</span>
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 2. MENU FOOTER 1: OPERASIONAL GYM (READ-ONLY DULU -> KLIK EDIT) */}
      {/* ============================================================== */}
      {activeAdminTab === 'settings' && editScreen !== 'settings' && (
        <div className="space-y-4 animate-fade-up">
          {/* Bar Judul & Tombol Utama Menuju Halaman Edit Operasional */}
          <section className="card-luxury rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-amber-400/25">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                Ringkasan Operasional Aktif
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Status Operasional, Okupansi &amp; Siaran Pengumuman
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Menampilkan data live yang sedang tayang di Beranda Utama &amp; Dashboard seluruh Member.
              </p>
            </div>

            <button
              type="button"
              onClick={openEditOperational}
              className="min-h-[42px] px-4 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Operasional</span>
            </button>
          </section>

          {/* Kartu Read-Only 1: Siaran Pengumuman Live */}
          <section className="card-luxury rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Siaran Pengumuman Live
                  </h3>
                  <p className="text-[11px] text-zinc-400">Tampil di Hero Beranda &amp; Banner Dashboard Member</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                    gymSettings.announcementActive
                      ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30'
                      : 'bg-zinc-800 text-zinc-400 border-white/10'
                  }`}
                >
                  {gymSettings.announcementActive ? '● SIARAN AKTIF' : '○ NONAKTIF'}
                </span>
                <button
                  type="button"
                  onClick={openEditOperational}
                  className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Ubah</span>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-white/[0.06] text-xs text-zinc-200 leading-relaxed">
              {gymSettings.announcementText || 'Belum ada teks pengumuman yang diatur.'}
            </div>
          </section>

          <PromoNotificationCard />

          {/* Kartu Read-Only 2: Status Buka, Jam Operasional, Pelatih & Kapasitas */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Jadwal Buka, Pelatih &amp; Kapasitas Pengunjung
                  </h3>
                  <p className="text-[11px] text-zinc-400">Terhubung ke indikator status Beranda, Lokasi &amp; Sapaan Member</p>
                </div>
              </div>

              <button
                type="button"
                onClick={openEditOperational}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Status Pintu Gym</span>
                <strong className={`font-extrabold block mt-0.5 ${gymSettings.isOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {gymSettings.isOpen ? 'Buka Operasional' : 'Tutup Sementara'}
                </strong>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Jam Operasional Harian</span>
                <strong className="text-white font-bold block mt-0.5">{gymSettings.openingHours || '-'}</strong>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Sesi Jam Aktif Default</span>
                <strong className="text-amber-300 font-bold block mt-0.5">
                  {crowdStatusLabelMap[gymSettings.currentCrowdStatus] || 'Sore / Peak'}
                </strong>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06]">
                <span className="text-[10px] text-zinc-400 block">Pelatih / Staff Bertugas</span>
                <strong className="text-white font-bold block mt-0.5 truncate" title={gymSettings.trainerOnDuty}>
                  {gymSettings.trainerOnDuty || '-'}
                </strong>
              </div>
            </div>

            {/* Visual Bar Okupansi */}
            <div className="p-4 rounded-2xl bg-zinc-950/75 border border-white/[0.07] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300 font-semibold">
                  Kepadatan Ruangan Saat Ini:{' '}
                  <strong className="text-white">
                    {gymSettings.currentOccupancy} dari {gymSettings.maxCapacity} Orang
                  </strong>
                </span>
                <span className="text-amber-300 font-extrabold">{occupancyPct}% Terisi</span>
              </div>
              <div className="w-full h-2.5 bg-zinc-900 rounded-full overflow-hidden border border-white/[0.05]">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* Kartu Read-Only 3: Panduan Kepadatan 4 Slot Waktu */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div>
                <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                  Panduan Kepadatan 4 Slot Waktu (Widget Beranda)
                </h3>
                <p className="text-[11px] text-zinc-400">Estimasi keramaian Pagi, Siang, Sore, dan Malam di halaman publik</p>
              </div>
              <button
                type="button"
                onClick={openEditOperational}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {CROWD_SLOT_META.map((slot) => {
                const pct = Number(gymSettings[`crowd${slot.key}Percent`] ?? 40);
                const label = gymSettings[`crowd${slot.key}Label`] || '-';
                const timeRange = gymSettings[`crowd${slot.key}Time`] || slot.defaultTime;
                const note = gymSettings[`crowd${slot.key}Note`] || '-';
                const isDefaultActive = gymSettings.currentCrowdStatus === slot.id;
                return (
                  <div
                    key={slot.key}
                    className={`p-3.5 rounded-2xl border space-y-2 ${
                      isDefaultActive
                        ? 'bg-amber-400/[0.07] border-amber-400/35'
                        : 'bg-zinc-950/65 border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-white font-bold">{slot.title}</strong>
                      <span className="text-amber-400 font-black">{pct}%</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400 block">{timeRange}</span>
                    <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="inline-block text-[11px] font-bold text-amber-300">{label}</span>
                    <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-3">{note}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2B. HALAMAN EDIT PENGATURAN OPERASIONAL (SAAT KLIK TOMBOL EDIT) */}
      {/* ============================================================== */}
      {activeAdminTab === 'settings' && editScreen === 'settings' && (
        <form onSubmit={handleSaveGymSettings} className="space-y-5 animate-fade-up">
          {/* Top Bar Navigasi Kembali */}
          <div className="card-luxury rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-amber-400/35">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setEditScreen(null)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-zinc-100 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>Kembali</span>
              </button>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                  Mode Edit Operasional
                </span>
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  Edit Status Buka, Okupansi &amp; Siaran Pengumuman
                </h2>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[42px] px-5 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </div>

          {/* Form Siaran Pengumuman */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Siaran Pengumuman Live</h3>
                  <p className="text-xs text-zinc-400">Tampil di Beranda Utama dan di atas Dashboard seluruh Member</p>
                </div>
              </div>

              <label className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-zinc-900 border border-white/10 cursor-pointer">
                <span className="text-xs font-semibold text-zinc-200">Tampilkan Siaran:</span>
                <input
                  type="checkbox"
                  checked={Boolean(formData.announcementActive)}
                  onChange={(e) => setFormData({ ...formData, announcementActive: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">Teks Pengumuman</label>
              <textarea
                rows={2}
                value={formData.announcementText || ''}
                onChange={(e) => setFormData({ ...formData, announcementText: e.target.value })}
                placeholder="Contoh: Pemberitahuan: Sesi kelas Functional & HIIT hari Jumat pukul 16.30 WIB..."
                className="w-full bg-zinc-900/90 border border-white/10 rounded-2xl p-3.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Form Jam Operasional & Okupansi */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">Status Buka &amp; Pelatih Bertugas</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isOpen: !formData.isOpen })}
                  className={`min-h-[36px] py-1.5 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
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
                  Jam Buka Operasional (Beranda, Dashboard, Lokasi &amp; Paket)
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
                  Pelatih / Staff Bertugas Hari Ini (Sapaan Dashboard &amp; FAQ Beranda)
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

            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">Kontrol Okupansi Pengunjung Live</h3>
                </div>
                <span className="text-[11px] text-amber-300 font-bold bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
                  {Math.min(100, Math.round(((formData.currentOccupancy || 0) / (formData.maxCapacity || 75)) * 100))}% Terisi
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">Pengunjung Saat Ini</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          currentOccupancy: Math.max(0, (Number(formData.currentOccupancy) || 0) - 1)
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs cursor-pointer"
                    >
                      -1
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={(formData.maxCapacity || 75) * 2}
                      value={formData.currentOccupancy ?? 0}
                      onChange={(e) => setFormData({ ...formData, currentOccupancy: parseInt(e.target.value, 10) || 0 })}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-2 py-2 text-xs font-bold text-center text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          currentOccupancy: (Number(formData.currentOccupancy) || 0) + 1
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">Kapasitas Maksimal</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={formData.maxCapacity ?? 75}
                    onChange={(e) => setFormData({ ...formData, maxCapacity: parseInt(e.target.value, 10) || 75 })}
                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1.5">Tab Slot Jam Default di Beranda</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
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
                      className={`min-h-[38px] py-2 px-1 text-[11px] font-semibold rounded-xl border transition-all cursor-pointer ${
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

          {/* Form 4 Slot Waktu */}
          <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">Panduan Kepadatan 4 Slot Waktu (Beranda Utama)</h3>
              <p className="text-xs text-zinc-400">Sesuaikan jam, persentase rata-rata, label status, dan tips untuk setiap sesi</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              {CROWD_SLOT_META.map((slot) => {
                const pctField = `crowd${slot.key}Percent`;
                const timeField = `crowd${slot.key}Time`;
                const labelField = `crowd${slot.key}Label`;
                const noteField = `crowd${slot.key}Note`;
                return (
                  <div key={slot.key} className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <strong className="text-white">{slot.title}</strong>
                      <span className="text-amber-400 font-bold">{formData[pctField] ?? 40}%</span>
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">Rentang Jam</label>
                      <input
                        type="text"
                        value={formData[timeField] || slot.defaultTime}
                        onChange={(e) => setFormData({ ...formData, [timeField]: e.target.value })}
                        className="w-full bg-zinc-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200"
                      />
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

          {/* Bar Aksi Bawah */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setEditScreen(null)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 font-bold text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] px-6 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Operasional'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ============================================================== */}
      {/* 3. MENU FOOTER 2: KONTEN & HARGA (READ-ONLY DULU -> KLIK EDIT) */}
      {/* ============================================================== */}
      {activeAdminTab === 'landing_cms' && editScreen !== 'landing_cms' && (
        <div className="space-y-4 animate-fade-up">
          {/* Header Konten & Harga + Tombol Edit */}
          <section className="card-luxury rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-amber-400/25">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                Ringkasan Konten &amp; Harga Aktif
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Harga Paket, Konten Beranda, Kontak &amp; Tata Letak
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Terhubung langsung ke Beranda Utama, Kalkulator, Dashboard Member, Profil Member &amp; Midtrans Payment Gateway.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openEditCms('pricing')}
              className="min-h-[42px] px-4 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Konten &amp; Harga</span>
            </button>
          </section>

          {/* Kartu Read-Only A: Daftar Harga 3 Paket Membership */}
          <section className="card-luxury rounded-2xl p-5 space-y-4 border-amber-400/20">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Harga &amp; Paket Membership Aktif
                  </h3>
                  <p className="text-[11px] text-zinc-400">Sinkron ke Beranda, Dashboard Member, Tabel Benefit &amp; Tagihan Midtrans</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('pricing')}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Ubah Harga</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
              {[
                {
                  badge: 'Paket 1 • Harian (1 Hari)',
                  name: gymSettings.planPerVisitName || 'Per-Visit (Harian Flex)',
                  price: gymSettings.pricePerVisit ?? 25000,
                  desc: gymSettings.planPerVisitDesc,
                  highlight: false
                },
                {
                  badge: 'Paket 2 • Bulanan (30 Hari)',
                  name: gymSettings.planMonthlyName || 'Paket Bulanan (Monthly Pass)',
                  price: gymSettings.priceMonthly ?? 100000,
                  desc: gymSettings.planMonthlyDesc,
                  highlight: true
                },
                {
                  badge: 'Paket 3 • Tahunan (365 Hari)',
                  name: gymSettings.planAnnualName || 'Paket Tahunan (Annual Pass)',
                  price: gymSettings.priceAnnual ?? 1200000,
                  desc: gymSettings.planAnnualDesc,
                  highlight: false
                }
              ].map((pkg, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl border space-y-1.5 ${
                    pkg.highlight
                      ? 'bg-amber-400/[0.07] border-amber-400/35'
                      : 'bg-zinc-950/65 border-white/[0.06]'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                    {pkg.badge}
                  </span>
                  <strong className="text-sm font-extrabold text-white block">{pkg.name}</strong>
                  <p className="text-lg font-black text-amber-400">{formatRupiah(pkg.price)}</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed pt-1">{pkg.desc || '-'}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Kartu Read-Only B: Konten Hero, Statistik & Fasilitas Beranda */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Hero Beranda, Counter Statistik &amp; 3 Zona Fasilitas
                  </h3>
                  <p className="text-[11px] text-zinc-400">Teks utama dan metrik fasilitas pada halaman publik</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('hero')}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
              <div className="md:col-span-8 p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] space-y-1.5">
                <span className="text-[10px] font-bold text-amber-300 uppercase">{gymSettings.clubTagline}</span>
                <strong className="text-sm font-black text-white block">{gymSettings.heroTitle}</strong>
                <p className="text-[11px] text-zinc-300 leading-relaxed">{gymSettings.heroSubtitle}</p>
              </div>

              <div className="md:col-span-4 grid grid-cols-3 md:grid-cols-1 gap-2">
                <div className="p-2.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-center justify-between">
                  <span className="text-[10px] text-zinc-400">Unit Alat</span>
                  <strong className="text-white font-black">{gymSettings.equipmentCount ?? 50}+</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-center justify-between">
                  <span className="text-[10px] text-zinc-400">Rating</span>
                  <strong className="text-amber-400 font-black">★ {gymSettings.googleRating ?? 4.9}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-center justify-between">
                  <span className="text-[10px] text-zinc-400">Ulasan</span>
                  <strong className="text-white font-black">{gymSettings.googleReviewCount ?? 57}+</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-zinc-950/55 border border-white/[0.05] space-y-1">
                  <span className="text-[10px] font-bold text-amber-400 uppercase">Zona Fasilitas {idx}</span>
                  <strong className="text-white font-bold block">{gymSettings[`facility${idx}Title`] || '-'}</strong>
                  <p className="text-[11px] text-zinc-400 line-clamp-2">{gymSettings[`facility${idx}Desc`] || '-'}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Kartu Read-Only C: Kontak Resmi, Lokasi & Teks Portal Member */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Kontak Kasir, Alamat &amp; Teks Portal Member
                  </h3>
                  <p className="text-[11px] text-zinc-400">Tombol WhatsApp, Instagram, Lokasi, Sapaan Dashboard &amp; Profil Member</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('contact')}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-start gap-3">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-zinc-400 block">WhatsApp Kasir (Link WA Aktif)</span>
                  <strong className="text-white font-bold block mt-0.5">{gymSettings.whatsappNumber || '-'}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-zinc-400 block">Instagram Resmi</span>
                  <strong className="text-white font-bold block mt-0.5">{gymSettings.instagramHandle || '-'}</strong>
                </div>
              </div>

              <div className="sm:col-span-2 p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-start gap-3">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] text-zinc-400 block">Alamat Cabang Trisis Gym</span>
                  <strong className="text-zinc-200 font-semibold block mt-0.5">{gymSettings.addressText || '-'}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] space-y-1">
                <span className="text-[10px] text-zinc-400 block">Tips Coach di Dashboard Member</span>
                <p className="text-amber-300 font-medium leading-relaxed">{gymSettings.dashboardCoachTip || '-'}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/65 border border-white/[0.06] space-y-1">
                <span className="text-[10px] text-zinc-400 block">
                  Halaman Profil Member ({gymSettings.profileHeroTitle || 'Profil Member'})
                </span>
                <p className="text-zinc-200 font-medium leading-relaxed">{gymSettings.profileCoachNote || '-'}</p>
              </div>
            </div>
          </section>

          {/* Kartu Read-Only D: Visibilitas Komponen & Tata Letak */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Tata Letak &amp; Visibilitas Komponen
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Layout Hero:{' '}
                    <strong className="text-amber-300">
                      {(gymSettings.heroLayoutMode || 'centered') === 'left'
                        ? 'Rata Kiri Editorial'
                        : 'Tengah Sinematik'}
                    </strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('layout')}
                className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-amber-300 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Atur Layout</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
              {[...LANDING_VISIBILITY_ITEMS, ...MEMBER_VISIBILITY_ITEMS].map((item) => {
                const isVisible = gymSettings[item.key] !== false;
                return (
                  <div
                    key={item.key}
                    className="px-3 py-2 rounded-xl bg-zinc-950/65 border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <span className="text-[11px] text-zinc-300 truncate">{item.label}</span>
                    <span
                      className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                        isVisible
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-500 border border-white/10'
                      }`}
                    >
                      {isVisible ? 'TAMPIL' : 'OFF'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3B. HALAMAN EDIT KONTEN & HARGA (DENGAN 4 KATEGORI RAPI) */}
      {/* ============================================================== */}
      {activeAdminTab === 'landing_cms' && editScreen === 'landing_cms' && (
        <form onSubmit={handleSaveGymSettings} className="space-y-5 animate-fade-up">
          {/* Top Bar Navigasi Kembali & Simpan */}
          <div className="card-luxury rounded-2xl p-4 sm:p-5 space-y-4 border-amber-400/35">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditScreen(null)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-bold text-zinc-100 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 text-amber-400" />
                  <span>Kembali</span>
                </button>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400 block">
                    Mode Edit Konten &amp; Harga
                  </span>
                  <h2 className="text-sm sm:text-base font-extrabold text-white">
                    Edit Harga Paket, Konten Beranda &amp; Portal Member
                  </h2>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-[42px] px-5 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konten & Harga'}</span>
              </button>
            </div>

            {/* Sub-Kategori Edit (Seperti Kategori di Halaman Edit Profil Member) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-zinc-950/85 border border-white/10 text-xs font-bold">
              {[
                { id: 'pricing', label: 'Harga 3 Paket' },
                { id: 'hero', label: 'Hero & Fasilitas' },
                { id: 'contact', label: 'Kontak & Teks' },
                { id: 'layout', label: 'Layout & Tampil' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCmsEditSection(cat.id)}
                  className={`min-h-[38px] py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    cmsEditSection === cat.id
                      ? 'bg-amber-400 text-neutral-950 font-extrabold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* KATEGORI 1: HARGA & NAMA 3 PAKET */}
          {cmsEditSection === 'pricing' && (
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
              <div className="border-b border-white/[0.06] pb-3">
                <h3 className="text-sm md:text-base font-bold text-white">
                  Harga &amp; Nama 3 Paket Membership
                </h3>
                <p className="text-xs text-zinc-400">
                  Perubahan harga langsung berlaku di Beranda Utama, Kalkulator, Dashboard Member, Tabel Benefit &amp; Transaksi Midtrans Snap.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Paket 1 • Harian (1 Hari)
                  </span>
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
                      inputMode="numeric"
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
                      rows={3}
                      value={formData.planPerVisitDesc || ''}
                      onChange={(e) => setFormData({ ...formData, planPerVisitDesc: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-zinc-900/90 border border-amber-400/35 space-y-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                    Paket 2 • Bulanan (30 Hari • Populer)
                  </span>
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
                      inputMode="numeric"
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
                      rows={3}
                      value={formData.planMonthlyDesc || ''}
                      onChange={(e) => setFormData({ ...formData, planMonthlyDesc: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                    Paket 3 • Tahunan (365 Hari)
                  </span>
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
                      inputMode="numeric"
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
                      rows={3}
                      value={formData.planAnnualDesc || ''}
                      onChange={(e) => setFormData({ ...formData, planAnnualDesc: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* KATEGORI 2: HERO BERANDA, STATISTIK & FASILITAS */}
          {cmsEditSection === 'hero' && (
            <div className="space-y-5">
              <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-sm md:text-base font-bold text-white">
                    Konten Hero &amp; Counter Statistik Beranda Utama
                  </h3>
                  <p className="text-xs text-zinc-400">Judul utama, subjudul, dan angka statistik kepercayaan publik</p>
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1 text-xs">
                  <div className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07]">
                    <label className="block text-zinc-400 font-medium mb-1">Jumlah Unit Alat Beban (+)</label>
                    <input
                      type="number"
                      inputMode="numeric"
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
                      inputMode="decimal"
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
                      inputMode="numeric"
                      min={1}
                      value={formData.googleReviewCount ?? 57}
                      onChange={(e) => setFormData({ ...formData, googleReviewCount: Number(e.target.value) || 57 })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-black text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-sm md:text-base font-bold text-white">Seksi Fasilitas &amp; 3 Zona Latihan</h3>
                  <p className="text-xs text-zinc-400">Judul seksi fasilitas dan rincian kartu zona peralatan di Beranda</p>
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
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block">
                          {z.label}
                        </span>
                        <input
                          type="text"
                          value={formData[tKey] || ''}
                          onChange={(e) => setFormData({ ...formData, [tKey]: e.target.value })}
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                        />
                        <textarea
                          rows={3}
                          value={formData[dKey] || ''}
                          onChange={(e) => setFormData({ ...formData, [dKey]: e.target.value })}
                          className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* KATEGORI 3: KONTAK RESMI, LOKASI & TEKS PORTAL MEMBER */}
          {cmsEditSection === 'contact' && (
            <div className="space-y-5">
              <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-sm md:text-base font-bold text-white">
                    Kontak Resepsionis, Instagram &amp; Alamat Lokasi
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Otomatis memperbarui teks dan link klik tombol WhatsApp serta Instagram di Beranda &amp; Footer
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

              <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-sm md:text-base font-bold text-white">
                    Konten Teks di Dashboard Member &amp; Halaman Profil Member
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Tersinkron langsung ke sapaan Dashboard Member, Halaman Profil (`/profil`), dan Edit Profil (`/profil/edit`)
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
                    <label className="block font-semibold text-zinc-300 mb-1">Label Atas Halaman Profil Member</label>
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
            </div>
          )}

          {/* KATEGORI 4: TATA LETAK & VISIBILITAS KOMPONEN */}
          {cmsEditSection === 'layout' && (
            <div className="card-luxury rounded-3xl p-5 md:p-6 space-y-5 text-xs">
              <div className="border-b border-white/[0.06] pb-3">
                <h3 className="text-sm md:text-base font-bold text-white">
                  Pengaturan Tata Letak &amp; Komponen Tampil / Sembunyi
                </h3>
                <p className="text-xs text-zinc-400">
                  Kontrol komponen mana saja yang aktif di Beranda Utama, Dashboard Member, dan Halaman Profil Member
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                <strong className="text-white block">Gaya Tata Letak Hero Beranda Utama</strong>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'centered', label: 'Tengah Sinematik (Full Centered)' },
                    { id: 'left', label: 'Rata Kiri Editorial' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, heroLayoutMode: opt.id })}
                      className={`min-h-[40px] py-2.5 px-3.5 rounded-xl font-semibold border transition-all cursor-pointer ${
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

              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                <strong className="text-white block">Seksi di Halaman Beranda Utama (6 Komponen)</strong>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {LANDING_VISIBILITY_ITEMS.map((item) => {
                    const isOn = formData[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setFormData({ ...formData, [item.key]: !isOn })}
                        className={`min-h-[40px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                          isOn
                            ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300 font-semibold'
                            : 'bg-zinc-950 border-white/10 text-zinc-500'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span className="text-[10px] font-black">{isOn ? 'TAMPIL' : 'OFF'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                <strong className="text-white block">Widget di Dashboard &amp; Profil Member (5 Komponen)</strong>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {MEMBER_VISIBILITY_ITEMS.map((w) => {
                    const isOn = formData[w.key] !== false;
                    return (
                      <button
                        key={w.key}
                        type="button"
                        onClick={() => setFormData({ ...formData, [w.key]: !isOn })}
                        className={`min-h-[40px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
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
          )}

          {/* Bar Aksi Bawah */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setEditScreen(null)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 font-bold text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] px-6 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Menyimpan...' : 'Simpan Konten & Harga'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ============================================================== */}
      {/* 4. MENU FOOTER 3: DATA MEMBER (TAMPIL DETAIL -> KLIK EDIT) */}
      {/* ============================================================== */}
      {activeAdminTab === 'members' && (
        <div className="space-y-4 animate-fade-up">
          {/* Toolbar Search, Filter 4 Status & Tambah Member */}
          <div className="bg-[#111319] rounded-2xl p-4 md:p-5 border border-white/[0.08] space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama, ID member (TRISIS-...), email, atau WhatsApp..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="min-h-[42px] py-2.5 px-4 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Member</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-zinc-900/80 p-1 rounded-xl border border-white/[0.08]">
              {[
                { id: 'ALL', label: `Semua (${members.length})` },
                { id: 'Aktif', label: `Aktif (${adminStats.activeMembers || 0})` },
                { id: 'Belum Aktif', label: `Belum Aktif (${adminStats.unpaidMembers || 0})` },
                { id: 'Kadaluarsa', label: `Kadaluarsa (${adminStats.expiredMembers || 0})` }
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer text-center ${
                    statusFilter === st.id
                      ? 'bg-zinc-800 text-amber-400 border border-amber-400/30 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Daftar Member: Native Cards di Mobile (<768px) & Tabel Penuh di Desktop (>=768px) */}
          <div className="bg-[#111319] rounded-2xl border border-white/[0.08] overflow-hidden">
            <div className="p-4 md:p-5 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white">Daftar Anggota Trisis Gym (Database MySQL)</h2>
                <p className="text-xs text-zinc-400">
                  Klik member untuk melihat rincian profil lengkap sebelum mengedit status atau masa berlaku
                </p>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filteredMembers.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-zinc-500">
                  Tidak ada member yang cocok dengan filter pencarian.
                </div>
              ) : (
                filteredMembers.map((m) => (
                  <div key={m.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="text-sm font-bold text-white block truncate">{m.name}</strong>
                        <span className="text-[11px] font-mono text-amber-400 block mt-0.5">{m.memberId}</span>
                        <span className="text-[11px] text-zinc-400 block truncate">{m.email}</span>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${renderMemberStatusPill(
                          m.status
                        )}`}
                      >
                        {m.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-zinc-900/70 border border-white/[0.05] text-[11px]">
                      <div>
                        <span className="text-[10px] text-zinc-500 block">Paket</span>
                        <strong className="text-zinc-200 font-semibold truncate block">{m.planName || '-'}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-500 block">Berlaku</span>
                        <strong className="text-zinc-200 font-semibold truncate block">{m.validUntil || '-'}</strong>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-zinc-500 block">Hadir</span>
                        <strong className="text-amber-400 font-extrabold">{m.totalCheckIns || 0} sesi</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openMemberDetail(m, 'view')}
                        className="flex-1 min-h-[38px] py-2 px-3 rounded-xl bg-zinc-800/85 hover:bg-zinc-800 text-zinc-100 font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/[0.08] cursor-pointer active:scale-95"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-400" />
                        <span>Lihat Detail &amp; Kelola</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900/60 text-zinc-400 font-semibold uppercase tracking-wider text-[10px] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Member ID &amp; Identitas</th>
                    <th className="py-3 px-4">Kontak WA</th>
                    <th className="py-3 px-4">Paket Langganan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Masa Berlaku</th>
                    <th className="py-3 px-4 text-center">Hadir</th>
                    <th className="py-3 px-4 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-zinc-500">
                        Tidak ada member yang cocok dengan filter pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-zinc-800/25 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{m.name}</div>
                          <div className="text-[11px] text-amber-400 font-mono mt-0.5">{m.memberId}</div>
                          <div className="text-[10px] text-zinc-400">{m.email}</div>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300">{m.phone || '-'}</td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-zinc-200">{m.planName}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${renderMemberStatusPill(
                              m.status
                            )}`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300 font-medium">{m.validUntil}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="font-bold text-amber-400 text-sm">{m.totalCheckIns || 0}</span>
                          <span className="text-[10px] text-zinc-500 block">sesi</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openMemberDetail(m, 'view')}
                            className="px-3 py-1.5 rounded-xl bg-zinc-800/75 hover:bg-zinc-800 text-zinc-100 hover:text-amber-300 border border-white/[0.08] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5 text-amber-400" />
                            <span>Detail</span>
                          </button>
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

      {/* ============================================================== */}
      {/* 5. MENU FOOTER 4: KASIR & PRESENSI QR (TERHUBUNG KE DATABASE) */}
      {/* ============================================================== */}
      {activeAdminTab === 'attendance' && (
        <div className="space-y-4 animate-fade-up">
          {/* A. TERMINAL SCANNER KAMERA KASIR STAY-ON */}
          <div
            ref={terminalMonitorRef}
            className="bg-[#111319] rounded-2xl p-5 md:p-6 border border-amber-500/30 relative overflow-hidden"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center shrink-0">
                  <Scan className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm md:text-base font-bold text-white">
                      Monitor Kamera Kasir (Stay-On QR Scanner)
                    </h2>
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      KAMERA STAY ON
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Memindai QR dari HP member langsung ke database MySQL (profil, status aktif/kadaluarsa &amp; sisa hari).
                  </p>
                </div>
              </div>

              <div className="px-3.5 py-2 rounded-xl bg-zinc-900/90 border border-amber-400/30 flex items-center justify-between gap-3 max-w-full">
                <div className="min-w-0">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400 block">
                    Token Meja Kasir (HMAC 60 Detik)
                  </span>
                  <span className="text-xs font-mono font-bold text-white tracking-wider break-all block">
                    {boothToken || 'Memuat token...'}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-[10px] font-mono font-bold text-amber-300 shrink-0">
                  {boothCountdown}s
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-5">
                <AdminLiveCameraScanner
                  onDetect={(decodedText) => handleTerminalScan(decodedText)}
                  isBusy={isScanning}
                  autoStart={true}
                  fullscreenContainerRef={terminalMonitorRef}
                />
              </div>

              <div className="lg:col-span-7 space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleTerminalScan();
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <div className="relative flex-1">
                    <QrCode className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="text"
                      value={scannerQuery}
                      onChange={(e) => setScannerQuery(e.target.value)}
                      placeholder="Cadangan USB QR Scanner / ketik ID Member atau email..."
                      className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/80 border border-white/[0.08] rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400/80 font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isScanning}
                    className="min-h-[42px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-md"
                  >
                    <Scan className="w-4 h-4 text-neutral-950" />
                    <span>{isScanning ? 'Memverifikasi DB...' : 'Cek Database'}</span>
                  </button>
                </form>

                <div className="pt-1">
                  <AdminScanResultCard
                    key={scanResult?.scannedCode ? `${scanResult.scannedCode}-${scanResult.time}` : 'standby'}
                    scanResult={scanResult}
                    onReset={() => setScanResult(null)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* B. Verifikasi Presensi Manual Kasir */}
          <div className="bg-[#111319] rounded-2xl p-5 md:p-6 border border-white/[0.08]">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm md:text-base font-bold text-white">Verifikasi Presensi Manual Kasir</h3>
                <p className="text-xs text-zinc-400">
                  Gunakan jika member lupa membawa smartphone; otomatis tercatat di Riwayat Aktivitas akun member
                </p>
              </div>
            </div>

            <form onSubmit={handleCashierCheckIn} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Pilih Member</label>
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
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Catatan Kasir / Lokasi</label>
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
                  className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verifikasi Masuk Gym</span>
                </button>
              </div>
            </form>
          </div>

          {/* C. Rekap Log Check-In */}
          <div className="bg-[#111319] rounded-2xl border border-white/[0.08] overflow-hidden">
            <div className="p-4 md:p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Log Presensi Pintu Masuk / Turnstile</h3>
                <p className="text-xs text-zinc-400">Total {filteredCheckIns.length} rekaman presensi tersimpan di database</p>
              </div>

              <div className="flex items-center bg-zinc-900/80 p-1 rounded-xl border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCheckInFilterDate('ALL')}
                  className={`min-h-[34px] py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    checkInFilterDate === 'ALL'
                      ? 'bg-zinc-800 text-amber-400 border border-zinc-700/80 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Semua Riwayat
                </button>
                <button
                  type="button"
                  onClick={() => setCheckInFilterDate('TODAY')}
                  className={`min-h-[34px] py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    checkInFilterDate === 'TODAY'
                      ? 'bg-zinc-800 text-amber-400 border border-zinc-700/80 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Hari Ini ({todayStr})
                </button>
              </div>
            </div>

            {/* Mobile Log Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filteredCheckIns.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-zinc-500">
                  Belum ada rekaman presensi pada filter ini.
                </div>
              ) : (
                filteredCheckIns.map((chk) => (
                  <div key={chk.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="text-xs font-bold text-white block truncate">
                          {chk.memberName || 'Member Trisis Gym'}
                        </strong>
                        <span className="text-[11px] font-mono text-amber-400 block">{chk.memberId}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                            chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                              : 'bg-amber-400/10 text-amber-400 border-amber-400/20'
                          }`}
                        >
                          {chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR' ? '📷 Scan QR' : '📝 Manual'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCheckInLog(chk.id, chk.memberName)}
                          title="Hapus Log Presensi"
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/20 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span className="truncate">{chk.notes || chk.location}</span>
                      <span className="font-semibold text-zinc-200 shrink-0 ml-2">
                        {chk.time} • {chk.date}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Log Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900/60 text-zinc-400 font-semibold uppercase tracking-wider text-[10px] border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Waktu &amp; Tanggal</th>
                    <th className="py-3 px-4">Nama &amp; ID Member</th>
                    <th className="py-3 px-4">Metode Presensi</th>
                    <th className="py-3 px-4">Lokasi / Catatan</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {filteredCheckIns.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-zinc-500">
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
                          <div className="font-semibold text-white">{chk.memberName || 'Member Trisis Gym'}</div>
                          <div className="text-[10px] text-amber-400 font-mono">{chk.memberId}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                              chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR'
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                                : 'bg-amber-400/10 text-amber-400 border-amber-400/20'
                            }`}
                          >
                            {chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR'
                              ? '📷 Scan QR Kasir'
                              : '📝 Manual Kasir'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300">{chk.notes || chk.location}</td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteCheckInLog(chk.id, chk.memberName)}
                            title="Hapus rekaman presensi"
                            className="p-2 rounded-lg bg-zinc-800/60 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 border border-white/[0.05] cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* ============================================================== */}
      {/* 6. MODAL TAMBAH MEMBER BARU (SINKRON HARGA DINAMIS & TANGGAL) */}
      {/* ============================================================== */}
      {isAddModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-[#111319] border-t sm:border border-white/[0.08] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 modal-sheet-safe w-full sm:max-w-md max-h-(--sheet-max-h) overflow-y-auto shadow-2xl relative space-y-4">
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-zinc-800/60 hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 pb-2 border-b border-white/[0.08]">
              <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-white">Tambah Member Baru ke Database</h3>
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
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="andi@gmail.com"
                    value={newMemberForm.email}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                    className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">No. WhatsApp</label>
                  <input
                    type="tel"
                    placeholder="0812-3456-7890"
                    value={newMemberForm.phone}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                    className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 mb-1">Pilihan Paket Membership</label>
                <select
                  value={newMemberForm.planId}
                  onChange={(e) => {
                    const nextPlan = e.target.value;
                    setNewMemberForm({
                      ...newMemberForm,
                      planId: nextPlan,
                      status: nextPlan === 'none' ? 'Belum Aktif' : 'Aktif',
                      validUntilDate: nextPlan === 'none' ? '' : computeDefaultValidUntilIso(nextPlan)
                    });
                  }}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                >
                  <option value="bulanan">
                    {gymSettings.planMonthlyName || 'Paket Bulanan'} — {formatRupiah(gymSettings.priceMonthly ?? 100000)}
                  </option>
                  <option value="tahunan">
                    {gymSettings.planAnnualName || 'Paket Tahunan'} — {formatRupiah(gymSettings.priceAnnual ?? 1200000)}
                  </option>
                  <option value="per_visit">
                    {gymSettings.planPerVisitName || 'Per-Visit (Harian)'} — {formatRupiah(gymSettings.pricePerVisit ?? 25000)}
                  </option>
                  <option value="none">Belum Memilih Paket (Akun Baru / Belum Aktif)</option>
                </select>
              </div>

              {newMemberForm.planId !== 'none' && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 mb-1">Tanggal Berlaku Sampai</label>
                  <input
                    type="date"
                    value={newMemberForm.validUntilDate}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, validUntilDate: e.target.value })}
                    className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[40px] py-2 px-4 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="min-h-[40px] py-2 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {savingMember ? 'Menyimpan...' : 'Simpan Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. MODAL DETAIL MEMBER (READ-ONLY DULU -> KLIK EDIT DATA MEMBER) */}
      {/* ============================================================== */}
      {selectedMemberModalMode && editingMember && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedMemberModalMode(null);
              setEditingMember(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-[#111319] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 modal-sheet-safe w-full sm:max-w-lg max-h-(--sheet-max-h) overflow-y-auto shadow-2xl relative space-y-4">
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedMemberModalMode(null);
                setEditingMember(null);
              }}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-zinc-800/60 hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {selectedMemberModalMode === 'view' ? (
              /* ---- MODE TAMPIL DETAIL MEMBER (READ-ONLY) ---- */
              <>
                <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08] pr-8">
                  <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                    {String(editingMember.name || 'M')
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-extrabold text-white truncate">{editingMember.name}</h3>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${renderMemberStatusPill(
                          editingMember.status
                        )}`}
                      >
                        {editingMember.status}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-amber-400 block mt-0.5">{editingMember.memberId}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[10px] text-zinc-400 block">Alamat Email</span>
                      <strong className="text-white font-semibold block truncate">{editingMember.email || '-'}</strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06] flex items-start gap-2.5">
                    <Phone className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[10px] text-zinc-400 block">Nomor WhatsApp</span>
                      <strong className="text-white font-semibold block truncate">
                        {editingMember.phone || 'Belum diisi'}
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                    <span className="text-[10px] text-zinc-400 block">Paket Membership</span>
                    <strong className="text-amber-300 font-bold block mt-0.5">
                      {editingMember.planName || 'Belum Memiliki Paket'}
                    </strong>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                    <span className="text-[10px] text-zinc-400 block">Masa Berlaku Sampai</span>
                    <strong className="text-white font-bold block mt-0.5">{editingMember.validUntil || '-'}</strong>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                    <span className="text-[10px] text-zinc-400 block">Terdaftar Sejak</span>
                    <strong className="text-zinc-200 font-semibold block mt-0.5">
                      {editingMember.joinedDate || '-'}
                    </strong>
                  </div>

                  <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/[0.06]">
                    <span className="text-[10px] text-zinc-400 block">Total Presensi Masuk Gym</span>
                    <strong className="text-emerald-400 font-extrabold block mt-0.5">
                      {editingMember.totalCheckIns || 0} Sesi Kehadiran
                    </strong>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleDeleteMember(editingMember.id, editingMember.name)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Member</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMemberModalMode('edit')}
                    className="min-h-[42px] px-5 py-2.5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Data Member</span>
                  </button>
                </div>
              </>
            ) : (
              /* ---- MODE EDIT DATA MEMBER LENGKAP (SINKRON MYSQL) ---- */
              <>
                <div className="flex items-center gap-2.5 pb-3 border-b border-white/[0.08] pr-8">
                  <button
                    type="button"
                    onClick={() => setSelectedMemberModalMode('view')}
                    className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 cursor-pointer"
                    title="Kembali ke Detail Member"
                  >
                    <ArrowLeft className="w-4 h-4 text-amber-400" />
                  </button>
                  <div>
                    <h3 className="text-base font-extrabold text-white">Edit Data &amp; Paket Member</h3>
                    <span className="text-[11px] font-mono text-amber-400">{editingMember.memberId}</span>
                  </div>
                </div>

                <form onSubmit={handleUpdateMemberSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 mb-1">Nama Lengkap *</label>
                    <input
                      type="text"
                      required
                      value={editingMember.name}
                      onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                      className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 mb-1">Alamat Email *</label>
                      <input
                        type="email"
                        required
                        value={editingMember.email || ''}
                        onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 mb-1">Nomor WhatsApp</label>
                      <input
                        type="tel"
                        placeholder="0812xxxxxxxx"
                        value={editingMember.phone || ''}
                        onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 mb-1">Status Keanggotaan</label>
                      <select
                        value={editingMember.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value;
                          const fallbackPlan = editingMember.planId === 'none' ? 'bulanan' : editingMember.planId;
                          setEditingMember({
                            ...editingMember,
                            status: nextStatus,
                            planId: nextStatus === 'Belum Aktif' ? 'none' : fallbackPlan,
                            planName:
                              nextStatus === 'Belum Aktif'
                                ? 'Belum Memiliki Paket'
                                : editingMember.planId === 'none'
                                ? resolveDynamicPlanName(fallbackPlan)
                                : editingMember.planName,
                            validUntilDate:
                              nextStatus === 'Belum Aktif'
                                ? ''
                                : editingMember.validUntilDate || computeDefaultValidUntilIso(fallbackPlan)
                          });
                        }}
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                      >
                        <option value="Aktif">Aktif (Akses QR Diizinkan)</option>
                        <option value="Kadaluarsa">Kadaluarsa (Perlu Perpanjangan)</option>
                        <option value="Belum Aktif">Belum Aktif (Belum Bayar Paket)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-400 mb-1">Kategori Paket</label>
                      <select
                        value={editingMember.planId || 'bulanan'}
                        disabled={editingMember.status === 'Belum Aktif'}
                        onChange={(e) => {
                          const nextPlanId = e.target.value;
                          if (nextPlanId === 'none') {
                            setEditingMember({
                              ...editingMember,
                              planId: 'none',
                              status: 'Belum Aktif',
                              planName: 'Belum Memiliki Paket',
                              validUntilDate: ''
                            });
                            return;
                          }
                          setEditingMember({
                            ...editingMember,
                            planId: nextPlanId,
                            status: editingMember.status === 'Belum Aktif' ? 'Aktif' : editingMember.status,
                            planName: resolveDynamicPlanName(nextPlanId),
                            validUntilDate: computeDefaultValidUntilIso(nextPlanId)
                          });
                        }}
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80 disabled:opacity-50"
                      >
                        <option value="bulanan">
                          {gymSettings.planMonthlyName || 'Paket Bulanan'} ({formatRupiah(gymSettings.priceMonthly ?? 100000)})
                        </option>
                        <option value="tahunan">
                          {gymSettings.planAnnualName || 'Paket Tahunan'} ({formatRupiah(gymSettings.priceAnnual ?? 1200000)})
                        </option>
                        <option value="per_visit">
                          {gymSettings.planPerVisitName || 'Per-Visit'} ({formatRupiah(gymSettings.pricePerVisit ?? 25000)})
                        </option>
                        <option value="none">Belum Memiliki Paket</option>
                      </select>
                    </div>
                  </div>

                  {editingMember.status !== 'Belum Aktif' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-400 mb-1">Label Nama Paket</label>
                        <input
                          type="text"
                          value={editingMember.planName || ''}
                          onChange={(e) => setEditingMember({ ...editingMember, planName: e.target.value })}
                          className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-400 mb-1">Masa Berlaku Sampai</label>
                        <input
                          type="date"
                          value={editingMember.validUntilDate || ''}
                          onChange={(e) => setEditingMember({ ...editingMember, validUntilDate: e.target.value })}
                          className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400/80"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setSelectedMemberModalMode('view')}
                      className="min-h-[42px] py-2 px-4 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingMember}
                      className="min-h-[42px] py-2 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {savingMember ? 'Menyimpan...' : 'Simpan ke Database'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
