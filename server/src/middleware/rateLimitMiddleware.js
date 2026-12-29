/**
 * Middleware Pembatasan Laju Request (Rate Limiter) — Trisis Gym API
 * Melindungi endpoint sensitif (auth, rekomendasi ML, Coach AI, dan admin)
 * dari penyalahgunaan / brute-force tanpa menambah dependency eksternal.
 */

export function createRateLimiter({
  windowMs = 60 * 1000,
  max = 60,
  message = 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.',
  keyGenerator = null
} = {}) {
  const store = new Map();

  function cleanupExpired(now) {
    if (store.size < 500) return;
    for (const [key, entry] of store.entries()) {
      if (now - entry.windowStart >= windowMs) {
        store.delete(key);
      }
    }
  }

  const middleware = (req, res, next) => {
    const now = Date.now();
    cleanupExpired(now);

    // req.ip mengikuti 'trust proxy'; jangan membaca X-Forwarded-For langsung karena bisa dipalsukan client
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const who = req.user?.id ? `user:${req.user.id}` : ip;

    const key = keyGenerator ? keyGenerator(req, ip) : `${who}:${req.baseUrl}${req.path}`;
    const entry = store.get(key);

    if (!entry || now - entry.windowStart >= windowMs) {
      store.set(key, { count: 1, windowStart: now });
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - 1)));
      return next();
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - entry.windowStart)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        message
      });
    }

    return next();
  };

  middleware.reset = () => store.clear();
  return middleware;
}

export const authRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_AUTH_MAX) || 60,
  message: 'Terlalu banyak permintaan autentikasi. Silakan tunggu beberapa menit.'
});

export const recommendationRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.RATE_LIMIT_REC_MAX) || 30,
  message: 'Batas permintaan rekomendasi tercapai. Coba lagi dalam 1 menit.'
});

export const coachRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.RATE_LIMIT_COACH_MAX) || 15,
  message: 'Batas permintaan konsultasi Coach AI tercapai. Coba lagi dalam 1 menit.'
});

export const notificationRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Terlalu banyak perubahan notifikasi. Coba lagi dalam 1 menit.'
});

export const workoutRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 90,
  message: 'Terlalu banyak perubahan catatan latihan. Coba lagi dalam 1 menit.'
});

export const adminRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.RATE_LIMIT_ADMIN_MAX) || 60,
  message: 'Terlalu banyak permintaan ke endpoint admin. Silakan tunggu sejenak.'
});
