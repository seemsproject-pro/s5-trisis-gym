// Wajib menjadi import pertama agar variabel .env dan ipv4first aktif sebelum modul lain dimuat
import './config/loadEnv.js';

import { validateSecurityConfig } from './config/security.js';
import { initModelInMemory } from './ml/modelLoader.js';
import app from './app.js';
import { pool, testConnection } from './config/db.js';
import { startReminderSchedule } from './services/notificationService.js';

// Validasi JWT_SECRET di awal startup
validateSecurityConfig();

// Muat model Random Forest JSON satu kali ke memori secara sinkron
const mlStatus = initModelInMemory();

/**
 * Resolusi port yang kompatibel penuh dengan LiteSpeed lsnode.js / Phusion Passenger
 * (yang dapat mengirim path Unix domain socket pada process.env.PORT) maupun TCP standar.
 */
function resolveListenTarget(rawPort) {
  const trimmed = String(rawPort ?? '').trim();
  if (!trimmed) return 3000;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  // Path Unix socket / named pipe dari LiteSpeed lsnode.js
  return trimmed;
}

const LISTEN_TARGET = resolveListenTarget(process.env.PORT);
const EXPLICIT_HOST = process.env.HOST ? String(process.env.HOST).trim() : '';

// Inisialisasi koneksi pool & skema MySQL tanpa top-level await (agar kompatibel dengan require(esm) pada Node 22 lsnode.js)
testConnection().catch((err) => {
  console.warn('[Database] Inisialisasi awal MySQL tertunda:', err?.code || 'DB_INIT_WARN');
});

startReminderSchedule();

function onServerListening() {
  console.log(`\n======================================================`);
  console.log(`TRISIS GYM NODE.JS PRODUCTION SERVER IS RUNNING`);
  console.log(`Listening : ${typeof LISTEN_TARGET === 'number' ? `port ${LISTEN_TARGET}` : 'unix-socket'}`);
  console.log(`Health    : /api/health & /api/ml/health`);
  console.log(`ML Engine : ${mlStatus.engineMode} (loaded=${mlStatus.modelLoaded}, trees=${mlStatus.nEstimators}, python=false)`);
  console.log(`======================================================\n`);
}

// Jangan mengirim argumen HOST kedua kecuali diminta eksplisit & target berupa port angka,
// agar monkey-patch Unix socket LiteSpeed lsnode.js berfungsi tanpa galat 503.
const server =
  typeof LISTEN_TARGET === 'number' && EXPLICIT_HOST
    ? app.listen(LISTEN_TARGET, EXPLICIT_HOST, onServerListening)
    : app.listen(LISTEN_TARGET, onServerListening);

let shuttingDown = false;

function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[Shutdown] Menerima sinyal ${signal}. Menutup server HTTP & pool MySQL dengan aman...`);

  const forceTimer = setTimeout(() => {
    console.error('[Shutdown] Batas waktu penutupan terlampaui, menghentikan proses.');
    process.exit(1);
  }, 8000);
  forceTimer.unref?.();

  server.close(async () => {
    try {
      await pool.end();
      console.log('[Shutdown] Pool koneksi MySQL dan HTTP server berhasil ditutup.');
      process.exit(0);
    } catch (err) {
      console.error('[Shutdown] Galat saat menutup pool MySQL:', err?.message || 'Unknown error');
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default app;
