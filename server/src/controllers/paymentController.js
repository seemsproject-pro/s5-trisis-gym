import crypto from 'crypto';
import fs from 'fs';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { pool, isDbConnected, withTransaction } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { wibDateKey, dbDateKey, shiftDateKey } from '../utils/dateUtils.js';
import { DEFAULT_CMS_SETTINGS } from './gymSettingsController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENV_PATH = path.resolve(__dirname, '../../.env');

const MIDTRANS_SIMULATOR_URL = 'https://simulator.sandbox.midtrans.com/';

let customHttpClient = null;

/**
 * Hook khusus pengujian terotomasi agar unit/integration test dapat menguji alur
 * Snap API & Core Status API Midtrans tanpa bergantung koneksi internet luar.
 */
export function setMidtransHttpClientForTest(fn) {
  customHttpClient = typeof fn === 'function' ? fn : null;
}

/**
 * Transport HTTPS berbasis IPv4 (family: 4) agar Node.js di Windows tidak gagal
 * akibat timeout resolusi IPv6 (undici TypeError: fetch failed) saat menghubungi Midtrans.
 */
function ipv4HttpsFetch(urlStr, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const bodyStr = options.body !== undefined ? String(options.body) : null;
    const headers = { ...(options.headers || {}) };
    if (bodyStr !== null && !headers['Content-Length'] && !headers['content-length']) {
      headers['Content-Length'] = Buffer.byteLength(bodyStr, 'utf-8');
    }

    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: options.method || 'GET',
        headers,
        family: 4,
        timeout: 15000
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf-8');
          const status = res.statusCode || 500;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            async text() {
              return text;
            },
            async json() {
              return text ? JSON.parse(text) : {};
            }
          });
        });
      }
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Koneksi ke server Midtrans melebihi batas waktu (timeout 15 detik).'));
    });

    if (bodyStr !== null) {
      req.write(bodyStr, 'utf-8');
    }
    req.end();
  });
}

function getHttpClient() {
  return customHttpClient || ipv4HttpsFetch;
}

function isPlaceholderKey(val) {
  const clean = String(val || '').trim();
  if (!clean) return true;
  const upper = clean.toUpperCase();
  return (
    upper.startsWith('REPLACE_') ||
    upper.startsWith('YOUR_') ||
    upper.startsWith('ISI_') ||
    upper.startsWith('GANTI_') ||
    clean === 'SB-Mid-server-xxxx' ||
    clean === 'SB-Mid-client-xxxx'
  );
}

/**
 * Membaca konfigurasi Midtrans secara dinamis.
 * Di mode development lokal, membaca ulang server/.env apabila kunci baru saja diisi
 * sehingga perubahan kunci Sandbox langsung terdeteksi tanpa perlu me-restart proses Node.
 */
export function getMidtransEnv() {
  let fileVars = {};
  if (process.env.NODE_ENV !== 'test' && process.env.MIDTRANS_TEST_OVERRIDE !== '1') {
    try {
      if (fs.existsSync(SERVER_ENV_PATH)) {
        fileVars = dotenv.parse(fs.readFileSync(SERVER_ENV_PATH, 'utf-8'));
      }
    } catch {
      fileVars = {};
    }
  }

  const pickVar = (name) => {
    if (process.env.NODE_ENV === 'test' || process.env.MIDTRANS_TEST_OVERRIDE === '1') {
      return String(process.env[name] ?? '').trim();
    }
    const fromFile = String(fileVars[name] ?? '').trim();
    if (fromFile) return fromFile;
    return String(process.env[name] ?? '').trim();
  };

  const rawIsProd = pickVar('MIDTRANS_IS_PRODUCTION').toLowerCase();
  const merchantId = pickVar('MIDTRANS_MERCHANT_ID');
  const clientKey = pickVar('MIDTRANS_CLIENT_KEY');
  const serverKey = pickVar('MIDTRANS_SERVER_KEY');
  const rawSignatureSecret = pickVar('MIDTRANS_SIGNATURE_SECRET_KEY');
  const signatureSecretKey = !isPlaceholderKey(rawSignatureSecret)
    ? rawSignatureSecret
    : serverKey;

  const isSandboxPrefixed =
    serverKey.startsWith('SB-Mid-') || clientKey.startsWith('SB-Mid-');

  const isProduction = isSandboxPrefixed
    ? false
    : rawIsProd === 'true' || rawIsProd === '1';

  const hasValidClientKey = !isPlaceholderKey(clientKey);
  const hasValidServerKey = !isPlaceholderKey(serverKey);
  const configured = hasValidClientKey && hasValidServerKey;

  const missingKeys = [];
  if (!hasValidClientKey) missingKeys.push('MIDTRANS_CLIENT_KEY');
  if (!hasValidServerKey) missingKeys.push('MIDTRANS_SERVER_KEY');

  const snapBaseUrl = isProduction
    ? 'https://app.midtrans.com'
    : 'https://app.sandbox.midtrans.com';
  const coreApiBaseUrl = isProduction
    ? 'https://api.midtrans.com'
    : 'https://api.sandbox.midtrans.com';
  const snapJsUrl = `${snapBaseUrl}/snap/snap.js`;

  return {
    configured,
    isProduction,
    environment: isProduction ? 'production' : 'sandbox',
    merchantId: isPlaceholderKey(merchantId) ? '' : merchantId,
    clientKey: hasValidClientKey ? clientKey : '',
    serverKey: hasValidServerKey ? serverKey : '',
    signatureSecretKey: !isPlaceholderKey(signatureSecretKey) ? signatureSecretKey : '',
    snapBaseUrl,
    coreApiBaseUrl,
    snapJsUrl,
    simulatorUrl: MIDTRANS_SIMULATOR_URL,
    missingKeys
  };
}

