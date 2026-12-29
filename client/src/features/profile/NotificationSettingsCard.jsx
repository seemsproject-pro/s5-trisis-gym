import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/apiService';
import { getPushPermission, isPushSupported } from '../../utils/pushNotifications';

const OPTIONS = [
  { key: 'reminder', label: 'Pengingat', desc: 'Paket hampir habis dan sudah lama tidak latihan' },
  { key: 'promo', label: 'Promo', desc: 'Penawaran dan info dari Trisis Gym' }
];

function Switch({ label, desc, checked, disabled, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60"
    >
      <span className="min-w-0">
        <strong className="text-sm font-semibold text-white block">{label}</strong>
        <span className="text-xs text-zinc-400 block mt-0.5">{desc}</span>
      </span>
      <span
        aria-hidden="true"
        className={`w-11 h-6 rounded-full p-0.5 shrink-0 transition-colors ${checked ? 'bg-amber-400' : 'bg-zinc-700'}`}
      >
        <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export default function NotificationSettingsCard({ onEnablePush }) {
  const [preferences, setPreferences] = useState(null);
  const [permission, setPermission] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const supported = isPushSupported();

  useEffect(() => {
    let active = true;
    Promise.all([apiService.getNotificationPreferences(), supported ? getPushPermission() : null])
      .then(([prefs, receive]) => {
        if (!active) return;
        setPreferences(prefs);
        setPermission(receive);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [supported]);

  if (!preferences?.configured) return null;

  const handleChange = async (key, value) => {
    const previous = preferences;
    setPreferences({ ...previous, [key]: value });
    setSaving(true);
    setError('');
    try {
      setPreferences(await apiService.updateNotificationPreferences({ [key]: value }));
    } catch {
      setPreferences(previous);
      setError('Pilihan belum tersimpan. Periksa koneksi internet lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const handleEnable = async () => {
    setSaving(true);
    const result = await onEnablePush();
    setSaving(false);
    setPermission(result === 'enabled' ? 'granted' : 'denied');
    setError(
      result === 'enabled'
        ? ''
        : 'Izin masih mati. Buka Pengaturan HP, pilih Aplikasi, Trisis Gym, lalu nyalakan Notifikasi.'
    );
  };

  return (
    <section className="card-luxury rounded-2xl p-5 sm:px-6 space-y-3">
      <div>
        <h2 className="text-base font-bold text-white">Notifikasi</h2>
        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">Konfirmasi check-in selalu dikirim selama izin HP menyala.</p>
      </div>

      {!supported ? (
        <p className="text-sm text-zinc-300 leading-relaxed">
          Versi aplikasi ini belum mendukung notifikasi. Buka trisisgym.fit di browser HP, lalu unduh dan pasang versi terbaru.
        </p>
      ) : permission !== 'granted' ? (
        <button
          type="button"
          onClick={handleEnable}
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl btn-gold-luxury text-neutral-950 font-bold text-sm cursor-pointer disabled:opacity-60"
        >
          Nyalakan Notifikasi
        </button>
      ) : (
        <div className="divide-y divide-white/[0.07]">
          {OPTIONS.map(({ key, label, desc }) => (
            <Switch
              key={key}
              label={label}
              desc={desc}
              checked={preferences[key]}
              disabled={saving}
              onChange={(value) => handleChange(key, value)}
            />
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-300 leading-relaxed">
          {error}
        </p>
      )}
    </section>
  );
}
