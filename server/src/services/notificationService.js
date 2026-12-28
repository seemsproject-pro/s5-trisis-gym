import { isDbConnected } from '../config/db.js';
import { isProductionEnv } from '../config/security.js';
import { wibDateKey, wibTime } from '../utils/dateUtils.js';
import { isPushConfigured, sendPush } from './pushSender.js';
import {
  claimReminder,
  getDeviceTokens,
  getPromoDevices,
  getReminderCandidates,
  releaseReminder,
  removeDevice
} from './notificationStore.js';

const SEND_BATCH_SIZE = 20;
const MEMBERSHIP_NOTICE_DAYS = 3;
const TRAINING_GAP_DAYS = 5;
const REMINDER_START_HOUR = 9;
const REMINDER_END_HOUR = 20;
const REMINDER_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const REMINDER_FIRST_CHECK_MS = 60 * 1000;

async function sendToDevices(tokens, message) {
  let sent = 0;
  for (let i = 0; i < tokens.length; i += SEND_BATCH_SIZE) {
    const results = await Promise.all(
      tokens.slice(i, i + SEND_BATCH_SIZE).map(async (token) => {
        const result = await sendPush(token, message);
        if (result === 'unregistered') await removeDevice(token);
        return result;
      })
    );
    sent += results.filter((result) => result === 'sent').length;
  }
  return sent;
}

/** Dipanggil tanpa ditunggu setelah presensi tersimpan; kegagalannya tidak boleh menggagalkan presensi. */
export async function notifyCheckIn(userId, timeLabel) {
  if (!isPushConfigured()) return;
  try {
    await sendToDevices(await getDeviceTokens(userId), {
      type: 'checkin',
      channel: 'checkin',
      title: 'Check-in berhasil',
      body: `Tercatat pukul ${timeLabel}. Selamat latihan!`,
      urgent: true,
      ttlSeconds: 600
    });
  } catch (err) {
    console.error('notifyCheckIn error:', err?.code || err?.message);
  }
}

function daysBetween(fromKey, toKey) {
  return Math.round((Date.parse(toKey) - Date.parse(fromKey)) / 86400000);
}

/** Pengingat paling penting untuk satu member hari ini, atau null. */
function pickReminder(member, today) {
  const daysLeft = daysBetween(today, member.endDate);
  if (daysLeft < 0) return null;

  if (daysLeft === 0) {
    return {
      key: `membership-last:${member.membershipId}:${member.endDate}`,
      type: 'membership',
      title: 'Hari terakhir paket Anda',
      body: `${member.planName} berakhir hari ini. Perpanjang supaya latihan tidak terputus.`
    };
  }
  if (daysLeft <= MEMBERSHIP_NOTICE_DAYS) {
    return {
      key: `membership-soon:${member.membershipId}:${member.endDate}`,
      type: 'membership',
      title: 'Paket Anda hampir habis',
      body: `${member.planName} habis ${daysLeft} hari lagi. Perpanjang supaya latihan tidak terputus.`
    };
  }

  const lastActive = member.lastCheckIn || member.startDate;
  const gap = daysBetween(lastActive, today);
  if (gap < TRAINING_GAP_DAYS) return null;
  return {
    key: `training:${member.userId}:${lastActive}`,
    type: 'training',
    title: 'Yuk, latihan lagi!',
    body: `Sudah ${gap} hari sejak latihan terakhir Anda. Sesi singkat hari ini juga berarti.`
  };
}

/**
 * Aman dipanggil berulang kali: tiap pengingat dicatat, jadi hanya terkirim sekali.
 */
export async function runDailyReminders(now = new Date()) {
  if (!isPushConfigured()) return;
  const hour = Number(wibTime(now).slice(0, 2));
  if (hour < REMINDER_START_HOUR || hour >= REMINDER_END_HOUR) return;

  const today = wibDateKey(now);
  for (const member of await getReminderCandidates()) {
    const reminder = pickReminder(member, today);
    if (!reminder || !(await claimReminder(reminder.key, member.userId))) continue;
    const { key, ...message } = reminder;
    const sent = await sendToDevices(await getDeviceTokens(member.userId), { ...message, channel: 'reminder' });
    if (sent === 0) await releaseReminder(key);
  }
}

export async function countPromoAudience() {
  const devices = await getPromoDevices();
  return { devices: devices.length, members: new Set(devices.map((d) => d.userId)).size };
}

export async function sendPromo({ title, body }) {
  const tokens = (await getPromoDevices()).map((d) => d.token);
  const sent = await sendToDevices(tokens, { type: 'promo', channel: 'promo', title, body });
  return { total: tokens.length, sent, failed: tokens.length - sent };
}

/**
 * Memeriksa pengingat tak lama setelah server menyala lalu tiap 30 menit. Bila hosting menidurkan server,
 * pengingat hari itu tetap terkirim begitu server bangun oleh kunjungan pertama.
 */
export function startReminderSchedule() {
  let running = false;
  const check = async () => {
    if (running || (isProductionEnv() && !isDbConnected)) return;
    running = true;
    try {
      await runDailyReminders();
    } catch (err) {
      console.error('Pengingat harian gagal:', err?.code || err?.message);
    } finally {
      running = false;
    }
  };
  setTimeout(check, REMINDER_FIRST_CHECK_MS).unref();
  setInterval(check, REMINDER_CHECK_INTERVAL_MS).unref();
}