async function loadCurrentPlanSettings() {
  const local = localStore.getSettings() || {};
  let parsedCms = {};

  if (isDbConnected) {
    const [rows] = await pool.query('SELECT cms_json FROM gym_settings WHERE id = 1');
    if (rows.length > 0 && rows[0].cms_json) {
      try {
        parsedCms = typeof rows[0].cms_json === 'string'
          ? JSON.parse(rows[0].cms_json)
          : rows[0].cms_json;
      } catch {
        parsedCms = {};
      }
    }
  }

  const merged = {
    ...DEFAULT_CMS_SETTINGS,
    ...local,
    ...parsedCms
  };

  return {
    per_visit: {
      planId: 'per_visit',
      shortCode: 'PV',
      planName: String(merged.planPerVisitName || 'Paket Per-Visit (Harian)').trim(),
      grossAmount: Math.max(1000, Math.round(Number(merged.pricePerVisit ?? 25000))),
      durationDays: 1
    },
    bulanan: {
      planId: 'bulanan',
      shortCode: 'BLN',
      planName: String(merged.planMonthlyName || 'Paket Bulanan (Monthly Pass)').trim(),
      grossAmount: Math.max(1000, Math.round(Number(merged.priceMonthly ?? 100000))),
      durationDays: 30
    },
    tahunan: {
      planId: 'tahunan',
      shortCode: 'THN',
      planName: String(merged.planAnnualName || 'Paket Tahunan (Annual Pass)').trim(),
      grossAmount: Math.max(1000, Math.round(Number(merged.priceAnnual ?? 1200000))),
      durationDays: 365
    }
  };
}

async function resolveAuthoritativePlan(rawPlanId) {
  const normalized = String(rawPlanId || '').trim().toLowerCase();
  const aliasMap = {
    per_visit: 'per_visit',
    harian: 'per_visit',
    bulanan: 'bulanan',
    monthly: 'bulanan',
    reguler: 'bulanan',
    tahunan: 'tahunan',
    annual: 'tahunan'
  };
  const canonicalId = aliasMap[normalized];
  if (!canonicalId) return null;

  const catalog = await loadCurrentPlanSettings();
  return catalog[canonicalId] || null;
}

function buildMidtransBasicAuthHeader(serverKey) {
  const encoded = Buffer.from(`${serverKey}:`).toString('base64');
  return `Basic ${encoded}`;
}

/**
 * Menghitung signature resmi Midtrans Webhook Notification:
 * SHA512(order_id + status_code + gross_amount + ServerKey)
 */
export function computeMidtransSignature({ orderId, statusCode, grossAmount, serverKey }) {
  const payload = `${orderId}${statusCode}${grossAmount}${serverKey}`;
  return crypto.createHash('sha512').update(payload).digest('hex');
}

