import { apiService } from '../services/apiService.js';
import { isCapacitorNative } from './nativeApp.js';

// importance 5 = muncul sebagai pop-up di atas layar, 3 = masuk ke panel notifikasi dengan suara
const CHANNELS = [
  { id: 'checkin', name: 'Check-in', description: 'Konfirmasi setelah QR dipindai kasir', importance: 5 },
  { id: 'reminder', name: 'Pengingat', description: 'Masa aktif paket dan jadwal latihan', importance: 4 },
  { id: 'promo', name: 'Promo', description: 'Penawaran dari Trisis Gym', importance: 3 }
];

let deviceToken = null;

// Dibungkus objek: proxy plugin Capacitor tidak boleh menjadi nilai resolve langsung dari Promise
const loadPlugin = () => import('@capacitor/push-notifications').then(({ PushNotifications }) => ({ PushNotifications }));

/** APK versi lama belum membawa plugin notifikasi. */
export function isPushSupported() {
  return (
    isCapacitorNative() &&
    Boolean(window.Capacitor.PluginHeaders?.some((plugin) => plugin.name === 'PushNotifications'))
  );
}

export async function getPushPermission() {
  const { PushNotifications } = await loadPlugin();
  return (await PushNotifications.checkPermissions()).receive;
}

/**
 * Meminta izin bila perlu lalu mendaftarkan HP ini ke akun yang sedang masuk.
 * @param {(type: string) => void} onOpen dipanggil saat member mengetuk notifikasi
 * @returns {Promise<'enabled'|'denied'|'off'|'unsupported'>} 'off' berarti server belum memakai Firebase
 */
export async function enablePush(onOpen) {
  if (!isPushSupported()) return 'unsupported';
  const { configured } = await apiService.getNotificationPreferences();
  if (!configured) return 'off';

  const { PushNotifications } = await loadPlugin();
  await PushNotifications.removeAllListeners();
  await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    onOpen(notification?.data?.type);
  });
  await PushNotifications.addListener('registration', ({ value }) => {
    deviceToken = value;
    apiService.registerPushDevice(value).catch((err) => console.warn('Gagal mendaftarkan notifikasi:', err.message));
  });
  await PushNotifications.addListener('registrationError', ({ error }) => {
    console.warn('Firebase menolak pendaftaran notifikasi:', error);
  });

  if ((await PushNotifications.requestPermissions()).receive !== 'granted') return 'denied';
  await Promise.all(CHANNELS.map((channel) => PushNotifications.createChannel(channel)));
  await PushNotifications.register();
  return 'enabled';
}

/** Dipanggil sebelum logout, selagi sesi masih berlaku, supaya HP ini berhenti menerima notifikasi akun tersebut. */
export async function disablePush() {
  if (!isPushSupported()) return;
  try {
    if (deviceToken) await apiService.removePushDevice(deviceToken);
  } catch {
    // Token tetap dimatikan di HP; server melepasnya saat pengiriman berikutnya ditolak
  }
  try {
    const { PushNotifications } = await loadPlugin();
    await PushNotifications.unregister();
  } catch {
    // Logout tidak boleh gagal karena notifikasi
  }
  deviceToken = null;
}
