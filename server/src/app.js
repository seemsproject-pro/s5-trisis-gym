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
import mlRoutes from './routes/ml.js';
import { isDbConnected } from './config/db.js';
import { requireDatabaseReady } from './middleware/databaseMiddleware.js';
import { isProductionEnv } from './config/security.js';
import { getModelLoadStatus } from './ml/modelLoader.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST_PATH = path.resolve(__dirname, '../../client/dist');

const app = express();
// Jumlah proxy tepercaya di depan Node; jangan dinaikkan melebihi jumlah proxy sebenarnya
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS) || 1);

function buildAllowedOrigins() {
  const origins = new Set();

  const rawLists = [
    process.env.CORS_ORIGIN,
    process.env.CLIENT_URL,
    process.env.ALLOWED_ORIGINS
  ];

  for (const raw of rawLists) {
    if (!raw) continue;
    for (const item of String(raw).split(',')) {
      const clean = item.trim().replace(/\/+$/, '');
      if (clean) origins.add(clean);
    }
  }

  if (!isProductionEnv()) {
    origins.add('http://localhost:3000');
    origins.add('http://localhost:5000');
    origins.add('http://localhost:5173');
    origins.add('http://localhost:5174');
    origins.add('http://127.0.0.1:5173');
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
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host)
    );
  } catch {
    return false;
  }
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Request same-origin (frontend disajikan dari domain Express yang sama) tidak mengirim Origin silang
      if (!origin) return callback(null, true);
      const normalizedOrigin = String(origin).trim().replace(/\/+$/, '');
      const allowedOrigins = buildAllowedOrigins();
      if (allowedOrigins.has('*') || allowedOrigins.has(normalizedOrigin) || isAllowedDevNetworkOrigin(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Endpoint Health Check Utama (Tanpa membocorkan credential, path internal, atau stack trace)
app.get('/api/health', (req, res) => {
  const mlStatus = getModelLoadStatus();
  res.json({
    status: mlStatus.modelLoaded ? 'ok' : 'degraded',
    server: 'active',
    message: 'Backend Node.js Express Trisis Gym Aktif',
    nodeRuntime: true,
    pythonUsed: false,
    modelLoaded: mlStatus.modelLoaded,
    modelTrees: mlStatus.nEstimators,
    mlService: 'node_json_rf_ensemble',
    databaseConnected: Boolean(isDbConnected),
    database: isDbConnected ? 'mysql_connected' : 'disconnected',
    storage: isDbConnected ? 'mysql' : 'local_fallback',
    timestamp: new Date().toISOString()
  });
});

// Mount API Routes
app.use('/api/ml', mlRoutes);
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

// Sajikan Static Build Frontend React/Vite (client/dist) dalam satu aplikasi Node.js Hostinger
if (fs.existsSync(CLIENT_DIST_PATH)) {
  app.use(express.static(CLIENT_DIST_PATH));

  // File APK yang belum tersedia harus 404, bukan index.html yang terunduh sebagai aplikasi rusak
  app.get(/\.apk$/i, (req, res) => {
    res.status(404).type('text/plain').send('File aplikasi belum tersedia.');
  });

  // SPA Routing Fallback untuk refresh pada /login, /admin, /member, /profil, /profil/edit
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
    res.sendFile(path.join(CLIENT_DIST_PATH, 'index.html'));
  });
}

// 404 Handler untuk endpoint API yang tidak dikenal
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.path} tidak ditemukan.`
  });
});

// Error Handler Production Aman (tanpa pernah membocorkan stack trace ke klien)
app.use((err, req, res, _next) => {
  console.error('[Server Error]:', err?.message || 'Internal Server Error');
  res.status(err?.status || 500).json({
    success: false,
    message: isProductionEnv()
      ? 'Terjadi kesalahan internal pada server.'
      : err?.message || 'Terjadi kesalahan internal pada server.'
  });
});

export default app;
