import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Muat konfigurasi environment dari root hosting-deploy/.env maupun server/.env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const { validateSecurityConfig } = await import('./config/security.js');
const { initModelInMemory } = await import('./ml/modelLoader.js');
const { default: app } = await import('./app.js');
const { pool, testConnection } = await import('./config/db.js');

// Validasi JWT_SECRET (menolak start di NODE_ENV=production jika kosong atau default)
validateSecurityConfig();

// Muat model Random Forest JSON satu kali ke memori sebelum menerima request
const mlStatus = initModelInMemory();

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

await testConnection();

const server = app.listen(PORT, HOST, () => {
  console.log(`\n======================================================`);
  console.log(`TRISIS GYM NODE.JS PRODUCTION SERVER IS RUNNING`);
  console.log(`Listening : http://${HOST}:${PORT}`);
  console.log(`Health    : /api/health & /api/ml/health`);
  console.log(`ML Engine : ${mlStatus.engineMode} (loaded=${mlStatus.modelLoaded}, trees=${mlStatus.nEstimators}, python=false)`);
  console.log(`======================================================\n`);
});

let shuttingDown = false;

async function gracefulShutdown(signal) {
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
