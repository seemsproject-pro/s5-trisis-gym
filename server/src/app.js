import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import authRoutes from './routes/authRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import checkinRoutes from './routes/checkinRoutes.js';
import gymSettingsRoutes from './routes/gymSettingsRoutes.js';
import membershipRoutes from './routes/membershipRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import coachRoutes from './routes/coachRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import workoutRoutes from './routes/workoutRoutes.js';
import { isDbConnected } from './config/db.js';
import { requireDatabaseReady } from './middleware/databaseMiddleware.js';
import { isProductionEnv } from './config/security.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST_PATH = path.resolve(__dirname, '../../client/dist');

const app = express();
// Jumlah proxy tepercaya di depan Node; jangan dinaikkan melebihi jumlah proxy sebenarnya
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS) || 1);

function buildAllowedOrigins() {
  const origins = new Set([
    'https://client-nine-lake-10.vercel.app'
  ]);

  if (process.env.CLIENT_URL) {
    origins.add(process.env.CLIENT_URL.trim());
  }
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL.trim()}`);
  }
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    origins.add(`https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}`);
  }
  if (process.env.ALLOWED_ORIGINS) {
    for (const o of process.env.ALLOWED_ORIGINS.split(',')) {
      const clean = o.trim();
      if (clean) origins.add(clean);
    }
  }
  if (!isProductionEnv()) {
    origins.add('http://localhost:5173');
    origins.add('http://localhost:5174');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:5000');
  }
  return origins;
}

// Middleware Keamanan HTTP Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api/auth')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});

function isAllowedDevNetworkOrigin(origin) {
  if (isProductionEnv() || !origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    // Izinkan akses dari perangkat HP di jaringan Wi-Fi / LAN yang sama maupun tunnel dev lokal
    const isPrivateLan =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host);
    const isDevTunnel =
      host.endsWith('.ngrok-free.app') ||
      host.endsWith('.ngrok.io') ||
      host.endsWith('.trycloudflare.com') ||
      host.endsWith('.loca.lt');
    return isPrivateLan || isDevTunnel;
  } catch {
    return false;
  }
}

app.use(cors({
  origin: (origin, callback) => {
    // Izinkan request same-origin / server-to-server tanpa header Origin
    if (!origin) return callback(null, true);
    const allowedOrigins = buildAllowedOrigins();
    if (allowedOrigins.has(origin) || isAllowedDevNetworkOrigin(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Backend API Trisis Gym Berjalan Normal',
    storage: isDbConnected ? 'mysql' : 'tmp-fallback',
    database: isDbConnected ? 'mysql_connected' : 'local_persistent_store',
    mlService: process.env.PYTHON_ML_URL ? 'python_microservice_configured' : 'embedded_json_artifact',
    timestamp: new Date().toISOString()
  });
});

// Mount Routes
app.use('/api', requireDatabaseReady);
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/checkins', checkinRoutes);
app.use('/api/gym-settings', gymSettingsRoutes);
app.use('/api/memberships', membershipRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/coach', coachRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/workouts', workoutRoutes);

// Serve Frontend Production Build (client/dist) untuk Single-Tunnel Lokal (non-Vercel)
if (!process.env.VERCEL && fs.existsSync(CLIENT_DIST_PATH)) {
  app.use(express.static(CLIENT_DIST_PATH));

  // File APK yang belum tersedia harus 404, bukan index.html yang terunduh sebagai aplikasi rusak
  app.get(/\.apk$/i, (req, res) => {
    res.status(404).type('text/plain').send('File aplikasi belum tersedia.');
  });

  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(CLIENT_DIST_PATH, 'index.html'));
  });
}

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.path} tidak ditemukan.`
  });
});

// Error Handler (tidak pernah membocorkan stack trace ke klien)
app.use((err, req, res, _next) => {
  console.error('[Server Error]:', err.message);
  res.status(err.status || 500).json({
    success: false,
    message: isProductionEnv()
      ? 'Terjadi kesalahan internal pada server.'
      : (err.message || 'Terjadi kesalahan internal pada server.')
  });
});

export default app;