function verifySignatureSafe(expectedHex, receivedHex) {
  if (!expectedHex || !receivedHex) return false;
  const a = Buffer.from(String(expectedHex).toLowerCase(), 'utf-8');
  const b = Buffer.from(String(receivedHex).toLowerCase(), 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function classifyMidtransSettlement(transactionStatus, fraudStatus) {
  const txStatus = String(transactionStatus || '').trim().toLowerCase();
  const frStatus = String(fraudStatus || '').trim().toLowerCase();

  if (txStatus === 'settlement') {
    return 'paid';
  }
  if (txStatus === 'capture') {
    if (!frStatus || frStatus === 'accept') return 'paid';
    if (frStatus === 'challenge') return 'pending';
    return 'failed';
  }
  if (txStatus === 'pending' || txStatus === 'authorize') {
    return 'pending';
  }
  if (['deny', 'cancel', 'expire', 'failure', 'refund', 'partial_refund', 'chargeback'].includes(txStatus)) {
    return 'failed';
  }
  return 'pending';
}

// Status yang membatalkan pembayaran yang sebelumnya sudah lunas (refund sebagian tidak termasuk)
const REVERSAL_STATUSES = new Set(['refund', 'chargeback', 'cancel']);

// Order yang sudah di-refund/dibatalkan bersifat final; settlement yang datang terlambat diabaikan
function isReversedTransaction(tx) {
  return Number(tx.membership_activated) !== 1 && REVERSAL_STATUSES.has(tx.transaction_status);
}

/** Periode membership baru: diperpanjang dari sisa masa aktif bila masih berlaku */
function computePaidPeriod(existingMem, durationDays) {
  const startKey = wibDateKey();
  const currentEnd = existingMem?.status === 'active' ? dbDateKey(existingMem.end_date) : null;
  const baseKey = currentEnd && currentEnd > startKey ? currentEnd : startKey;
  return { startKey, endKey: shiftDateKey(baseKey, durationDays) };
}

/** Tarik kembali hari yang ditambahkan oleh pembayaran yang di-refund */
function computeReversedPeriod(mem, durationDays) {
  const endKey = shiftDateKey(dbDateKey(mem.end_date), -durationDays);
  return { endKey, status: mem.status === 'active' && endKey > wibDateKey() ? 'active' : 'expired' };
}

function reversedResult(tx, transactionStatus) {
  return {
    found: true,
    paid: false,
    alreadyActivated: false,
    outcome: 'failed',
    transactionStatus,
    paymentType: tx.payment_type,
    transaction: tx,
    membership: null
  };
}

/**
 * Mengaktifkan paket membership secara atomik & idempoten hanya ketika Midtrans
 * mengonfirmasi status pembayaran 'paid' (settlement / capture+accept).
 */
async function applyVerifiedMidtransResult({
  orderId,
  transactionStatus,
  fraudStatus,
  paymentType,
  transactionId,
  grossAmountFromGateway,
  rawPayload
}) {
  const normalizedTxStatus = String(transactionStatus || 'pending').trim().toLowerCase();
  const normalizedFraud = fraudStatus ? String(fraudStatus).trim().toLowerCase() : null;
  const outcome = classifyMidtransSettlement(normalizedTxStatus, normalizedFraud);
  const serializedRaw = rawPayload ? JSON.stringify(rawPayload).slice(0, 4000) : null;

  if (isDbConnected) {
    return withTransaction(async (conn) => {
      const [txRows] = await conn.query(
        'SELECT * FROM payment_transactions WHERE order_id = ? FOR UPDATE',
        [orderId]
      );
      if (txRows.length === 0) {
        return { found: false };
      }

      const tx = txRows[0];
      if (
        grossAmountFromGateway !== undefined &&
        grossAmountFromGateway !== null &&
        Math.round(Number(grossAmountFromGateway)) !== Number(tx.gross_amount)
      ) {
        return {
          found: true,
          amountMismatch: true,
          expectedAmount: Number(tx.gross_amount),
          receivedAmount: Math.round(Number(grossAmountFromGateway))
        };
      }

      if (isReversedTransaction(tx)) {
        return reversedResult(tx, tx.transaction_status);
      }

      if (Number(tx.membership_activated) === 1 && REVERSAL_STATUSES.has(normalizedTxStatus)) {
        const [memRows] = await conn.query(
          'SELECT id, status, end_date FROM memberships WHERE id = ? FOR UPDATE',
          [tx.membership_id]
        );
        if (memRows.length > 0) {
          const next = computeReversedPeriod(memRows[0], Math.max(1, Number(tx.duration_days || 30)));
          await conn.query('UPDATE memberships SET status = ?, end_date = ? WHERE id = ?', [
            next.status,
            next.endKey,
            tx.membership_id
          ]);
        }
        await conn.query(
          `UPDATE payment_transactions
           SET transaction_status = ?, membership_activated = 0, raw_response = COALESCE(?, raw_response)
           WHERE order_id = ?`,
          [normalizedTxStatus, serializedRaw, orderId]
        );
        return reversedResult(tx, normalizedTxStatus);
      }

      // Idempotensi: jika transaksi ini sudah pernah mengaktifkan membership, jangan gandakan!
      if (Number(tx.membership_activated) === 1) {
        const [memRows] = await conn.query(
          'SELECT id, plan_id, plan_name, status, start_date, end_date FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
          [tx.user_id]
        );
        const activeMem = memRows[0] || null;
        return {
          found: true,
          paid: true,
          alreadyActivated: true,
          outcome: 'paid',
          transactionStatus: tx.transaction_status,
          paymentType: paymentType || tx.payment_type,
          transaction: tx,
          membership: activeMem
        };
      }

      if (outcome !== 'paid') {
        await conn.query(
          `UPDATE payment_transactions
           SET transaction_status = ?,
               fraud_status = COALESCE(?, fraud_status),
               payment_type = COALESCE(?, payment_type),
               transaction_id = COALESCE(?, transaction_id),
               raw_response = COALESCE(?, raw_response)
           WHERE order_id = ?`,
          [normalizedTxStatus, normalizedFraud, paymentType || null, transactionId || null, serializedRaw, orderId]
        );

        return {
          found: true,
          paid: false,
          alreadyActivated: false,
          outcome,
          transactionStatus: normalizedTxStatus,
          paymentType: paymentType || tx.payment_type,
          transaction: {
            ...tx,
            transaction_status: normalizedTxStatus,
            payment_type: paymentType || tx.payment_type
          },
          membership: null
        };
      }

      // Outcome === 'paid': aktifkan atau perpanjang membership member di tabel memberships
      const durationDays = Math.max(1, Number(tx.duration_days || 30));

      const [existingMems] = await conn.query(
        'SELECT id, status, start_date, end_date FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
        [tx.user_id]
      );

      const { startKey: startDateSql, endKey: endDateSql } = computePaidPeriod(existingMems[0], durationDays);
      const noteText = `Midtrans ${orderId} (${paymentType || 'snap'})`.slice(0, 250);

      let membershipId;
      if (existingMems.length > 0) {
        membershipId = existingMems[0].id;
        await conn.query(
          `UPDATE memberships
           SET plan_id = ?,
               plan_name = ?,
               status = 'active',
               start_date = ?,
               end_date = ?,
               price_paid = ?,
               notes = ?
           WHERE id = ?`,
          [tx.plan_id, tx.plan_name, startDateSql, endDateSql, tx.gross_amount, noteText, membershipId]
        );
      } else {
        membershipId = `mem_${crypto.randomUUID()}`;
        await conn.query(
          `INSERT INTO memberships (id, user_id, plan_id, plan_name, status, start_date, end_date, price_paid, notes)
           VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
          [membershipId, tx.user_id, tx.plan_id, tx.plan_name, startDateSql, endDateSql, tx.gross_amount, noteText]
        );
      }

      await conn.query(
        `UPDATE payment_transactions
         SET transaction_status = ?,
             fraud_status = ?,
             payment_type = ?,
             transaction_id = ?,
             membership_id = ?,
             membership_activated = 1,
             paid_at = CURRENT_TIMESTAMP,
             raw_response = ?
         WHERE order_id = ?`,
        [
          normalizedTxStatus,
          normalizedFraud,
          paymentType || 'midtrans_snap',
          transactionId || null,
          membershipId,
          serializedRaw,
          orderId
        ]
      );

      return {
        found: true,
        paid: true,
        alreadyActivated: false,
        outcome: 'paid',
        transactionStatus: normalizedTxStatus,
        paymentType: paymentType || 'midtrans_snap',
        transaction: {
          ...tx,
          transaction_status: normalizedTxStatus,
          payment_type: paymentType || 'midtrans_snap',
          membership_id: membershipId,
          membership_activated: 1
        },
        membership: {
          id: membershipId,
          plan_id: tx.plan_id,
          plan_name: tx.plan_name,
          status: 'active',
          start_date: startDateSql,
          end_date: endDateSql,
          price_paid: tx.gross_amount
        }
      };
    });
  }

  // Fallback localStore (untuk mode test tanpa daemon MySQL)
  const tx = localStore.getPaymentTransactionByOrderId(orderId);
  if (!tx) {
    return { found: false };
  }

  if (
    grossAmountFromGateway !== undefined &&
    grossAmountFromGateway !== null &&
    Math.round(Number(grossAmountFromGateway)) !== Number(tx.gross_amount)
  ) {
    return {
      found: true,
      amountMismatch: true,
      expectedAmount: Number(tx.gross_amount),
      receivedAmount: Math.round(Number(grossAmountFromGateway))
    };
  }

  if (isReversedTransaction(tx)) {
    return reversedResult(tx, tx.transaction_status);
  }

  if (Number(tx.membership_activated) === 1 && REVERSAL_STATUSES.has(normalizedTxStatus)) {
    const mem = localStore.getMembershipByUserId(tx.user_id);
    if (mem && mem.id === tx.membership_id) {
      const next = computeReversedPeriod(mem, Math.max(1, Number(tx.duration_days || 30)));
      localStore.updateMembership(tx.user_id, { status: next.status, end_date: next.endKey });
    }
    localStore.savePaymentTransaction({
      order_id: orderId,
      transaction_status: normalizedTxStatus,
      membership_activated: 0,
      raw_response: serializedRaw
    });
    return reversedResult(tx, normalizedTxStatus);
  }

  if (Number(tx.membership_activated) === 1) {
    const activeMem = localStore.getMembershipByUserId(tx.user_id);
    return {
      found: true,
      paid: true,
      alreadyActivated: true,
      outcome: 'paid',
      transactionStatus: tx.transaction_status,
      paymentType: paymentType || tx.payment_type,
      transaction: tx,
      membership: activeMem
    };
  }

  if (outcome !== 'paid') {
    const updatedTx = localStore.savePaymentTransaction({
      order_id: orderId,
      transaction_status: normalizedTxStatus,
      fraud_status: normalizedFraud,
      payment_type: paymentType || tx.payment_type || null,
      transaction_id: transactionId || tx.transaction_id || null,
      raw_response: serializedRaw
    });
    return {
      found: true,
      paid: false,
      alreadyActivated: false,
      outcome,
      transactionStatus: normalizedTxStatus,
      paymentType: updatedTx.payment_type,
      transaction: updatedTx,
      membership: null
    };
  }

  const now = new Date();
  const durationDays = Math.max(1, Number(tx.duration_days || 30));
  const existingMem = localStore.getMembershipByUserId(tx.user_id);
  const { startKey: startDateSql, endKey: endDateSql } = computePaidPeriod(existingMem, durationDays);
  const membershipId = existingMem?.id || `mem_${crypto.randomUUID()}`;

  const savedMem = localStore.addMembership({
    id: membershipId,
    user_id: tx.user_id,
    plan_id: tx.plan_id,
    plan_name: tx.plan_name,
    status: 'active',
    start_date: startDateSql,
    end_date: endDateSql,
    price_paid: tx.gross_amount,
    notes: `Midtrans ${orderId} (${paymentType || 'snap'})`
  });

  const updatedTx = localStore.savePaymentTransaction({
    order_id: orderId,
    transaction_status: normalizedTxStatus,
    fraud_status: normalizedFraud,
    payment_type: paymentType || 'midtrans_snap',
    transaction_id: transactionId || null,
    membership_id: membershipId,
    membership_activated: 1,
    paid_at: now.toISOString(),
    raw_response: serializedRaw
  });

  return {
    found: true,
    paid: true,
    alreadyActivated: false,
    outcome: 'paid',
    transactionStatus: normalizedTxStatus,
    paymentType: updatedTx.payment_type,
    transaction: updatedTx,
    membership: savedMem
  };
}

/**
 * GET /api/payments/midtrans/config
 * Mengembalikan status kesiapan konfigurasi Midtrans Sandbox/Production & Client Key publik
 * (tidak pernah membocorkan MIDTRANS_SERVER_KEY ke frontend).
 */
export async function getMidtransConfig(req, res) {
  const cfg = getMidtransEnv();
  return res.json({
    success: true,
    data: {
      configured: cfg.configured,
      isProduction: cfg.isProduction,
      environment: cfg.environment,
      merchantId: cfg.merchantId || null,
      clientKey: cfg.clientKey || null,
      snapJsUrl: cfg.snapJsUrl,
      simulatorUrl: cfg.simulatorUrl,
      missingKeys: cfg.missingKeys
    }
  });
}

/**
 * POST /api/payments/midtrans/create-transaction
 * Membuat order baru di tabel payment_transactions dan meminta Snap Token resmi dari Midtrans.
 */
export async function createMidtransTransaction(req, res) {
  try {
    if (req.user?.role === 'admin') {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_CANNOT_PURCHASE',
        message: 'Pembelian paket membership hanya diperuntukkan bagi akun Member.'
      });
    }

    const plan = await resolveAuthoritativePlan(req.body?.planId);
    if (!plan) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PLAN_ID',
        message: 'Pilihan paket tidak valid. Pilih paket Per-Visit (Rp 25.000), Bulanan (Rp 100.000), atau Tahunan.'
      });
    }

    const cfg = getMidtransEnv();
    if (!cfg.configured) {
      return res.status(503).json({
        success: false,
        code: 'MIDTRANS_NOT_CONFIGURED',
        message: `Konfigurasi Midtrans Sandbox belum lengkap di server/.env (${cfg.missingKeys.join(', ')}).`,
        missingKeys: cfg.missingKeys
      });
    }

    const userId = req.user.id;
    let userRow = null;
    if (isDbConnected) {
      const [uRows] = await pool.query(
        'SELECT id, full_name, email, phone, member_id FROM users WHERE id = ? LIMIT 1',
        [userId]
      );
      userRow = uRows[0] || null;
    } else {
      userRow = localStore.findUserById(userId);
    }

    if (!userRow) {
      return res.status(404).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'Data akun member tidak ditemukan.'
      });
    }

    const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const orderId = `TRISIS-${plan.shortCode}-${Date.now()}-${randSuffix}`;
    const cleanPhone = String(userRow.phone || '')
      .replace(/[^\d+]/g, '')
      .slice(0, 19);

    const reqOrigin = String(req.headers?.origin || '').trim();
    const safeDynamicOrigin = /^https?:\/\/[a-zA-Z0-9.-]+(?::\d{2,5})?$/.test(reqOrigin)
      ? reqOrigin
      : '';
    const clientOrigin = String(
      safeDynamicOrigin || process.env.CLIENT_URL || 'http://localhost:5173'
    ).replace(/\/+$/, '');
    const snapPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: plan.grossAmount
      },
      item_details: [
        {
          id: plan.planId,
          price: plan.grossAmount,
          quantity: 1,
          name: plan.planName.slice(0, 50),
          category: 'Gym Membership',
          merchant_name: 'Trisis Gym Bogor'
        }
      ],
      customer_details: {
        first_name: String(userRow.full_name || 'Member Trisis').slice(0, 50),
        email: String(userRow.email || '').slice(0, 60),
        ...(cleanPhone && cleanPhone.length >= 8 ? { phone: cleanPhone } : {})
      },
      callbacks: {
        finish: `${clientOrigin}/?midtrans_order=${encodeURIComponent(orderId)}`
      },
      expiry: {
        unit: 'minutes',
        duration: 60
      }
    };

    const httpClient = getHttpClient();
    const snapRes = await httpClient(`${cfg.snapBaseUrl}/snap/v1/transactions`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: buildMidtransBasicAuthHeader(cfg.serverKey)
      },
      body: JSON.stringify(snapPayload)
    });

    const snapData = await snapRes.json().catch(() => ({}));
    if (!snapRes.ok || !snapData.token) {
      const errDetail = Array.isArray(snapData.error_messages)
        ? snapData.error_messages.join(' ')
        : snapData.status_message || `HTTP ${snapRes.status}`;
      return res.status(502).json({
        success: false,
        code: 'MIDTRANS_SNAP_REJECTED',
        message: `Midtrans menolak pembuatan transaksi (${errDetail}). Pastikan MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY berasal dari environment ${cfg.environment.toUpperCase()} yang sama.`,
        detail: errDetail
      });
    }

    const gatewayLabel = cfg.isProduction ? 'midtrans_production' : 'midtrans_sandbox';

    if (isDbConnected) {
      await pool.query(
        `INSERT INTO payment_transactions
         (order_id, user_id, plan_id, plan_name, gross_amount, duration_days, gateway, snap_token, redirect_url, transaction_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          orderId,
          userId,
          plan.planId,
          plan.planName,
          plan.grossAmount,
          plan.durationDays,
          gatewayLabel,
          snapData.token,
          snapData.redirect_url || null
        ]
      );
    } else {
      localStore.savePaymentTransaction({
        order_id: orderId,
        user_id: userId,
        plan_id: plan.planId,
        plan_name: plan.planName,
        gross_amount: plan.grossAmount,
        duration_days: plan.durationDays,
        gateway: gatewayLabel,
        snap_token: snapData.token,
        redirect_url: snapData.redirect_url || null,
        transaction_status: 'pending',
        membership_activated: 0
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Transaksi Midtrans Snap berhasil dibuat.',
      data: {
        orderId,
        snapToken: snapData.token,
        redirectUrl: snapData.redirect_url || null,
        planId: plan.planId,
        planName: plan.planName,
        grossAmount: plan.grossAmount,
        durationDays: plan.durationDays,
        transactionStatus: 'pending',
        environment: cfg.environment,
        clientKey: cfg.clientKey,
        snapJsUrl: cfg.snapJsUrl,
        simulatorUrl: cfg.simulatorUrl
      }
    });
  } catch (error) {
    console.error('createMidtransTransaction error:', error);
    return res.status(500).json({
      success: false,
      code: 'MIDTRANS_CREATE_FAILED',
      message: 'Gagal menghubungi layanan Midtrans Payment Gateway. Periksa koneksi internet Anda.'
    });
  }
}

/**
 * POST /api/payments/midtrans/verify
 * Memverifikasi status pembayaran langsung ke Midtrans Core API (GET /v2/{orderId}/status)
 * menggunakan MIDTRANS_SERVER_KEY di sisi server — tidak pernah mempercayai klaim client.
 */
export async function verifyMidtransTransaction(req, res) {
  try {
    const orderId = String(req.body?.orderId || req.params?.orderId || '').trim();
    if (!orderId) {
      return res.status(400).json({
        success: false,
        code: 'MISSING_ORDER_ID',
        message: 'Order ID transaksi wajib disertakan untuk verifikasi ke Midtrans.'
      });
    }

    let existingTx = null;
    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT * FROM payment_transactions WHERE order_id = ? LIMIT 1',
        [orderId]
      );
      existingTx = rows[0] || null;
    } else {
      existingTx = localStore.getPaymentTransactionByOrderId(orderId);
    }

    if (!existingTx) {
      return res.status(404).json({
        success: false,
        code: 'TRANSACTION_NOT_FOUND',
        message: 'Transaksi tidak ditemukan di database Trisis Gym.'
      });
    }

    if (existingTx.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_TRANSACTION_ACCESS',
        message: 'Anda tidak memiliki akses untuk memverifikasi transaksi milik akun lain.'
      });
    }

    const cfg = getMidtransEnv();
    if (!cfg.configured) {
      return res.status(503).json({
        success: false,
        code: 'MIDTRANS_NOT_CONFIGURED',
        message: 'Kunci API Midtrans belum dikonfigurasi di server.'
      });
    }

    const httpClient = getHttpClient();
    const statusRes = await httpClient(
      `${cfg.coreApiBaseUrl}/v2/${encodeURIComponent(orderId)}/status`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: buildMidtransBasicAuthHeader(cfg.serverKey)
        }
      }
    );

    const statusData = await statusRes.json().catch(() => ({}));
    const midtransStatusCode = String(statusData.status_code || statusRes.status);

    // Midtrans mengembalikan status_code "404" ketika popup Snap baru dibuka tetapi member belum memilih channel bayar
    if (midtransStatusCode === '404') {
      return res.json({
        success: true,
        paid: false,
        data: {
          orderId,
          paid: false,
          outcome: 'pending',
          transactionStatus: 'pending',
          paymentType: existingTx.payment_type || null,
          message: 'Menunggu pemilihan metode & penyelesaian pembayaran di Midtrans Snap.'
        }
      });
    }

    if (!statusRes.ok && !statusData.transaction_status) {
      return res.status(502).json({
        success: false,
        code: 'MIDTRANS_STATUS_ERROR',
        message: statusData.status_message || 'Gagal memeriksa status transaksi dari Midtrans.'
      });
    }

    const applied = await applyVerifiedMidtransResult({
      orderId,
      transactionStatus: statusData.transaction_status || 'pending',
      fraudStatus: statusData.fraud_status || null,
      paymentType: statusData.payment_type || null,
      transactionId: statusData.transaction_id || null,
      grossAmountFromGateway: statusData.gross_amount,
      rawPayload: statusData
    });

    if (applied.amountMismatch) {
      return res.status(400).json({
        success: false,
        code: 'GROSS_AMOUNT_MISMATCH',
        message: 'Nominal pembayaran dari gateway tidak sesuai dengan tagihan paket.'
      });
    }

    if (applied.paid) {
      const validUntilFormatted = applied.membership?.end_date
        ? new Date(applied.membership.end_date).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          })
        : '-';

      return res.json({
        success: true,
        paid: true,
        message: `Pembayaran ${existingTx.plan_name} terkonfirmasi oleh Midtrans! Membership Anda kini Aktif.`,
        data: {
          orderId,
          paid: true,
          outcome: 'paid',
          alreadyActivated: applied.alreadyActivated,
          transactionStatus: applied.transactionStatus,
          paymentType: applied.paymentType,
          planId: existingTx.plan_id,
          planName: existingTx.plan_name,
          grossAmount: Number(existingTx.gross_amount),
          validUntil: validUntilFormatted,
          simulatorUrl: cfg.simulatorUrl
        }
      });
    }

    const pendingMsg =
      applied.outcome === 'failed'
        ? `Transaksi berstatus "${applied.transactionStatus}" di Midtrans (dibatalkan/kedaluwarsa). Silakan buat pembayaran baru.`
        : `Status pembayaran di Midtrans saat ini masih "${applied.transactionStatus}". Selesaikan pembayaran terlebih dahulu lalu klik Konfirmasi Status.`;

    return res.json({
      success: true,
      paid: false,
      message: pendingMsg,
      data: {
        orderId,
        paid: false,
        outcome: applied.outcome,
        transactionStatus: applied.transactionStatus,
        paymentType: applied.paymentType || statusData.payment_type || null,
        vaNumbers: statusData.va_numbers || null,
        permataVaNumber: statusData.permata_va_number || null,
        billKey: statusData.bill_key || null,
        billerCode: statusData.biller_code || null,
        simulatorUrl: cfg.simulatorUrl
      }
    });
  } catch (error) {
    console.error('verifyMidtransTransaction error:', error);
    return res.status(500).json({
      success: false,
      code: 'MIDTRANS_VERIFY_FAILED',
      message: 'Gagal memverifikasi status pembayaran ke server Midtrans.'
    });
  }
}

