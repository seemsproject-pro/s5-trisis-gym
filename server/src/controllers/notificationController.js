import { isPushConfigured } from '../services/pushSender.js';
import { getPreferences, removeDevice, saveDevice, savePreferences } from '../services/notificationStore.js';
import { countPromoAudience, sendPromo } from '../services/notificationService.js';

const DEVICE_TOKEN_PATTERN = /^[A-Za-z0-9_:-]{100,1000}$/;
const PROMO_TITLE_MAX = 60;
const PROMO_BODY_MAX = 180;

function readDeviceToken(req, res) {
  const token = req.body?.token;
  if (typeof token === 'string' && DEVICE_TOKEN_PATTERN.test(token)) return token;
  res.status(400).json({ success: false, message: 'Token notifikasi HP tidak valid.' });
  return null;
}

export async function registerDevice(req, res) {
  const token = readDeviceToken(req, res);
  if (!token) return undefined;
  await saveDevice(req.user.id, token);
  return res.json({ success: true });
}

export async function unregisterDevice(req, res) {
  const token = readDeviceToken(req, res);
  if (!token) return undefined;
  await removeDevice(token, req.user.id);
  return res.json({ success: true });
}

export async function getMyPreferences(req, res) {
  const preferences = await getPreferences(req.user.id);
  return res.json({ success: true, data: { configured: isPushConfigured(), ...preferences } });
}

export async function updateMyPreferences(req, res) {
  const { promo, reminder } = req.body || {};
  if ([promo, reminder].some((value) => value !== undefined && typeof value !== 'boolean')) {
    return res.status(400).json({ success: false, message: 'Pilihan notifikasi tidak valid.' });
  }
  const current = await getPreferences(req.user.id);
  const next = { promo: promo ?? current.promo, reminder: reminder ?? current.reminder };
  await savePreferences(req.user.id, next);
  return res.json({ success: true, data: { configured: isPushConfigured(), ...next } });
}

export async function getPromoAudience(req, res) {
  return res.json({ success: true, data: { configured: isPushConfigured(), ...(await countPromoAudience()) } });
}

export async function broadcastPromo(req, res) {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  if (!title || title.length > PROMO_TITLE_MAX || !body || body.length > PROMO_BODY_MAX) {
    return res.status(400).json({
      success: false,
      message: `Judul wajib diisi (maksimal ${PROMO_TITLE_MAX} karakter) dan isi promo maksimal ${PROMO_BODY_MAX} karakter.`
    });
  }
  if (!isPushConfigured()) {
    return res.status(503).json({
      success: false,
      code: 'PUSH_NOT_CONFIGURED',
      message: 'Notifikasi belum aktif: FIREBASE_SERVICE_ACCOUNT belum dipasang di server.'
    });
  }
  return res.json({ success: true, data: await sendPromo({ title, body }) });
}
