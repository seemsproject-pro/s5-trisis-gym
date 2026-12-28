/**
 * Google Cloud Console OAuth 2.0 & Google Identity Services (GIS) Helper
 * Menggunakan Google Identity Services resmi (ID Token JWT terverifikasi server via google-auth-library).
 * Catatan: OAuth Client ID (*.apps.googleusercontent.com) adalah pengenal publik, bukan secret.
 */

import { isCapacitorNative, nativeGoogleSignIn, nativeGoogleSignOut } from './nativeApp.js';

export const HARDCODED_GOOGLE_CLIENT_ID =
  '248186594719-50j0kdl1p3838eumsmsv4md4fj2tc668.apps.googleusercontent.com';

export function getGoogleClientId() {
  return String(import.meta.env.VITE_GOOGLE_CLIENT_ID || HARDCODED_GOOGLE_CLIENT_ID).trim();
}

export function setGoogleClientId() {
  // Client ID dikelola melalui environment / Google Cloud Console
}

export function isGoogleClientConfigured() {
  return Boolean(getGoogleClientId());
}

/**
 * Mematikan auto-select Google Identity Services saat logout agar sesi Google sebelumnya
 * benar-benar terputus dari website dan tidak otomatis masuk ulang.
 */
export function disableGoogleAutoSelect() {
  if (isCapacitorNative()) {
    nativeGoogleSignOut(getGoogleClientId());
    return;
  }
  try {
    if (typeof window !== 'undefined' && window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect?.();
      window.google.accounts.id.cancel?.();
    }
  } catch {
    // Abaikan jika SDK GIS belum dimuat
  }
}

/**
 * Menunggu Google Identity Services SDK selesai dimuat dari https://accounts.google.com/gsi/client
 */
export function waitForGoogleGsi(timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google.accounts.id);
      return;
    }

    const start = Date.now();
    const timer = setInterval(() => {
      if (window.google?.accounts?.id) {
        clearInterval(timer);
        resolve(window.google.accounts.id);
      } else if (Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        reject(new Error('Google Identity Services SDK tidak dapat dimuat. Periksa koneksi internet atau ad-blocker.'));
      }
    }, 100);
  });
}

const GOOGLE_G_LOGO =
  '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

/**
 * Google memblokir login OAuth di dalam WebView, jadi di aplikasi Android tombolnya memanggil
 * pemilih akun Google bawaan HP. Hasilnya tetap ID Token yang diverifikasi server seperti di web.
 */
function renderNativeGoogleButton(containerEl, { clientId, onCredential, onError, text }) {
  const label = text === 'signup_with' ? 'Daftar dengan Google' : 'Masuk dengan Google';
  const button = document.createElement('button');
  button.type = 'button';
  button.className =
    'w-full max-w-[380px] min-h-[48px] px-3 whitespace-nowrap rounded-full bg-white text-zinc-900 text-sm font-semibold inline-flex items-center justify-center gap-3 active:scale-[0.98] transition-transform disabled:opacity-60';
  button.innerHTML = `${GOOGLE_G_LOGO}<span>${label}</span>`;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const idToken = await nativeGoogleSignIn(clientId);
      if (idToken) onCredential?.(idToken);
    } catch (err) {
      onError?.(err);
    } finally {
      button.disabled = false;
    }
  });
  containerEl.replaceChildren(button);
}

let initializedClientId = null;
let activeCredentialCallback = null;
let activeErrorCallback = null;

/**
 * Merender tombol resmi "Sign in with Google" dari Google Cloud Console (GIS)
 * yang mengembalikan ID Token (credential) asli bertanda tangan Google.
 * Responsif penuh di layar mobile sempit (320px–430px) tanpa memanggil initialize() berulang.
 */
export async function renderGoogleSignInButton(containerEl, { onCredential, onError, text = 'signin_with' } = {}) {
  const clientId = getGoogleClientId();
  if (!clientId) {
    if (onError) onError(new Error('Google OAuth Client ID belum dikonfigurasi.'));
    return false;
  }

  if (isCapacitorNative()) {
    if (!containerEl) return false;
    renderNativeGoogleButton(containerEl, { clientId, onCredential, onError, text });
    return true;
  }

  try {
    const gsi = await waitForGoogleGsi();
    if (!containerEl) return false;

    activeCredentialCallback = onCredential;
    activeErrorCallback = onError;

    if (initializedClientId !== clientId) {
      gsi.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) {
            if (activeCredentialCallback) activeCredentialCallback(response.credential);
          } else if (activeErrorCallback) {
            activeErrorCallback(new Error('Google tidak mengembalikan ID Token yang valid.'));
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true
      });
      initializedClientId = clientId;
    }

    containerEl.innerHTML = '';
    const measuredWidth = Math.floor(containerEl.clientWidth || 280);
    const containerWidth = Math.min(Math.max(measuredWidth, 200), 380);

    gsi.renderButton(containerEl, {
      type: 'standard',
      theme: 'filled_black',
      size: 'large',
      text,
      shape: 'pill',
      logo_alignment: 'left',
      width: containerWidth,
      locale: 'id'
    });

    return true;
  } catch (err) {
    if (onError) onError(err);
    return false;
  }
}

/**
 * Helper OAuth2 popup untuk pra-isi nama & email pada form registrasi dari akun Google asli.
 */
export function triggerGoogleOAuth({ onSuccess, onError }) {
  const clientId = getGoogleClientId();

  if (!window.google?.accounts?.oauth2) {
    if (onError) onError(new Error('Google Identity Services SDK sedang dimuat. Coba klik kembali sesaat lagi.'));
    return;
  }

  try {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'email profile openid',
      prompt: 'select_account',
      error_callback: () => {
        if (onError) {
          onError(new Error('Popup Google OAuth dibatalkan atau origin domain belum terdaftar di Google Cloud Console.'));
        }
      },
      callback: async (tokenResponse) => {
        if (tokenResponse.error) {
          if (onError) onError(new Error(`Autentikasi Google gagal: ${tokenResponse.error}`));
          return;
        }

        try {
          const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
          });

          if (!res.ok) {
            throw new Error('Gagal mengambil data profil dari Google API.');
          }

          const userInfo = await res.json();
          if (onSuccess) {
            onSuccess({
              email: userInfo.email,
              name: userInfo.name,
              picture: userInfo.picture,
              googleId: userInfo.sub
            });
          }
        } catch (fetchErr) {
          if (onError) onError(fetchErr);
        }
      }
    });

    tokenClient.requestAccessToken();
  } catch (err) {
    if (onError) onError(err);
  }
}
