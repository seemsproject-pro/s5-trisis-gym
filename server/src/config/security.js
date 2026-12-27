import crypto from 'crypto';

export const SESSION_COOKIE_NAME = 'trisis_session';
export const ADMIN_SESSION_COOKIE_NAME = 'trisis_admin_session';
export const MEMBER_SESSION_COOKIE_NAME = 'trisis_member_session';
export const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 jam

const INSECURE_DEFAULT_SECRETS = new Set([
  'trisis_gym_secret_jwt_key_bogor_2026',
  'example_session_secret_change_in_production',
  'change_me_min_32_chars_random_secret',
  'replace_with_strong_random_secret',
  'changeme',
  'secret',
  'jwt_secret'
]);

let ephemeralDevSecret = null;

export function isProductionEnv() {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

/**
 * Mengambil JWT_SECRET secara ketat dari environment variable.
 * Di lingkungan produksi, server wajib menolak start bila JWT_SECRET kosong,
 * terlalu pendek (< 16 karakter), atau menggunakan nilai default/contoh.
 */
export function getJwtSecret() {
  const raw = String(process.env.JWT_SECRET || '').trim();
  const isProd = isProductionEnv();

  const isWeakOrDefault =
    !raw ||
    raw.length < 16 ||
    INSECURE_DEFAULT_SECRETS.has(raw.toLowerCase());

  if (isWeakOrDefault) {
    if (isProd) {
      throw new Error(
        'KONFIGURASI KEAMANAN TIDAK VALID: Environment variable JWT_SECRET wajib diisi nilai acak minimal 16 karakter (bukan nilai default) di lingkungan produksi.'
      );
    }
    if (!ephemeralDevSecret) {
      ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
      console.warn(
        '[Security] JWT_SECRET belum disetel atau memakai nilai default. Menggunakan kunci acak sementara khusus mode development/test.'
      );
    }
    return ephemeralDevSecret;
  }

  return raw;
}

export function validateSecurityConfig() {
  getJwtSecret();
}

const DEFAULT_PUBLIC_GOOGLE_CLIENT_ID =
  '248186594719-50j0kdl1p3838eumsmsv4md4fj2tc668.apps.googleusercontent.com';

export function getGoogleClientId() {
  return String(
    process.env.GOOGLE_CLIENT_ID ||
      process.env.VITE_GOOGLE_CLIENT_ID ||
      DEFAULT_PUBLIC_GOOGLE_CLIENT_ID
  ).trim();
}

/**
 * Mengambil password seed awal dari environment variable.
 * Tidak ada kredensial admin/member yang di-hardcode di kode sumber.
 */
export function getSeedPassword(envKey) {
  const fromEnv = String(process.env[envKey] || '').trim();
  if (fromEnv) return fromEnv;

  // Jika env belum diisi saat inisialisasi store baru, buat password acak kuat
  // sehingga tidak ada password default statis yang bisa ditebak.
  return crypto.randomBytes(24).toString('base64url');
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function buildCookieString(name, value, maxAgeSeconds) {
  const isProd = isProductionEnv();
  const attributes = [
    `${name}=${value ? encodeURIComponent(value) : ''}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`
  ];
  if (maxAgeSeconds <= 0) {
    attributes.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  }
  if (isProd) {
    attributes.push('Secure');
  }
  return attributes.join('; ');
}

export function setSessionCookie(res, token, role = null) {
  const cookies = [buildCookieString(SESSION_COOKIE_NAME, token, SESSION_MAX_AGE_SECONDS)];
  if (role === 'admin') {
    cookies.push(buildCookieString(ADMIN_SESSION_COOKIE_NAME, token, SESSION_MAX_AGE_SECONDS));
  } else if (role === 'member') {
    cookies.push(buildCookieString(MEMBER_SESSION_COOKIE_NAME, token, SESSION_MAX_AGE_SECONDS));
  }
  res.setHeader('Set-Cookie', cookies.length === 1 ? cookies[0] : cookies);
}

export function clearSessionCookie(res, scope = 'all') {
  const cookies = [];
  if (scope === 'admin') {
    cookies.push(buildCookieString(ADMIN_SESSION_COOKIE_NAME, '', 0));
    cookies.push(buildCookieString(SESSION_COOKIE_NAME, '', 0));
  } else if (scope === 'member') {
    cookies.push(buildCookieString(MEMBER_SESSION_COOKIE_NAME, '', 0));
    cookies.push(buildCookieString(SESSION_COOKIE_NAME, '', 0));
  } else {
    cookies.push(buildCookieString(SESSION_COOKIE_NAME, '', 0));
    cookies.push(buildCookieString(ADMIN_SESSION_COOKIE_NAME, '', 0));
    cookies.push(buildCookieString(MEMBER_SESSION_COOKIE_NAME, '', 0));
  }
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Set-Cookie', cookies);
}

export const CHECKIN_TOKEN_WINDOW_SEC = 60;

function computeCheckInHmac(subject, bucket) {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(`trisis_checkin:${subject}:${bucket}`)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
}

export function generateCheckInToken(subject, nowMs = Date.now(), windowSec = CHECKIN_TOKEN_WINDOW_SEC) {
  const windowMs = windowSec * 1000;
  const bucket = Math.floor(nowMs / windowMs);
  const sig = computeCheckInHmac(subject, bucket);
  const bucketStr = bucket.toString(36).toUpperCase();
  const expiresAtMs = (bucket + 1) * windowMs;
  const expiresInSeconds = Math.max(1, Math.ceil((expiresAtMs - nowMs) / 1000));

  return {
    token: `TRISIS-DYN-${bucketStr}-${sig}`,
    bucket,
    expiresInSeconds,
    validUntil: new Date(expiresAtMs).toISOString(),
    windowSeconds: windowSec
  };
}

export function verifyCheckInToken(rawToken, subject, nowMs = Date.now(), windowSec = CHECKIN_TOKEN_WINDOW_SEC) {
  if (!rawToken || typeof rawToken !== 'string') return false;
  const clean = rawToken.trim().toUpperCase();
  const match = clean.match(/^TRISIS-DYN-([0-9A-Z]+)-([0-9A-F]{16})$/);
  if (!match) return false;

  const tokenBucket = parseInt(match[1], 36);
  const providedSig = match[2];
  const currentBucket = Math.floor(nowMs / (windowSec * 1000));

  // Izinkan jendela aktif saat ini atau 1 jendela sebelumnya (toleransi batas detik ke-59 -> 00)
  if (!Number.isFinite(tokenBucket) || tokenBucket < currentBucket - 1 || tokenBucket > currentBucket) {
    return false;
  }

  const expectedSig = computeCheckInHmac(subject, tokenBucket);
  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
