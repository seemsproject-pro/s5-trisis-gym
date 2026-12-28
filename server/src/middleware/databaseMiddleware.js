import { waitForDatabase } from '../config/db.js';

/**
 * Menahan request API sampai inisialisasi MySQL selesai. Di produksi, request ditolak 503
 * bila MySQL tidak tersambung agar data tidak diam-diam masuk ke penyimpanan lokal.
 */
export function createDatabaseGate(waitFn = waitForDatabase) {
  return async (req, res, next) => {
    if (await waitFn()) return next();
    res.setHeader('Retry-After', '10');
    return res.status(503).json({
      success: false,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database sedang tidak tersambung. Silakan coba lagi sebentar.'
    });
  };
}

export const requireDatabaseReady = createDatabaseGate();
