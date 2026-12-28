import React, { useEffect, useRef, useState } from 'react';
import { Download, Smartphone, Info } from 'lucide-react';
import QrCodeCanvas from '../../components/QrCodeCanvas';
import { ANDROID_APK_URL } from '../../utils/appDownload';

const INSTALL_STEPS = [
  { title: 'Unduh aplikasinya', desc: 'Tekan tombol unduh dan tunggu sampai file TrisisGym.apk selesai.' },
  { title: 'Buka file-nya', desc: 'Buka dari notifikasi unduhan atau folder Download di HP.' },
  { title: 'Izinkan pemasangan', desc: 'Kalau muncul peringatan, izinkan browser memasang aplikasi, lalu kembali.' },
  { title: 'Pasang dan masuk', desc: 'Tekan Pasang, buka Trisis Gym, lalu masuk dengan akun member.' }
];

function detectDevice() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  return 'desktop';
}

export default function AppDownloadSection({ sizeLabel }) {
  const [device] = useState(detectDevice);
  const sectionRef = useRef(null);

  // Bagian ini muncul setelah APK dipastikan ada, jadi tautan QR /#aplikasi digulir ulang di sini
  useEffect(() => {
    if (window.location.hash === '#aplikasi') sectionRef.current?.scrollIntoView();
  }, []);

  return (
    <section id="aplikasi" ref={sectionRef} className="py-16 md:py-22 px-4 md:px-8 max-w-6xl mx-auto scroll-mt-20">
      <div className="card-luxury p-6 md:p-10 rounded-3xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">Aplikasi Trisis Gym untuk Android</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Buka kartu member, QR presensi, dan jadwal latihan langsung dari layar utama HP.
            </p>
          </div>

          {device === 'ios' ? (
            <p className="flex items-start gap-2.5 rounded-2xl bg-white/[0.06] border border-white/10 p-4 text-sm text-zinc-200 leading-relaxed">
              <Info className="w-4 h-4 mt-0.5 text-amber-400 shrink-0" />
              <span>Aplikasi ini khusus Android. Di iPhone, semua fitur member tetap bisa dipakai lewat browser.</span>
            </p>
          ) : (
            <div className="space-y-2.5">
              <a
                href={ANDROID_APK_URL}
                download="TrisisGym.apk"
                className="w-full sm:w-auto min-h-[48px] px-7 py-3.5 rounded-full btn-gold-luxury text-sm inline-flex items-center justify-center gap-2.5"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Unduh Aplikasi Android</span>
              </a>
              <p className="text-xs text-zinc-400">
                {sizeLabel ? `Ukuran ${sizeLabel}. ` : ''}Untuk Android 8.0 ke atas, butuh koneksi internet.
              </p>
            </div>
          )}

          {device === 'desktop' && (
            <div className="hidden md:flex items-center gap-4">
              <div className="p-2 rounded-2xl bg-white shrink-0">
                <QrCodeCanvas
                  value={`${window.location.origin}/#aplikasi`}
                  size={112}
                  ariaLabel="Kode QR menuju halaman unduh aplikasi Android Trisis Gym"
                />
              </div>
              <p className="text-sm text-zinc-300 leading-relaxed">Lagi di laptop? Scan QR ini pakai HP Android.</p>
            </div>
          )}
        </div>

        {device !== 'ios' && (
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-amber-400" />
              <span>Cara pasang</span>
            </h3>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {INSTALL_STEPS.map((step, index) => (
                <li key={step.title} className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex gap-3">
                  <span className="w-7 h-7 rounded-full bg-amber-400/15 text-amber-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <span className="space-y-1">
                    <span className="block text-sm font-bold text-white">{step.title}</span>
                    <span className="block text-xs text-zinc-300 leading-relaxed">{step.desc}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="text-xs text-zinc-400">Unduh hanya dari trisisgym.fit. Jangan pasang file kiriman orang lain.</p>
          </div>
        )}
      </div>
    </section>
  );
}
