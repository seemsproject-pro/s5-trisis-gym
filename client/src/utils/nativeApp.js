/**
 * Helper integrasi Native Android / iOS (Capacitor)
 * Mendeteksi apakah web sedang berjalan di dalam aplikasi Android APK
 * serta menginisialisasi Status Bar gelap (#07080C), Splash Screen, dan tombol Back fisik Android.
 */

const NATIVE_SESSION_FLAG = 'trisis_native_android_session';

export function isRunningInNativeApp() {
  if (typeof window === 'undefined') return false;

  try {
    if (window.Capacitor?.isNativePlatform?.()) {
      return true;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') === 'android' || params.get('platform') === 'android') {
      sessionStorage.setItem(NATIVE_SESSION_FLAG, '1');
      return true;
    }
    if (sessionStorage.getItem(NATIVE_SESSION_FLAG) === '1') {
      return true;
    }
  } catch {
    // Abaikan bila sessionStorage dibatasi
  }
  return false;
}

/** Benar hanya di dalam APK (bukan sekadar web yang dibuka dengan ?app=android). */
export function isCapacitorNative() {
  return typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.() === true;
}

let googlePluginPromise = null;

function loadGooglePlugin(clientId) {
  if (!googlePluginPromise) {
    googlePluginPromise = import('@capawesome/capacitor-google-sign-in')
      .then(async ({ GoogleSignIn }) => {
        await GoogleSignIn.initialize({ clientId });
        // Dibungkus objek: proxy plugin Capacitor tidak boleh menjadi nilai resolve langsung dari Promise
        return { GoogleSignIn };
      })
      .catch((err) => {
        googlePluginPromise = null;
        throw err;
      });
  }
  return googlePluginPromise;
}

/** Membuka pemilih akun Google bawaan Android. Mengembalikan ID Token, atau null bila dibatalkan. */
export async function nativeGoogleSignIn(clientId) {
  try {
    const { GoogleSignIn } = await loadGooglePlugin(clientId);
    const result = await GoogleSignIn.signIn();
    if (!result?.idToken) throw new Error('ID Token kosong');
    return result.idToken;
  } catch (err) {
    switch (err?.code) {
      case 'SIGN_IN_CANCELED':
        return null;
      case 'NO_CREDENTIAL_AVAILABLE':
        throw new Error('Belum ada akun Google di HP ini. Tambahkan lewat Pengaturan, lalu coba lagi.', { cause: err });
      case 'PROVIDER_CONFIGURATION_ERROR':
        throw new Error('Layanan Google Play di HP ini belum aktif atau perlu diperbarui.', { cause: err });
      case 'UNIMPLEMENTED':
        throw new Error('Versi aplikasi ini sudah lama. Unduh versi terbaru di trisisgym.fit.', { cause: err });
      default:
        throw new Error('Login Google gagal dibuka. Coba lagi, atau masuk dengan email dan kata sandi.', { cause: err });
    }
  }
}

/** Menghapus akun Google yang terakhir dipilih agar tidak otomatis dipakai lagi setelah logout. */
export async function nativeGoogleSignOut(clientId) {
  try {
    const { GoogleSignIn } = await loadGooglePlugin(clientId);
    await GoogleSignIn.signOut();
  } catch {
    // Logout sesi Trisis Gym tetap berjalan walau layanan Google tidak tersedia
  }
}

export async function initNativeMobileBridge(onHardwareBack) {
  if (typeof window === 'undefined') return () => {};

  // Simpan penanda sesi native bila dibuka dari APK (?app=android)
  const isNative = isRunningInNativeApp();
  if (!isNative || !window.Capacitor?.isNativePlatform?.()) {
    return () => {};
  }

  let backListenerHandle = null;

  try {
    const [{ SystemBars, SystemBarsStyle }, { StatusBar }, { SplashScreen }, { App: CapApp }] = await Promise.all([
      import('@capacitor/core'),
      import('@capacitor/status-bar'),
      import('@capacitor/splash-screen'),
      import('@capacitor/app')
    ]);

    await StatusBar.setBackgroundColor({ color: '#07080C' }).catch(() => {});
    // Ikon jam, baterai, dan tombol navigasi HP dibuat putih walaupun HP memakai tema terang
    await SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => {});
    await SplashScreen.hide().catch(() => {});

    backListenerHandle = await CapApp.addListener('backButton', ({ canGoBack }) => {
      if (typeof onHardwareBack === 'function' && onHardwareBack() === true) {
        return;
      }
      if (canGoBack && window.history.length > 1) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
  } catch {
    // Aman diabaikan di browser web biasa
  }

  return () => {
    backListenerHandle?.remove?.();
  };
}
