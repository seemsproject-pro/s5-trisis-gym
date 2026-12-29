import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Users,
  Clock,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  Save,
  Sparkles,
  X,
  QrCode,
  Scan,
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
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

const LANDING_VISIBILITY_ITEMS = [
  { key: 'showHeroStats', label: 'Bar 4 Statistik Hero' },
  { key: 'showPricingSection', label: 'Seksi Paket Harga' },
  { key: 'showFacilitySection', label: 'Seksi Bento Fasilitas' },
  { key: 'showLocationSection', label: 'Seksi Lokasi & Google Maps' }
];

const MEMBER_VISIBILITY_ITEMS = [
  { key: 'showMemberActivityRing', label: 'Progres Minggu Ini' },
  { key: 'showMemberDigitalPass', label: 'Status Paket & Kartu Member' },
  { key: 'showMemberWorkoutPreview', label: 'Latihan Hari Ini' },
  { key: 'showProfileBmiCard', label: 'BMI & Estimasi Tubuh di Profil' }
];

export default function AdminDashboardView({
  activeAdminTab = 'settings',
  onStatsChange,
  onSettingsUpdated,
  showToast
}) {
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

  // Buka Halaman Ubah operasional / Konten & Harga dengan data terbaru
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
      showToast?.('Perubahan tersimpan dan sudah tampil di web.');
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
      showToast?.('Member baru berhasil didaftarkan.');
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
      showToast?.('Data member tersimpan.');
    } catch (err) {
      alert(err?.message || 'Gagal memperbarui data member.');
    } finally {
      setSavingMember(false);
    }
  };

  // Handler Hapus Member
  const handleDeleteMember = async (id, name) => {
    if (window.confirm(`Hapus member "${name}" beserta riwayat keanggotaannya? Data ini tidak bisa dikembalikan.`)) {
      try {
        await apiService.deleteMember(id);
        if (editingMember?.id === id) {
          setSelectedMemberModalMode(null);
          setEditingMember(null);
        }
        await refreshAll();
        await onSettingsUpdated?.();
        showToast?.(`Member "${name}" sudah dihapus.`);
      } catch (err) {
        alert(err?.message || 'Gagal menghapus member.');
      }
    }
  };

  // Handler Hapus Log Presensi Kasir
  const handleDeleteCheckInLog = async (checkInId, memberName) => {
    if (!window.confirm(`Hapus catatan kehadiran "${memberName || 'Member'}" ini?`)) return;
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
          `${res.member?.name || 'Member'} terverifikasi aktif (${res.membership?.durationLabel || 'Aktif'})!`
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
              ? 'QR sudah tidak berlaku'
              : 'Member tidak ditemukan',
          badgeLabel: scanStatus === 'QR_INVALID' ? 'AKSES DITOLAK • QR TIDAK VALID' : undefined,
          scannedCode: res?.scannedCode || (raw.includes('|') ? raw.split('|')[0].trim() : raw),
          databaseSource: res?.databaseSource,
          message: res?.message || `Tidak ada member dengan kode "${raw}".`,
          time: timeStr
        });
      }
    } catch (err) {
      playTerminalBeep('error');
      showTimedScanResult({
        status: 'SERVER_ERROR',
        title: 'Gagal mengecek member',
        scannedCode: raw.includes('|') ? raw.split('|')[0].trim() : raw,
        message: err?.message || 'Server tidak bisa dihubungi. Cek koneksi internet, lalu coba lagi.',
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
      showToast?.('Kehadiran member tercatat.');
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
      <section className="space-y-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white px-1">Kelola gym</h1>
        <dl className="card-luxury rounded-2xl grid grid-cols-2 lg:grid-cols-4 gap-y-5 py-5">
          {[
            { label: 'Status gym', value: gymSettings.isOpen ? 'Buka' : 'Tutup', note: gymSettings.openingHours },
            { label: 'Pengunjung sekarang', value: gymSettings.currentOccupancy, note: `dari ${gymSettings.maxCapacity} orang (${occupancyPct}%)` },
            { label: 'Member', value: adminStats.totalMembers, note: `${adminStats.activeMembers} aktif` },
            { label: 'Hadir hari ini', value: adminStats.todayCheckInsCount, note: `${adminStats.totalCheckInsCount || checkIns.length} sejak awal` }
          ].map(({ label, value, note }) => (
            <div key={label} className="px-5 lg:border-l lg:border-white/[0.08] lg:first:border-l-0">
              <dt className="text-sm text-zinc-400">{label}</dt>
              <dd className="mt-0.5 text-2xl font-extrabold text-white">{value}</dd>
              <dd className="text-sm text-zinc-400">{note}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ============================================================== */}
      {/* 2. MENU FOOTER 1: OPERASIONAL GYM (READ-ONLY DULU -> KLIK EDIT) */}
      {/* ============================================================== */}
      {activeAdminTab === 'settings' && editScreen !== 'settings' && (
        <div className="space-y-4 animate-fade-up">
          {/* Bar Judul & Tombol Utama Menuju Halaman Ubah operasional */}
          <section className="px-1 pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">
                Operasional gym
              </h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Yang sedang dilihat pengunjung web dan member.
              </p>
            </div>

            <button
              type="button"
              onClick={openEditOperational}
              className="min-h-[42px] px-4 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Ubah operasional</span>
            </button>
          </section>

          {/* Kartu Read-Only 1: Siaran Pengumuman Live */}
          <section className="card-luxury rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Pengumuman
                  </h3>
                  <p className="text-xs text-zinc-400">Tampil di beranda member</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-sm font-semibold ${gymSettings.announcementActive ? 'text-emerald-400' : 'text-zinc-400'}`}>
                  {gymSettings.announcementActive ? 'Tampil' : 'Disembunyikan'}
                </span>
                <button
                  type="button"
                  onClick={openEditOperational}
                  className="min-h-[44px] px-2 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <span>Ubah</span>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.04] text-sm text-zinc-200 leading-relaxed">
              {gymSettings.announcementText || 'Belum ada teks pengumuman yang diatur.'}
            </div>
          </section>

          <PromoNotificationCard />

          {/* Kartu Read-Only 2: Status Buka, Jam Operasional, Pelatih & Kapasitas */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Jam buka dan kapasitas
                  </h3>
                  <p className="text-xs text-zinc-400">Tampil di halaman utama dan beranda member</p>
                </div>
              </div>

              <button
                type="button"
                onClick={openEditOperational}
                className="min-h-[44px] px-2 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
              >
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-white/[0.04]">
                <span className="text-xs text-zinc-400 block">Status Pintu Gym</span>
                <strong className={`font-extrabold block mt-0.5 ${gymSettings.isOpen ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {gymSettings.isOpen ? 'Buka Operasional' : 'Tutup Sementara'}
                </strong>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.04]">
                <span className="text-xs text-zinc-400 block">Jam Operasional Harian</span>
                <strong className="text-white font-bold block mt-0.5">{gymSettings.openingHours || '-'}</strong>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.04]">
                <span className="text-xs text-zinc-400 block">Pelatih / Staff Bertugas</span>
                <strong className="text-white font-bold block mt-0.5 truncate" title={gymSettings.trainerOnDuty}>
                  {gymSettings.trainerOnDuty || '-'}
                </strong>
              </div>
            </div>

            {/* Visual Bar Okupansi */}
            <div className="p-4 rounded-2xl bg-white/[0.04] space-y-2">
              <div className="flex items-center justify-between text-sm">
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
                  className="h-full bg-amber-400 rounded-full transition-all duration-500"
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>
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
          <div className="card-luxury rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setEditScreen(null)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-sm font-bold text-zinc-100 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>Kembali</span>
              </button>
              <div>
                <h2 className="text-lg font-bold text-white">
                  Edit Status Buka, Okupansi &amp; Siaran Pengumuman
                </h2>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[42px] px-5 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </div>

          {/* Form Siaran Pengumuman */}
          <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">Siaran Pengumuman Live</h3>
                  <p className="text-sm text-zinc-400">Tampil di bagian atas Dashboard seluruh Member</p>
                </div>
              </div>

              <label className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-zinc-900 border border-white/10 cursor-pointer">
                <span className="text-sm font-semibold text-zinc-200">Tampilkan Siaran:</span>
                <input
                  type="checkbox"
                  checked={Boolean(formData.announcementActive)}
                  onChange={(e) => setFormData({ ...formData, announcementActive: e.target.checked })}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
              </label>
            </div>

            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-1.5">Teks Pengumuman</label>
              <textarea
                rows={2}
                value={formData.announcementText || ''}
                onChange={(e) => setFormData({ ...formData, announcementText: e.target.value })}
                placeholder="Contoh: Pemberitahuan: Sesi kelas Functional & HIIT hari Jumat pukul 16.30 WIB..."
                className="w-full bg-zinc-900/90 border border-white/10 rounded-2xl p-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Form Jam Operasional & Okupansi */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <h3 className="text-base font-bold text-white">Status Buka &amp; Pelatih Bertugas</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isOpen: !formData.isOpen })}
                  className={`min-h-[36px] py-1.5 px-3.5 rounded-full text-sm font-bold cursor-pointer transition-all ${
                    formData.isOpen
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                  }`}
                >
                  {formData.isOpen ? '● GYM BUKA' : '○ GYM TUTUP'}
                </button>
              </div>

              <div>
                <label className="block text-sm font-semibold text-zinc-400 mb-1">
                  Jam Buka Operasional (Beranda, Dashboard, Lokasi &amp; Paket)
                </label>
                <input
                  type="text"
                  value={formData.openingHours || ''}
                  onChange={(e) => setFormData({ ...formData, openingHours: e.target.value })}
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-zinc-400 mb-1">
                  Pelatih / Staff Bertugas Hari Ini (FAQ di Beranda Utama)
                </label>
                <input
                  type="text"
                  value={formData.trainerOnDuty || ''}
                  onChange={(e) => setFormData({ ...formData, trainerOnDuty: e.target.value })}
                  placeholder="Nama pelatih bertugas..."
                  className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-amber-400" />
                  <h3 className="text-base font-bold text-white">Kontrol Okupansi Pengunjung Live</h3>
                </div>
                <span className="text-xs text-amber-300 font-bold bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 rounded-full">
                  {Math.min(100, Math.round(((formData.currentOccupancy || 0) / (formData.maxCapacity || 75)) * 100))}% Terisi
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-zinc-400 mb-1">Pengunjung Saat Ini</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          currentOccupancy: Math.max(0, (Number(formData.currentOccupancy) || 0) - 1)
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm cursor-pointer"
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
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-2 py-2 text-sm font-bold text-center text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          currentOccupancy: (Number(formData.currentOccupancy) || 0) + 1
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl btn-gold-luxury font-bold text-sm cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-400 mb-1">Kapasitas Maksimal</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={formData.maxCapacity ?? 75}
                    onChange={(e) => setFormData({ ...formData, maxCapacity: parseInt(e.target.value, 10) || 75 })}
                    className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bar Aksi Bawah */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setEditScreen(null)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 font-bold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] px-6 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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
          <section className="px-1 pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">
                Konten dan harga
              </h2>
              <p className="text-sm text-zinc-400 mt-0.5">
                Perubahan di sini langsung tampil di web dan halaman member.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openEditCms('pricing')}
              className="min-h-[42px] px-4 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Ubah konten dan harga</span>
            </button>
          </section>

          {/* Kartu Read-Only A: Daftar Harga 3 Paket Membership */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Harga paket
                  </h3>
                  <p className="text-xs text-zinc-400">Dipakai di web, halaman member, dan tagihan</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('pricing')}
                className="min-h-[44px] px-2 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
              >
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-sm">
              {[
                {
                  badge: '1 hari',
                  name: gymSettings.planPerVisitName || 'Per-Visit (Harian Flex)',
                  price: gymSettings.pricePerVisit ?? 25000,
                  desc: gymSettings.planPerVisitDesc,
                  highlight: false
                },
                {
                  badge: '30 hari',
                  name: gymSettings.planMonthlyName || 'Paket Bulanan (Monthly Pass)',
                  price: gymSettings.priceMonthly ?? 100000,
                  desc: gymSettings.planMonthlyDesc,
                  highlight: true
                },
                {
                  badge: '365 hari',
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
                  <span className="text-xs font-bold text-amber-300 block">
                    {pkg.badge}
                  </span>
                  <strong className="text-sm font-extrabold text-white block">{pkg.name}</strong>
                  <p className="text-lg font-extrabold text-amber-400">{formatRupiah(pkg.price)}</p>
                  <p className="text-xs text-zinc-400 leading-relaxed pt-1">{pkg.desc || '-'}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Kartu Read-Only B: Konten Hero, Statistik & Fasilitas Beranda */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Teks halaman utama
                  </h3>
                  <p className="text-xs text-zinc-400">Judul, angka, dan area latihan</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('hero')}
                className="min-h-[44px] px-2 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
              >
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-sm">
              <div className="md:col-span-8 p-3.5 rounded-xl bg-white/[0.04] space-y-1.5">
                <span className="text-xs font-bold text-amber-300">{gymSettings.clubTagline}</span>
                <strong className="text-sm font-extrabold text-white block">{gymSettings.heroTitle}</strong>
                <p className="text-xs text-zinc-300 leading-relaxed">{gymSettings.heroSubtitle}</p>
              </div>

              <div className="md:col-span-4 grid grid-cols-3 md:grid-cols-1 gap-2">
                <div className="p-2.5 rounded-xl bg-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-400">Unit Alat</span>
                  <strong className="text-white font-extrabold">{gymSettings.equipmentCount ?? 50}+</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-400">Rating</span>
                  <strong className="text-amber-400 font-extrabold">★ {gymSettings.googleRating ?? 4.9}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.04] flex items-center justify-between">
                  <span className="text-xs text-zinc-400">Ulasan</span>
                  <strong className="text-white font-extrabold">{gymSettings.googleReviewCount ?? 57}+</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-white/[0.04] space-y-1">
                  <span className="text-xs font-bold text-amber-400">Zona Fasilitas {idx}</span>
                  <strong className="text-white font-bold block">{gymSettings[`facility${idx}Title`] || '-'}</strong>
                  <p className="text-xs text-zinc-400 line-clamp-2">{gymSettings[`facility${idx}Desc`] || '-'}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Kartu Read-Only C: Kontak Resmi, Lokasi & Teks Portal Member */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Kontak dan alamat
                  </h3>
                  <p className="text-xs text-zinc-400">WhatsApp, Instagram, alamat, dan catatan pelatih</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('contact')}
                className="min-h-[44px] px-2 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
              >
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-white/[0.04] flex items-start gap-3">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs text-zinc-400 block">WhatsApp kasir</span>
                  <strong className="text-white font-bold block mt-0.5">{gymSettings.whatsappNumber || '-'}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.04] flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs text-zinc-400 block">Instagram Resmi</span>
                  <strong className="text-white font-bold block mt-0.5">{gymSettings.instagramHandle || '-'}</strong>
                </div>
              </div>

              <div className="sm:col-span-2 p-3.5 rounded-xl bg-white/[0.04] flex items-start gap-3">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs text-zinc-400 block">Alamat</span>
                  <strong className="text-zinc-200 font-semibold block mt-0.5">{gymSettings.addressText || '-'}</strong>
                </div>
              </div>

              <div className="sm:col-span-2 p-3.5 rounded-xl bg-white/[0.04] space-y-1">
                <span className="text-xs text-zinc-400 block">
                  Catatan pelatih di profil member
                </span>
                <p className="text-zinc-200 font-medium leading-relaxed">{gymSettings.profileCoachNote || '-'}</p>
              </div>
            </div>
          </section>

          {/* Kartu Read-Only D: Visibilitas Komponen & Tata Letak */}
          <section className="card-luxury rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Bagian yang ditampilkan
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Teks halaman utama:{' '}
                    <strong className="text-amber-300">
                      {(gymSettings.heroLayoutMode || 'centered') === 'left'
                        ? 'Rata kiri'
                        : 'Di tengah'}
                    </strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditCms('layout')}
                className="min-h-[44px] px-2 text-sm font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
              >
                <span>Ubah</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-sm">
              {[...LANDING_VISIBILITY_ITEMS, ...MEMBER_VISIBILITY_ITEMS].map((item) => {
                const isVisible = gymSettings[item.key] !== false;
                return (
                  <div
                    key={item.key}
                    className="px-3 py-2 rounded-xl bg-white/[0.04] flex items-center justify-between gap-2"
                  >
                    <span className="text-xs text-zinc-300 truncate">{item.label}</span>
                    <span
                      className={`text-xs shrink-0 ${isVisible ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}`}
                    >
                      {isVisible ? 'Tampil' : 'Disembunyikan'}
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
          <div className="card-luxury rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditScreen(null)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-sm font-bold text-zinc-100 flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 text-amber-400" />
                  <span>Kembali</span>
                </button>
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Ubah konten dan harga
                  </h2>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="min-h-[42px] px-5 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'Menyimpan...' : 'Simpan'}</span>
              </button>
            </div>

            {/* Sub-Kategori Edit (Seperti Kategori di Halaman Edit Profil Member) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl bg-white/[0.04] text-sm font-bold">
              {[
                { id: 'pricing', label: 'Harga paket' },
                { id: 'hero', label: 'Halaman utama' },
                { id: 'contact', label: 'Kontak' },
                { id: 'layout', label: 'Tampilan' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCmsEditSection(cat.id)}
                  className={`min-h-[38px] py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    cmsEditSection === cat.id
                      ? 'bg-amber-400 text-neutral-950 font-extrabold'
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
            <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
              <div className="border-b border-white/[0.06] pb-3">
                <h3 className="text-base font-bold text-white">
                  Harga dan nama paket
                </h3>
                <p className="text-sm text-zinc-400">
                  Berlaku langsung di web, halaman member, dan tagihan.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-3">
                  <span className="text-xs font-bold text-zinc-400 block">
                    1 hari
                  </span>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={formData.planPerVisitName || ''}
                      onChange={(e) => setFormData({ ...formData, planPerVisitName: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Harga (Rp)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1000}
                      step={1000}
                      value={formData.pricePerVisit ?? 25000}
                      onChange={(e) => setFormData({ ...formData, pricePerVisit: Number(e.target.value) || 25000 })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-amber-400 font-extrabold text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Deskripsi Singkat</label>
                    <textarea
                      rows={3}
                      value={formData.planPerVisitDesc || ''}
                      onChange={(e) => setFormData({ ...formData, planPerVisitDesc: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-zinc-900/90 border border-amber-400/35 space-y-3">
                  <span className="text-xs font-bold text-amber-400 block">
                    Paket 2 • Bulanan (30 Hari • Populer)
                  </span>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={formData.planMonthlyName || ''}
                      onChange={(e) => setFormData({ ...formData, planMonthlyName: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Harga (Rp)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1000}
                      step={5000}
                      value={formData.priceMonthly ?? 100000}
                      onChange={(e) => setFormData({ ...formData, priceMonthly: Number(e.target.value) || 100000 })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-amber-400 font-extrabold text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Deskripsi Singkat</label>
                    <textarea
                      rows={3}
                      value={formData.planMonthlyDesc || ''}
                      onChange={(e) => setFormData({ ...formData, planMonthlyDesc: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl p-2.5 text-zinc-300"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-3">
                  <span className="text-xs font-bold text-emerald-400 block">
                    365 hari
                  </span>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={formData.planAnnualName || ''}
                      onChange={(e) => setFormData({ ...formData, planAnnualName: e.target.value })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Harga (Rp)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={10000}
                      step={50000}
                      value={formData.priceAnnual ?? 1200000}
                      onChange={(e) => setFormData({ ...formData, priceAnnual: Number(e.target.value) || 1200000 })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-amber-400 font-extrabold text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-400 block mb-1">Deskripsi Singkat</label>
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
              <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-base font-bold text-white">
                    Judul dan angka di halaman utama
                  </h3>
                  <p className="text-sm text-zinc-400">Judul utama, subjudul, dan angka statistik kepercayaan publik</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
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
                    <label className="block font-semibold text-zinc-300 mb-1">Judul utama</label>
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1 text-sm">
                  <div className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07]">
                    <label className="block text-zinc-400 font-medium mb-1">Jumlah Unit Alat Beban (+)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={formData.equipmentCount ?? 50}
                      onChange={(e) => setFormData({ ...formData, equipmentCount: Number(e.target.value) || 50 })}
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-extrabold text-white"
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
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-extrabold text-amber-400"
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
                      className="w-full bg-zinc-950 border border-white/10 rounded-xl px-3 py-2 text-sm font-extrabold text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-base font-bold text-white">Seksi Fasilitas &amp; 3 Zona Latihan</h3>
                  <p className="text-sm text-zinc-400">Judul seksi fasilitas dan rincian kartu zona peralatan di Beranda</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-sm">
                  {[
                    { idx: 1, label: 'Zona Fasilitas 1 (Free Weights)' },
                    { idx: 2, label: 'Zona Fasilitas 2 (Bench & Power)' },
                    { idx: 3, label: 'Zona Fasilitas 3 (Mesin BRTW)' }
                  ].map((z) => {
                    const tKey = `facility${z.idx}Title`;
                    const dKey = `facility${z.idx}Desc`;
                    return (
                      <div key={z.idx} className="p-3.5 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2">
                        <span className="text-xs font-bold text-amber-400 block">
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
              <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-base font-bold text-white">
                    Kontak Resepsionis, Instagram &amp; Alamat Lokasi
                  </h3>
                  <p className="text-sm text-zinc-400">
                    Otomatis memperbarui teks dan link klik tombol WhatsApp serta Instagram di Beranda &amp; Footer
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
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

              <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-4">
                <div className="border-b border-white/[0.06] pb-3">
                  <h3 className="text-base font-bold text-white">
                    Konten Teks di Halaman Profil Member
                  </h3>
                  <p className="text-sm text-zinc-400">
                    Tersinkron langsung ke Halaman Profil (`/profil`), dan Edit Profil (`/profil/edit`)
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label className="block font-semibold text-zinc-300 mb-1">Catatan pelatih di profil member</label>
                    <input
                      type="text"
                      value={formData.profileCoachNote || ''}
                      onChange={(e) => setFormData({ ...formData, profileCoachNote: e.target.value })}
                      className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5 text-amber-300"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* KATEGORI 4: TATA LETAK & VISIBILITAS KOMPONEN */}
          {cmsEditSection === 'layout' && (
            <div className="card-luxury rounded-2xl p-5 md:p-6 space-y-5 text-sm">
              <div className="border-b border-white/[0.06] pb-3">
                <h3 className="text-base font-bold text-white">
                  Pengaturan Tata Letak &amp; Komponen Tampil / Sembunyi
                </h3>
                <p className="text-sm text-zinc-400">
                  Kontrol komponen mana saja yang aktif di Beranda Utama, Dashboard Member, dan Halaman Profil Member
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                <strong className="text-white block">Posisi teks di halaman utama</strong>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'centered', label: 'Di tengah (Full Centered)' },
                    { id: 'left', label: 'Rata kiri' }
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
                <strong className="text-white block">Seksi di Halaman Beranda Utama ({LANDING_VISIBILITY_ITEMS.length} Komponen)</strong>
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
                        <span className="text-xs font-extrabold">{isOn ? 'TAMPIL' : 'OFF'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-zinc-900/75 border border-white/[0.07] space-y-2.5">
                <strong className="text-white block">Widget di Dashboard &amp; Profil Member ({MEMBER_VISIBILITY_ITEMS.length} Komponen)</strong>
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
                        <span className="text-xs font-extrabold">{isOn ? 'TAMPIL' : 'SEMBUNYI'}</span>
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
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 font-bold text-sm cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] px-6 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Menyimpan...' : 'Simpan'}</span>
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
          <div className="card-luxury rounded-2xl p-4 md:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama, ID member (TRISIS-...), email, atau WhatsApp..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="min-h-[42px] py-2.5 px-4 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95"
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
                  className={`min-h-[36px] py-1.5 px-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center ${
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
          <div className="card-luxury rounded-2xl overflow-hidden">
            <div className="p-4 md:p-5 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Daftar member</h2>
                <p className="text-sm text-zinc-400">
                  Buka detail untuk melihat atau mengubah paket dan masa berlaku.
                </p>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filteredMembers.length === 0 ? (
                <div className="py-8 px-4 text-center text-sm text-zinc-500">
                  Tidak ada member yang cocok dengan filter pencarian.
                </div>
              ) : (
                filteredMembers.map((m) => (
                  <div key={m.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="text-sm font-bold text-white block truncate">{m.name}</strong>
                        <span className="text-xs font-mono text-amber-400 block mt-0.5">{m.memberId}</span>
                        <span className="text-xs text-zinc-400 block truncate">{m.email}</span>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border shrink-0 ${renderMemberStatusPill(
                          m.status
                        )}`}
                      >
                        {m.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-zinc-900/70 border border-white/[0.05] text-xs">
                      <div>
                        <span className="text-xs text-zinc-500 block">Paket</span>
                        <strong className="text-zinc-200 font-semibold truncate block">{m.planName || '-'}</strong>
                      </div>
                      <div>
                        <span className="text-xs text-zinc-500 block">Berlaku</span>
                        <strong className="text-zinc-200 font-semibold truncate block">{m.validUntil || '-'}</strong>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-zinc-500 block">Hadir</span>
                        <strong className="text-amber-400 font-extrabold">{m.totalCheckIns || 0} sesi</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openMemberDetail(m, 'view')}
                        className="flex-1 min-h-[38px] py-2 px-3 rounded-xl bg-zinc-800/85 hover:bg-zinc-800 text-zinc-100 font-semibold text-sm flex items-center justify-center gap-1.5 border border-white/[0.08] cursor-pointer active:scale-95"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-400" />
                        <span>Lihat detail</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-900/60 text-zinc-400 font-semibold text-xs border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">WhatsApp</th>
                    <th className="py-3 px-4">Paket</th>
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
                          <div className="text-xs text-amber-400 font-mono mt-0.5">{m.memberId}</div>
                          <div className="text-xs text-zinc-400">{m.email}</div>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300">{m.phone || '-'}</td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-zinc-200">{m.planName}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${renderMemberStatusPill(
                              m.status
                            )}`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300 font-medium">{m.validUntil}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="font-bold text-amber-400 text-sm">{m.totalCheckIns || 0}</span>
                          <span className="text-xs text-zinc-500 block">sesi</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openMemberDetail(m, 'view')}
                            className="px-3 py-1.5 rounded-xl bg-zinc-800/75 hover:bg-zinc-800 text-zinc-100 hover:text-amber-300 border border-white/[0.08] font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors"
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
            className="card-luxury rounded-2xl p-5 md:p-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-bold text-white">
                      Scan QR member
                    </h2>
                  </div>
                  <p className="text-sm text-zinc-400 mt-0.5">
                    Arahkan QR dari HP member ke kamera. Kehadirannya langsung tercatat.
                  </p>
                </div>
              </div>

              <div className="sm:text-right min-w-0">
                <span className="text-sm text-zinc-400 block">Kode meja kasir, ganti dalam {boothCountdown} detik</span>
                <span className="text-sm font-semibold text-white break-all block">{boothToken || 'Memuat kode...'}</span>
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
                      placeholder="Ketik ID member atau email"
                      className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/80 border border-white/[0.08] rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400/80"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isScanning}
                    className="min-h-[42px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 font-bold text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
                  >
                    <Scan className="w-4 h-4 text-neutral-950" />
                    <span>{isScanning ? 'Mengecek...' : 'Cek member'}</span>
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

          {/* B. Catat kehadiran manual */}
          <div className="card-luxury rounded-2xl p-5 md:p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <div>
                <h3 className="text-base font-bold text-white">Catat kehadiran manual</h3>
                <p className="text-sm text-zinc-400">
                  Untuk member yang tidak membawa HP.
                </p>
              </div>
            </div>

            <form onSubmit={handleCashierCheckIn} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-semibold text-zinc-400 mb-1">Pilih Member</label>
                <select
                  value={selectedMemberForCheckIn}
                  onChange={(e) => setSelectedMemberForCheckIn(e.target.value)}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/80"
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
                <label className="block text-sm font-semibold text-zinc-400 mb-1">Catatan Kasir / Lokasi</label>
                <input
                  type="text"
                  value={cashierNotes}
                  onChange={(e) => setCashierNotes(e.target.value)}
                  placeholder="Contoh: Lupa bawa HP / Manual kasir"
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full min-h-[42px] py-2.5 px-4 rounded-xl btn-gold-luxury font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Catat hadir</span>
                </button>
              </div>
            </form>
          </div>

          {/* C. Rekap Log Check-In */}
          <div className="card-luxury rounded-2xl overflow-hidden">
            <div className="p-4 md:p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">Riwayat kehadiran</h3>
                <p className="text-sm text-zinc-400">Total {filteredCheckIns.length} kehadiran tercatat</p>
              </div>

              <div className="flex items-center bg-zinc-900/80 p-1 rounded-xl border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCheckInFilterDate('ALL')}
                  className={`min-h-[34px] py-1.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                    checkInFilterDate === 'ALL'
                      ? 'bg-zinc-800 text-amber-400 border border-zinc-700/80 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Semua
                </button>
                <button
                  type="button"
                  onClick={() => setCheckInFilterDate('TODAY')}
                  className={`min-h-[34px] py-1.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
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
                <div className="py-8 px-4 text-center text-sm text-zinc-500">
                  Belum ada rekaman presensi pada filter ini.
                </div>
              ) : (
                filteredCheckIns.map((chk) => (
                  <div key={chk.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="text-sm font-bold text-white block truncate">
                          {chk.memberName || 'Member Trisis Gym'}
                        </strong>
                        <span className="text-xs font-mono text-amber-400 block">{chk.memberId}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                              : 'bg-amber-400/10 text-amber-400 border-amber-400/20'
                          }`}
                        >
                          {chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR' ? 'Scan QR' : 'Manual'}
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
                    <div className="flex items-center justify-between text-xs text-zinc-400">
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
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-900/60 text-zinc-400 font-semibold text-xs border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Cara</th>
                    <th className="py-3 px-4">Catatan</th>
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
                          <div className="text-xs text-zinc-400">{chk.date}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{chk.memberName || 'Member Trisis Gym'}</div>
                          <div className="text-xs text-amber-400 font-mono">{chk.memberId}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR'
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                                : 'bg-amber-400/10 text-amber-400 border-amber-400/20'
                            }`}
                          >
                            {chk.method === 'QR_SCAN_KASIR' || chk.method === 'SCAN_QR_KASIR'
                              ? 'Scan QR'
                              : 'Manual'}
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 animate-in fade-in duration-200"
        >
          <div className="bg-[#111319] border-t sm:border border-white/[0.08] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 modal-sheet-safe w-full sm:max-w-md max-h-(--sheet-max-h) overflow-y-auto relative space-y-4">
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
              <h3 className="text-base font-bold text-white">Tambah member</h3>
            </div>

            <form onSubmit={handleCreateMember} className="space-y-3">
              <div>
                <label className="block text-sm font-semibold text-zinc-400 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Andi Wijaya"
                  value={newMemberForm.name}
                  onChange={(e) => setNewMemberForm({ ...newMemberForm, name: e.target.value })}
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-zinc-400 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="andi@gmail.com"
                    value={newMemberForm.email}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, email: e.target.value })}
                    className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-zinc-400 mb-1">No. WhatsApp</label>
                  <input
                    type="tel"
                    placeholder="0812-3456-7890"
                    value={newMemberForm.phone}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, phone: e.target.value })}
                    className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-zinc-400 mb-1">Pilihan Paket Membership</label>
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
                  className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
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
                  <label className="block text-sm font-semibold text-zinc-400 mb-1">Tanggal Berlaku Sampai</label>
                  <input
                    type="date"
                    value={newMemberForm.validUntilDate}
                    onChange={(e) => setNewMemberForm({ ...newMemberForm, validUntilDate: e.target.value })}
                    className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="min-h-[40px] py-2 px-4 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-sm font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="min-h-[40px] py-2 px-5 rounded-xl btn-gold-luxury text-sm font-extrabold cursor-pointer disabled:opacity-50"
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 animate-in fade-in duration-200"
        >
          <div className="bg-[#111319] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 modal-sheet-safe w-full sm:max-w-lg max-h-(--sheet-max-h) overflow-y-auto relative space-y-4">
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
                  <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 font-extrabold text-sm flex items-center justify-center shrink-0">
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
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${renderMemberStatusPill(
                          editingMember.status
                        )}`}
                      >
                        {editingMember.status}
                      </span>
                    </div>
                    <span className="text-sm font-mono text-amber-400 block mt-0.5">{editingMember.memberId}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                  <div className="p-3 rounded-xl bg-white/[0.04] flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-xs text-zinc-400 block">Alamat Email</span>
                      <strong className="text-white font-semibold block truncate">{editingMember.email || '-'}</strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.04] flex items-start gap-2.5">
                    <Phone className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-xs text-zinc-400 block">Nomor WhatsApp</span>
                      <strong className="text-white font-semibold block truncate">
                        {editingMember.phone || 'Belum diisi'}
                      </strong>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.04]">
                    <span className="text-xs text-zinc-400 block">Paket Membership</span>
                    <strong className="text-amber-300 font-bold block mt-0.5">
                      {editingMember.planName || 'Belum Memiliki Paket'}
                    </strong>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.04]">
                    <span className="text-xs text-zinc-400 block">Masa Berlaku Sampai</span>
                    <strong className="text-white font-bold block mt-0.5">{editingMember.validUntil || '-'}</strong>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.04]">
                    <span className="text-xs text-zinc-400 block">Terdaftar Sejak</span>
                    <strong className="text-zinc-200 font-semibold block mt-0.5">
                      {editingMember.joinedDate || '-'}
                    </strong>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.04]">
                    <span className="text-xs text-zinc-400 block">Total Presensi Masuk Gym</span>
                    <strong className="text-emerald-400 font-extrabold block mt-0.5">
                      {editingMember.totalCheckIns || 0} Sesi Kehadiran
                    </strong>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleDeleteMember(editingMember.id, editingMember.name)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Member</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMemberModalMode('edit')}
                    className="min-h-[42px] px-5 py-2.5 rounded-xl btn-gold-luxury text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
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
                    <span className="text-xs font-mono text-amber-400">{editingMember.memberId}</span>
                  </div>
                </div>

                <form onSubmit={handleUpdateMemberSubmit} className="space-y-3">
                  <div>
                    <label className="block text-sm font-semibold text-zinc-400 mb-1">Nama Lengkap *</label>
                    <input
                      type="text"
                      required
                      value={editingMember.name}
                      onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                      className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-zinc-400 mb-1">Alamat Email *</label>
                      <input
                        type="email"
                        required
                        value={editingMember.email || ''}
                        onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-zinc-400 mb-1">Nomor WhatsApp</label>
                      <input
                        type="tel"
                        placeholder="0812xxxxxxxx"
                        value={editingMember.phone || ''}
                        onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-zinc-400 mb-1">Status Keanggotaan</label>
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
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                      >
                        <option value="Aktif">Aktif (Akses QR Diizinkan)</option>
                        <option value="Kadaluarsa">Kadaluarsa (Perlu Perpanjangan)</option>
                        <option value="Belum Aktif">Belum Aktif (Belum Bayar Paket)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-zinc-400 mb-1">Kategori Paket</label>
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
                        className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80 disabled:opacity-50"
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
                        <label className="block text-sm font-semibold text-zinc-400 mb-1">Label Nama Paket</label>
                        <input
                          type="text"
                          value={editingMember.planName || ''}
                          onChange={(e) => setEditingMember({ ...editingMember, planName: e.target.value })}
                          className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-zinc-400 mb-1">Masa Berlaku Sampai</label>
                        <input
                          type="date"
                          value={editingMember.validUntilDate || ''}
                          onChange={(e) => setEditingMember({ ...editingMember, validUntilDate: e.target.value })}
                          className="w-full bg-zinc-900/80 border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400/80"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setSelectedMemberModalMode('view')}
                      className="min-h-[42px] py-2 px-4 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-sm font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingMember}
                      className="min-h-[42px] py-2 px-5 rounded-xl btn-gold-luxury text-sm font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {savingMember ? 'Menyimpan...' : 'Simpan'}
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
