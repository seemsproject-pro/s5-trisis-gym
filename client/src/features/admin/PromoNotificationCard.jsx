import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, Send } from 'lucide-react';
import { apiService } from '../../services/apiService';

const TITLE_MAX = 60;
const BODY_MAX = 180;
const FIELD_CLASS =
  'w-full px-3.5 py-3 rounded-xl bg-zinc-950/70 border border-white/10 focus:border-amber-400/60 text-sm text-white placeholder:text-zinc-500 outline-none';

export default function PromoNotificationCard() {
  const [audience, setAudience] = useState(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  const loadAudience = useCallback(
    () => apiService.getPromoAudience().then(setAudience).catch(() => setAudience(null)),
    []
  );
  useEffect(() => {
    loadAudience();
  }, [loadAudience]);

  const isReady = Boolean(title.trim() && body.trim() && audience?.configured && audience.devices > 0);

  const edit = (setter) => (event) => {
    setter(event.target.value);
    setConfirming(false);
    setResult(null);
  };

  const handleSend = async () => {
    setSending(true);
    try {
      const { sent, failed } = await apiService.sendPromo({ title: title.trim(), body: body.trim() });
      setResult({
        ok: sent > 0,
        text: failed > 0 ? `Terkirim ke ${sent} HP, gagal ke ${failed} HP.` : `Terkirim ke ${sent} HP.`
      });
      if (sent > 0) {
        setTitle('');
        setBody('');
      }
    } catch (err) {
      setResult({ ok: false, text: err.message });
    } finally {
      setSending(false);
      setConfirming(false);
      loadAudience();
    }
  };

  return (
    <section className="card-luxury rounded-2xl p-5 space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-white/[0.07]">
        <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
          <BellRing className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">Kirim Notifikasi Promo</h3>
          <p className="text-[11px] text-zinc-400">Masuk ke HP member yang memasang aplikasi dan menyalakan notifikasi promo</p>
        </div>
      </div>

      {audience && !audience.configured && (
        <p className="p-3.5 rounded-xl bg-amber-400/10 border border-amber-400/25 text-xs text-amber-200 leading-relaxed">
          Notifikasi belum aktif. Pasang FIREBASE_SERVICE_ACCOUNT di server terlebih dahulu.
        </p>
      )}

      <div>
        <label htmlFor="promo-title" className="flex justify-between text-xs font-semibold text-zinc-300 mb-1.5">
          <span>Judul</span>
          <span className="text-zinc-400">{title.length}/{TITLE_MAX}</span>
        </label>
        <input
          id="promo-title"
          type="text"
          value={title}
          maxLength={TITLE_MAX}
          onChange={edit(setTitle)}
          placeholder="Contoh: Promo Akhir Tahun"
          className={FIELD_CLASS}
        />
      </div>
      <div>
        <label htmlFor="promo-body" className="flex justify-between text-xs font-semibold text-zinc-300 mb-1.5">
          <span>Isi pesan</span>
          <span className="text-zinc-400">{body.length}/{BODY_MAX}</span>
        </label>
        <textarea
          id="promo-body"
          rows={3}
          value={body}
          maxLength={BODY_MAX}
          onChange={edit(setBody)}
          placeholder="Contoh: Diskon 20% paket tahunan sampai 31 Desember."
          className={`${FIELD_CLASS} resize-none`}
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-zinc-400" role="status">
          {result ? (
            <span className={result.ok ? 'text-emerald-300' : 'text-rose-300'}>{result.text}</span>
          ) : audience ? (
            `Penerima: ${audience.members} member (${audience.devices} HP)`
          ) : (
            'Jumlah penerima belum bisa dimuat.'
          )}
        </p>
        {confirming ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={sending}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-white/[0.05] border border-white/10 text-zinc-200 font-semibold text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={sending}
              className="flex-1 min-h-[44px] px-4 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {sending ? 'Mengirim...' : `Ya, kirim ke ${audience?.devices} HP`}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={!isReady}
            className="min-h-[44px] px-5 rounded-xl btn-gold-luxury text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kirim Promo</span>
          </button>
        )}
      </div>
    </section>
  );
}