/**
 * POST /api/payments/midtrans/notification
 * Endpoint resmi HTTP Webhook Notification dari server Midtrans.
 * Wajib memvalidasi SHA-512 signature_key sebelum memperbarui status transaksi / membership.
 */
export async function handleMidtransNotification(req, res) {
  try {
    const cfg = getMidtransEnv();
    if (!cfg.configured) {
      return res.status(503).json({
        success: false,
        code: 'MIDTRANS_NOT_CONFIGURED',
        message: 'Midtrans belum dikonfigurasi.'
      });
    }

    const body = req.body || {};
    const orderId = String(body.order_id || '').trim();
    const statusCode = String(body.status_code || '').trim();
    const grossAmount = String(body.gross_amount || '').trim();
    const signatureKey = String(body.signature_key || '').trim();

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_NOTIFICATION_PAYLOAD',
        message: 'Payload notifikasi Midtrans tidak lengkap.'
      });
    }

    const expectedSignature = computeMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      serverKey: cfg.signatureSecretKey || cfg.serverKey
    });

    if (!verifySignatureSafe(expectedSignature, signatureKey)) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_MIDTRANS_SIGNATURE',
        message: 'Signature notifikasi Midtrans tidak valid.'
      });
    }

    const applied = await applyVerifiedMidtransResult({
      orderId,
      transactionStatus: body.transaction_status || 'pending',
      fraudStatus: body.fraud_status || null,
      paymentType: body.payment_type || null,
      transactionId: body.transaction_id || null,
      grossAmountFromGateway: body.gross_amount,
      rawPayload: body
    });

    if (!applied.found) {
      return res.status(404).json({
        success: false,
        code: 'TRANSACTION_NOT_FOUND',
        message: 'Order ID tidak ditemukan.'
      });
    }

    if (applied.amountMismatch) {
      return res.status(400).json({
        success: false,
        code: 'GROSS_AMOUNT_MISMATCH',
        message: 'gross_amount tidak cocok dengan data order.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Notifikasi Midtrans diterima dan diproses.',
      data: {
        orderId,
        paid: Boolean(applied.paid),
        outcome: applied.outcome,
        transactionStatus: applied.transactionStatus,
        alreadyActivated: Boolean(applied.alreadyActivated)
      }
    });
  } catch (error) {
    console.error('handleMidtransNotification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses webhook notifikasi Midtrans.'
    });
  }
}

