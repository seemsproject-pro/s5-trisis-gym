import React, { useEffect, useRef, useState } from 'react';
import { Download, Info } from 'lucide-react';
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
    <section id="aplikasi" ref={sectionRef} className="py-14 md:py-20 px-4 md:px-8 max-w-6xl mx-auto scroll-mt-16">
      <div className="card-luxury p-6 md:p-10 rounded-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <h2 className="text-3xl font-extrabold text-white leading-tight">Aplikasi Trisis Gym untuk Android</h2>
            <p className="text-base text-zinc-300 leading-relaxed">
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
                className="w-full sm:w-auto min-h-[52px] px-7 rounded-xl btn-gold-luxury text-base inline-flex items-center justify-center gap-2.5"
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
            <h3 className="text-base font-bold text-white">Cara pasang</h3>
            <ol className="divide-y divide-white/[0.08]">
              {INSTALL_STEPS.map((step, index) => (
                <li key={step.title} className="py-3.5 flex gap-4">
                  <span className="w-5 text-lg leading-6 font-extrabold text-amber-400 shrink-0">
                    {index + 1}
                  </span>
                  <span className="space-y-1">
                    <span className="block text-sm font-bold text-white">{step.title}</span>
                    <span className="block text-sm text-zinc-300 leading-relaxed">{step.desc}</span>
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
