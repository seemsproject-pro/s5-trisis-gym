/**
 * Google Cloud Console OAuth 2.0 & Google Identity Services (GIS) Helper
 * Menggunakan Google Identity Services resmi (ID Token JWT terverifikasi server via google-auth-library).
 * Catatan: OAuth Client ID (*.apps.googleusercontent.com) adalah pengenal publik, bukan secret.
 */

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
