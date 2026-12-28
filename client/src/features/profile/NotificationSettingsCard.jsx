import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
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
      className="w-full min-h-[56px] p-3.5 rounded-xl bg-zinc-950/60 border border-white/[0.06] flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-60"
    >
      <span className="min-w-0">
        <strong className="text-xs font-bold text-white block">{label}</strong>
        <span className="text-[11px] text-zinc-400 block mt-0.5">{desc}</span>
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
    <section className="card-luxury rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-2.5 pb-3 border-b border-white/[0.07]">
        <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-amber-400/25 text-amber-400 flex items-center justify-center">
          <Bell className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xs font-extrabold text-white uppercase tracking-wider">Notifikasi</h2>
          <p className="text-[11px] text-zinc-400">Konfirmasi check-in selalu dikirim selama izin HP menyala</p>
        </div>
      </div>

      {!supported ? (
        <p className="text-xs text-zinc-300 leading-relaxed">
          Versi aplikasi ini belum mendukung notifikasi. Buka trisisgym.fit di browser HP, lalu unduh dan pasang versi terbaru.
        </p>
      ) : permission !== 'granted' ? (
        <button
          type="button"
          onClick={handleEnable}
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs cursor-pointer disabled:opacity-60"
        >
          Nyalakan Notifikasi
        </button>
      ) : (
        OPTIONS.map(({ key, label, desc }) => (
          <Switch
            key={key}
            label={label}
            desc={desc}
            checked={preferences[key]}
            disabled={saving}
            onChange={(value) => handleChange(key, value)}
          />
        ))
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-300 leading-relaxed">
          {error}
        </p>
      )}
    </section>
  );
}
