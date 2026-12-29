import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  Loader2,
  Copy,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  KeyRound,
  Lock,
  Sparkles,
  ArrowRight,
  Check
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { loadMidtransSnapScript } from '../utils/midtransSnap';

const PAYMENT_CHANNELS = ['QRIS', 'GoPay', 'ShopeePay', 'BCA VA', 'BNI / BRI / Mandiri VA', 'Kartu'];

export default function MidtransPaymentModal({
  isOpen,
  onClose,
  selectedPlan,
  gymSettings = {},
  onPaymentSuccess
}) {
  const initialPlanId = selectedPlan?.id === 'harian' ? 'per_visit' : (selectedPlan?.id || 'bulanan');
  const [activePlanId, setActivePlanId] = useState(initialPlanId);
  const [openedAtMs] = useState(() => Date.now());
  const [isClosing, setIsClosing] = useState(false);

  const [configState, setConfigState] = useState({
    loading: true,
    configured: false,
    environment: 'sandbox',
    merchantId: null,
    clientKey: null,
    snapJsUrl: 'https://app.sandbox.midtrans.com/snap/snap.js',
    simulatorUrl: 'https://simulator.sandbox.midtrans.com/',
    missingKeys: [],
    error: ''
  });

  const [activeOrder, setActiveOrder] = useState(null);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [verifyingOrder, setVerifyingOrder] = useState(false);
  const [snapOpen, setSnapOpen] = useState(false);
  const [paidResult, setPaidResult] = useState(null);
  const [gatewayNotice, setGatewayNotice] = useState(null);
  const [copiedText, setCopiedText] = useState('');

  const applyLoadedConfig = (cfg) => {
    setConfigState({
      loading: false,
      configured: Boolean(cfg?.configured),
      environment: cfg?.environment || 'sandbox',
      merchantId: cfg?.merchantId || null,
      clientKey: cfg?.clientKey || null,
      snapJsUrl: cfg?.snapJsUrl || 'https://app.sandbox.midtrans.com/snap/snap.js',
      simulatorUrl: cfg?.simulatorUrl || 'https://simulator.sandbox.midtrans.com/',
      missingKeys: Array.isArray(cfg?.missingKeys) ? cfg.missingKeys : [],
      error: ''
    });

    if (cfg?.configured && cfg?.clientKey) {
      loadMidtransSnapScript(cfg.snapJsUrl, cfg.clientKey).catch(() => {
        // Akan dimuat kembali saat tombol bayar diklik
      });
    }
  };

  // Kunci scroll halaman belakang selama modal terbuka agar popup terasa stabil & smooth
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const handleAnimatedClose = useCallback(() => {
    if (creatingOrder || verifyingOrder || snapOpen || isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose?.();
    }, 185);
  }, [creatingOrder, verifyingOrder, snapOpen, isClosing, onClose]);

  // Tutup dengan tombol Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleAnimatedClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleAnimatedClose]);

  // Muat konfigurasi Midtrans saat modal dibuka
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    (async () => {
      try {
        const cfg = await apiService.getMidtransConfig();
        if (!active) return;
        applyLoadedConfig(cfg);
      } catch (err) {
        if (!active) return;
        setConfigState((prev) => ({
          ...prev,
          loading: false,
          configured: false,
          error: err?.message || 'Gagal memuat konfigurasi Midtrans dari server.'
        }));
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const formatDateShort = (ms) =>
    new Date(ms).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

  const planCatalog = [
    {
      id: 'per_visit',
      title: gymSettings?.planPerVisitName || 'Per-Visit (Harian)',
      unitLabel: '/ kunjungan',
      durationPill: '1 Hari',
      subtitle: `Berlaku hari ini (${formatDateShort(openedAtMs)} s/d 21.30 WIB)`,
      validityText: `Hari ini (${formatDateShort(openedAtMs)} s/d 21.30 WIB)`,
      numericPrice: Number(gymSettings?.pricePerVisit ?? 25000),
      popular: false
    },
    {
      id: 'bulanan',
      title: gymSettings?.planMonthlyName || 'Paket Bulanan (Monthly)',
      unitLabel: '/ 30 hari',
      durationPill: '30 Hari',
      subtitle: `Akses penuh + Kartu QR s/d ${formatDateShort(openedAtMs + 30 * 24 * 3600 * 1000)}`,
      validityText: `30 Hari (s/d ${formatDateShort(openedAtMs + 30 * 24 * 3600 * 1000)})`,
      numericPrice: Number(gymSettings?.priceMonthly ?? 100000),
      popular: true
    },
    {
      id: 'tahunan',
      title: gymSettings?.planAnnualName || 'Paket Tahunan (Annual)',
      unitLabel: '/ 365 hari',
      durationPill: '1 Tahun',
      subtitle: `Komitmen 1 tahun penuh s/d ${formatDateShort(openedAtMs + 365 * 24 * 3600 * 1000)}`,
      validityText: `365 Hari (s/d ${formatDateShort(openedAtMs + 365 * 24 * 3600 * 1000)})`,
      numericPrice: Number(gymSettings?.priceAnnual ?? 1200000),
      popular: false
    }
  ];

  const matchedPlan = planCatalog.find((p) => p.id === activePlanId) || planCatalog[1];
  const planId = matchedPlan.id;
  const planName = matchedPlan.title;
  const numericPrice = matchedPlan.numericPrice;

  const formatRupiah = (amount) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number(amount || 0));

  const formattedPrice = formatRupiah(numericPrice);

  const handleSelectPlanTab = (nextPlanId) => {
    if (creatingOrder || verifyingOrder || paidResult) return;
    setActivePlanId(nextPlanId);
    if (activeOrder && activeOrder.planId !== nextPlanId) {
      setActiveOrder(null);
      setGatewayNotice(null);
    }
  };

  const handleCopy = (label, value) => {
    if (!value) return;
    navigator.clipboard?.writeText(String(value));
    setCopiedText(label);
    setTimeout(() => setCopiedText(''), 2000);
  };

  const verifyOrderStatusFromMidtrans = async (targetOrderId) => {
    const orderToCheck = targetOrderId || activeOrder?.orderId;
    if (!orderToCheck) return;

    setVerifyingOrder(true);
    setGatewayNotice(null);

    try {
      const verifyRes = await apiService.verifyMidtransTransaction(orderToCheck);
      const verifyData = verifyRes?.data || {};

      if (verifyRes?.paid) {
        setPaidResult({
          orderId: orderToCheck,
          planId: verifyData.planId || planId,
          planName: verifyData.planName || planName,
          grossAmount: verifyData.grossAmount || numericPrice,
          paymentType: verifyData.paymentType || 'midtrans_snap',
          transactionStatus: verifyData.transactionStatus || 'settlement',
          validUntil: verifyData.validUntil || matchedPlan.validityText
        });
        if (onPaymentSuccess) {
          await onPaymentSuccess(verifyRes);
        }
        return;
      }

      setActiveOrder((prev) =>
        prev
          ? {
              ...prev,
              transactionStatus: verifyData.transactionStatus || 'pending',
              paymentType: verifyData.paymentType || prev.paymentType || null,
              vaNumbers: verifyData.vaNumbers || prev.vaNumbers || null,
              permataVaNumber: verifyData.permataVaNumber || prev.permataVaNumber || null,
              billKey: verifyData.billKey || prev.billKey || null,
              billerCode: verifyData.billerCode || prev.billerCode || null
            }
          : prev
      );

      setGatewayNotice({
        type: verifyData.outcome === 'failed' ? 'error' : 'pending',
        text:
          verifyRes?.message ||
          'Menunggu penyelesaian pembayaran Anda di Midtrans. Klik "Cek Status Pembayaran" setelah membayar.'
      });
    } catch (err) {
      setGatewayNotice({
        type: 'error',
        text: err?.message || 'Gagal memeriksa status transaksi dari server Midtrans.'
      });
    } finally {
      setVerifyingOrder(false);
    }
  };

  const openSnapPopup = async (orderPayload) => {
    const snap = await loadMidtransSnapScript(
      orderPayload.snapJsUrl || configState.snapJsUrl,
      orderPayload.clientKey || configState.clientKey
    );

    // Sembunyikan kartu modal Trisis secara halus agar hanya popup Midtrans Snap yang tampil bersih di tengah layar
    setSnapOpen(true);
    snap.pay(orderPayload.snapToken, {
      onSuccess: async () => {
        setSnapOpen(false);
        await verifyOrderStatusFromMidtrans(orderPayload.orderId);
      },
      onPending: async () => {
        setSnapOpen(false);
        await verifyOrderStatusFromMidtrans(orderPayload.orderId);
      },
      onError: async () => {
        setSnapOpen(false);
        setGatewayNotice({
          type: 'error',
          text: 'Pembayaran pada popup Midtrans belum berhasil. Silakan coba lagi atau ganti metode.'
        });
      },
      onClose: async () => {
        setSnapOpen(false);
        await verifyOrderStatusFromMidtrans(orderPayload.orderId);
      }
    });
  };

  const handleStartMidtransPayment = async () => {
    setCreatingOrder(true);
    setGatewayNotice(null);

    try {
      if (
        activeOrder &&
        activeOrder.planId === planId &&
        activeOrder.snapToken &&
        !['expire', 'cancel', 'deny', 'failure'].includes(String(activeOrder.transactionStatus || ''))
      ) {
        await openSnapPopup(activeOrder);
        return;
      }

      const created = await apiService.createMidtransTransaction(planId);
      setActiveOrder(created);
      await openSnapPopup(created);
    } catch (err) {
      setGatewayNotice({
        type: 'error',
        text: err?.message || 'Gagal membuat sesi pembayaran Midtrans.'
      });
      if (err?.code === 'MIDTRANS_NOT_CONFIGURED') {
        handleReloadConfig();
      }
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleCreateFreshOrder = () => {
    setActiveOrder(null);
    setGatewayNotice(null);
  };

  const handleReloadConfig = async () => {
    setConfigState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const cfg = await apiService.getMidtransConfig();
      applyLoadedConfig(cfg);
    } catch (err) {
      setConfigState((prev) => ({
        ...prev,
        loading: false,
        configured: false,
        error: err?.message || 'Gagal memuat konfigurasi Midtrans dari server.'
      }));
    }
  };

  const firstVa =
    Array.isArray(activeOrder?.vaNumbers) && activeOrder.vaNumbers.length > 0
      ? activeOrder.vaNumbers[0]
      : null;
  const hasActiveOrderForPlan = Boolean(activeOrder && activeOrder.planId === planId);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) handleAnimatedClose();
      }}
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md ${
        isClosing ? 'modal-backdrop-exit' : 'modal-backdrop-enter'
      } ${snapOpen ? 'pointer-events-none bg-black/70' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="midtrans-checkout-title"
    >
      {/* Kartu Modal Checkout Utama: otomatis scale-out halus saat popup Midtrans Snap terbuka agar tidak tumpang tindih */}
      <div
        className={`relative w-full sm:max-w-[460px] bg-gradient-to-b from-[#151823] to-[#0D0F16] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl shadow-[0_28px_70px_-15px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-(--sheet-max-h) transition-all duration-300 ease-out ${
          isClosing ? 'modal-card-exit' : 'modal-card-enter'
        } ${
          snapOpen
            ? 'opacity-0 scale-95 translate-y-3 pointer-events-none'
            : 'opacity-100 scale-100 translate-y-0'
        }`}
      >
        {/* Garis Aksen Emas Halus di Puncak Modal */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-500/40 via-amber-300 to-amber-500/40 shrink-0" />

        {/* Mobile Bottom-Sheet Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/15" />
        </div>

        {/* Header Modal */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-500/5 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0 shadow-inner">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="midtrans-checkout-title" className="text-sm sm:text-[15px] font-extrabold text-white tracking-tight truncate">
                  Aktivasi Membership
                </h2>
                {!configState.loading && configState.configured && (
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${
                      configState.environment === 'production'
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                        : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        configState.environment === 'production' ? 'bg-emerald-400' : 'bg-sky-400'
                      }`}
                    />
                    {configState.environment === 'production' ? 'MIDTRANS LIVE' : 'SANDBOX'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                Pilih paket &amp; selesaikan pembayaran aman via Midtrans
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAnimatedClose}
            disabled={creatingOrder || verifyingOrder}
            aria-label="Tutup popup pembayaran"
            className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-zinc-400 hover:text-white flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Isi Modal */}
        <div className="px-5 sm:px-6 py-5 modal-sheet-safe overflow-y-auto space-y-4">
          {paidResult ? (
            /* ================= STATE LUNAS & MEMBERSHIP AKTIF ================= */
            <div className="py-2 space-y-5 animate-scale-in">
              <div className="text-center space-y-2.5">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-emerald-400/20 to-emerald-500/5 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/25">
                  <Sparkles className="w-3 h-3" />
                  Pembayaran Terverifikasi Midtrans
                </span>
                <h3 className="text-lg font-extrabold text-white tracking-tight">
                  Membership Anda Resmi Aktif!
                </h3>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                  Kartu Member Digital 3D dan QR Code presensi Anda kini sudah terbuka dan siap dipindai di kasir.
                </p>
              </div>

              <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] divide-y divide-white/[0.06] text-xs">
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-400">Paket Membership</span>
                  <span className="font-bold text-white text-right">{paidResult.planName}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-400">Total Dibayar</span>
                  <span className="font-extrabold text-amber-400">{formatRupiah(paidResult.grossAmount)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-400">Metode Pembayaran</span>
                  <span className="font-semibold text-zinc-200 uppercase">
                    {String(paidResult.paymentType || 'Midtrans').replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-zinc-400">Berlaku Sampai</span>
                  <span className="font-semibold text-emerald-400">{paidResult.validUntil}</span>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-black/20">
                  <span className="text-[11px] text-zinc-500">Order ID</span>
                  <span className="font-mono text-[11px] text-zinc-300">{paidResult.orderId}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnimatedClose}
                className="w-full py-3.5 rounded-2xl btn-gold-luxury text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Selesai &amp; Gunakan Kartu QR Member</span>
              </button>
            </div>
          ) : (
            /* ================= STATE PILIH PAKET & CHECKOUT ================= */
            <>
              {/* Daftar Kartu Paket Vertikal yang Rapi & Lega */}
              <div className="space-y-2.5">
                {planCatalog.map((item) => {
                  const isSelected = item.id === planId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPlanTab(item.id)}
                      className={`group w-full p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-gradient-to-r from-amber-400/[0.12] via-amber-400/[0.05] to-transparent border-amber-400/65 shadow-[0_10px_28px_-12px_rgba(245,158,11,0.35)]'
                          : 'bg-white/[0.025] hover:bg-white/[0.05] border-white/[0.07] hover:border-white/[0.14]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {/* Indikator Radio Halus */}
                        <div
                          className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all duration-200 ${
                            isSelected
                              ? 'bg-amber-400 border-amber-300 text-neutral-950 scale-105 shadow-sm shadow-amber-400/40'
                              : 'border-zinc-600 bg-zinc-900/80 group-hover:border-zinc-400'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs sm:text-[13px] font-extrabold transition-colors ${isSelected ? 'text-white' : 'text-zinc-200'}`}>
                              {item.title}
                            </span>
                            {item.popular && (
                              <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-neutral-950 tracking-wide">
                                POPULER
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-1">
                        <span className={`text-sm sm:text-[15px] font-extrabold block tracking-tight ${isSelected ? 'text-amber-300' : 'text-zinc-100'}`}>
                          {formatRupiah(item.numericPrice)}
                        </span>
                        <span className="text-[10px] text-zinc-500 font-medium block">
                          {item.unitLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Strip Channel Pembayaran Midtrans */}
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] px-3.5 py-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-zinc-400 mr-1">Metode Tersedia:</span>
                {PAYMENT_CHANNELS.map((ch) => (
                  <span
                    key={ch}
                    className="text-[10px] font-semibold text-zinc-300 bg-white/[0.05] border border-white/[0.06] px-2 py-0.5 rounded-md"
                  >
                    {ch}
                  </span>
                ))}
              </div>

              {/* State Loading / Konfigurasi / Checkout */}
              {configState.loading ? (
                <div className="py-5 flex items-center justify-center gap-2.5 text-zinc-400 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Menyiapkan gerbang pembayaran Midtrans...</span>
                </div>
              ) : !configState.configured ? (
                <div className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.07] p-4 space-y-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <KeyRound className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-amber-300">Kunci API Midtrans Belum Lengkap</h4>
                      <p className="text-[11px] text-zinc-300 leading-relaxed">
                        Masukkan <code className="text-amber-200">MIDTRANS_CLIENT_KEY</code> dan{' '}
                        <code className="text-amber-200">MIDTRANS_SERVER_KEY</code> pada file{' '}
                        <code className="text-amber-200">server/.env</code> lalu klik tombol di bawah.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleReloadConfig}
                    className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Muat Ulang Konfigurasi</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5 pt-0.5">
                  {/* Pesan Status Gateway (jika pending / gagal) */}
                  {gatewayNotice && (
                    <div
                      className={`rounded-2xl px-3.5 py-3 border flex items-start gap-2.5 text-[11px] leading-relaxed animate-scale-in ${
                        gatewayNotice.type === 'error'
                          ? 'bg-rose-500/10 border-rose-500/25 text-rose-200'
                          : 'bg-sky-500/10 border-sky-500/25 text-sky-100'
                      }`}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                      <p>{gatewayNotice.text}</p>
                    </div>
                  )}

                  {/* Kartu Order Menunggu Pembayaran (muncul rapi hanya jika user sudah membuka Snap lalu kembali) */}
                  {hasActiveOrderForPlan && (
                    <div className="rounded-2xl bg-white/[0.03] border border-white/[0.09] p-3.5 space-y-2.5 animate-scale-in">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-zinc-300">Tagihan Menunggu Pembayaran</span>
                        <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 uppercase">
                          {activeOrder.transactionStatus || 'Pending'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 bg-black/35 px-3 py-2 rounded-xl border border-white/[0.05]">
                        <div className="min-w-0">
                          <span className="text-[9px] uppercase tracking-wider text-zinc-500 block">Order ID</span>
                          <span className="font-mono text-[11px] text-zinc-200 truncate block">
                            {activeOrder.orderId}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('orderId', activeOrder.orderId)}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[10px] font-bold text-amber-300 flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedText === 'orderId' ? 'Tersalin' : 'Salin'}</span>
                        </button>
                      </div>

                      {firstVa && (
                        <div className="flex items-center justify-between gap-2 bg-black/35 px-3 py-2 rounded-xl border border-white/[0.05]">
                          <div className="min-w-0">
                            <span className="text-[9px] uppercase tracking-wider text-zinc-500 block">
                              Nomor Virtual Account ({String(firstVa.bank || '').toUpperCase()})
                            </span>
                            <span className="font-mono text-xs font-extrabold text-amber-300 tracking-wide">
                              {firstVa.va_number}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy('va', firstVa.va_number)}
                            className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[10px] font-bold text-amber-300 flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedText === 'va' ? 'Tersalin' : 'Salin VA'}</span>
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => verifyOrderStatusFromMidtrans(activeOrder.orderId)}
                          disabled={verifyingOrder || creatingOrder}
                          className="py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                        >
                          {verifyingOrder ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Mengecek...</span>
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Cek Status Bayar</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleCreateFreshOrder}
                          disabled={verifyingOrder || creatingOrder}
                          className="py-2.5 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 font-semibold text-[11px] cursor-pointer transition-all disabled:opacity-50"
                        >
                          Buat Order Baru
                        </button>
                      </div>

                      {configState.environment === 'sandbox' && (
                        <a
                          href={configState.simulatorUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2 px-3 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/25 text-sky-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <span>Buka Simulator Pembayaran Sandbox</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Bar Ringkasan Total + Tombol CTA Emas */}
                  <div className="pt-1 space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <div>
                        <span className="text-[11px] text-zinc-400 block">Total Tagihan</span>
                        <span className="text-[11px] font-semibold text-emerald-400">
                          {matchedPlan.validityText}
                        </span>
                      </div>
                      <strong className="text-xl font-extrabold text-amber-300 tracking-tight">
                        {formattedPrice}
                      </strong>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartMidtransPayment}
                      disabled={creatingOrder || verifyingOrder}
                      className="w-full h-12 rounded-2xl btn-gold-luxury disabled:opacity-50 text-neutral-950 font-extrabold text-[13px] flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {creatingOrder ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Membuka Midtrans Snap...</span>
                        </>
                      ) : hasActiveOrderForPlan ? (
                        <>
                          <span>Lanjutkan Pembayaran ({formattedPrice})</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      ) : (
                        <>
                          <span>Bayar Sekarang • {formattedPrice}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-center gap-1.5 text-[10px] text-zinc-500">
                      <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                      <span>Pembayaran aman &amp; terkonfirmasi otomatis via Midtrans Gateway</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