/**
 * GET /api/payments/my-transactions
 * Mengambil riwayat transaksi Midtrans milik member yang sedang login.
 */
export async function getMyPaymentTransactions(req, res) {
  try {
    const userId = req.user.id;
    let rows = [];

    if (isDbConnected) {
      const [dbRows] = await pool.query(
        `SELECT order_id, plan_id, plan_name, gross_amount, duration_days, gateway,
                payment_type, transaction_status, membership_activated, paid_at, created_at
         FROM payment_transactions
         WHERE user_id = ?
         ORDER BY created_at DESC
         LIMIT 20`,
        [userId]
      );
      rows = dbRows;
    } else {
      rows = localStore.getPaymentTransactionsByUserId(userId).slice(0, 20);
    }

    return res.json({
      success: true,
      data: rows.map((r) => ({
        orderId: r.order_id,
        planId: r.plan_id,
        planName: r.plan_name,
        grossAmount: Number(r.gross_amount),
        durationDays: Number(r.duration_days || 30),
        gateway: r.gateway,
        paymentType: r.payment_type || null,
        transactionStatus: r.transaction_status,
        membershipActivated: Boolean(r.membership_activated),
        paidAt: r.paid_at || null,
        createdAt: r.created_at
      }))
    });
  } catch (error) {
    console.error('getMyPaymentTransactions error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat transaksi pembayaran.'
    });
  }
}
