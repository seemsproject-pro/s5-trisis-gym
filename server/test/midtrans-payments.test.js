import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { invokeApp, extractSessionCookie } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_midtrans_${crypto.randomUUID()}.json`);
const TEST_JWT_SECRET = `test_jwt_secret_${crypto.randomBytes(24).toString('hex')}`;
const TEST_ADMIN_PASSWORD = `Adm_${crypto.randomBytes(8).toString('hex')}!`;
const TEST_MEMBER_PASSWORD = `Mem_${crypto.randomBytes(8).toString('hex')}!`;
const MOCK_SERVER_KEY = 'SB-Mid-server-TestKeyTrisisGym2026';
const MOCK_CLIENT_KEY = 'SB-Mid-client-TestKeyTrisisGym2026';

process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.ADMIN_SEED_PASSWORD = TEST_ADMIN_PASSWORD;
process.env.MEMBER_SEED_PASSWORD = TEST_MEMBER_PASSWORD;
process.env.MIDTRANS_IS_PRODUCTION = 'false';
process.env.MIDTRANS_MERCHANT_ID = '';
process.env.MIDTRANS_CLIENT_KEY = '';
process.env.MIDTRANS_SERVER_KEY = '';
process.env.MIDTRANS_SIGNATURE_SECRET_KEY = '';

const { default: app } = await import('../src/app.js');
const { localStore } = await import('../src/config/localStore.js');
const {
  setMidtransHttpClientForTest,
  computeMidtransSignature
} = await import('../src/controllers/paymentController.js');

let adminCookie = '';
let member1Cookie = '';
let member2Cookie = '';

test.before(async () => {
  localStore.resetCache();
  localStore.get();

  const adminLogin = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'x-portal-context': 'admin' },
    body: { email: 'admin@trisisgym.com', password: TEST_ADMIN_PASSWORD }
  });
  assert.equal(adminLogin.status, 200);
  adminCookie = extractSessionCookie(adminLogin);

  const reg1 = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    headers: { 'x-portal-context': 'member' },
    body: {
      name: 'Member Midtrans 25K',
      email: 'midtrans.25k@example.com',
      phone: '081234567801',
      password: 'PasswordKuat123!'
    }
  });
  assert.equal(reg1.status, 201);
  member1Cookie = extractSessionCookie(reg1);

  const reg2 = await invokeApp(app, {
    method: 'POST',
    url: '/api/auth/register',
    headers: { 'x-portal-context': 'member' },
    body: {
      name: 'Member Midtrans 100K',
      email: 'midtrans.100k@example.com',
      phone: '081234567802',
      password: 'PasswordKuat123!'
    }
  });
  assert.equal(reg2.status, 201);
  member2Cookie = extractSessionCookie(reg2);
});

test.after(() => {
  setMidtransHttpClientForTest(null);
  try {
    if (fs.existsSync(TEST_DB_FILE)) fs.unlinkSync(TEST_DB_FILE);
  } catch {
    // ignore cleanup error
  }
});

test('1. Konfigurasi Midtrans melaporkan configured=false sebelum kunci diisi dan tidak pernah membocorkan serverKey setelah diisi', async () => {
  const unconfiguredRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/payments/midtrans/config',
    headers: { cookie: member1Cookie }
  });
  assert.equal(unconfiguredRes.status, 200);
  assert.equal(unconfiguredRes.json?.data?.configured, false);
  assert.ok(unconfiguredRes.json?.data?.missingKeys.includes('MIDTRANS_SERVER_KEY'));

  const blockedCreate = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/create-transaction',
    headers: { cookie: member1Cookie },
    body: { planId: 'per_visit' }
  });
  assert.equal(blockedCreate.status, 503);
  assert.equal(blockedCreate.json?.code, 'MIDTRANS_NOT_CONFIGURED');

  // Aktifkan kunci Sandbox untuk pengujian berikutnya
  process.env.MIDTRANS_MERCHANT_ID = 'G998877665';
  process.env.MIDTRANS_CLIENT_KEY = MOCK_CLIENT_KEY;
  process.env.MIDTRANS_SERVER_KEY = MOCK_SERVER_KEY;

  const configuredRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/payments/midtrans/config',
    headers: { cookie: member1Cookie }
  });
  assert.equal(configuredRes.status, 200);
  assert.equal(configuredRes.json?.data?.configured, true);
  assert.equal(configuredRes.json?.data?.environment, 'sandbox');
  assert.equal(configuredRes.json?.data?.clientKey, MOCK_CLIENT_KEY);
  assert.equal(configuredRes.json?.data?.serverKey, undefined);
});

test('2. Pembayaran Per-Visit Rp 25.000 membuat Snap Token, mengabaikan manipulasi harga client, dan baru mengaktifkan member saat Midtrans mengembalikan settlement', async () => {
  let capturedSnapPayload = null;
  let simulatedMidtransStatus = 'pending';

  setMidtransHttpClientForTest(async (url, options = {}) => {
    if (url.endsWith('/snap/v1/transactions')) {
      capturedSnapPayload = JSON.parse(options.body);
      return {
        ok: true,
        status: 201,
        async json() {
          return {
            token: 'snap_tok_per_visit_25000',
            redirect_url: 'https://app.sandbox.midtrans.com/snap/v4/redirection/snap_tok_per_visit_25000'
          };
        }
      };
    }

    if (url.includes('/v2/') && url.endsWith('/status')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            status_code: simulatedMidtransStatus === 'settlement' ? '200' : '201',
            transaction_id: 'mid-trx-25k-001',
            order_id: capturedSnapPayload.transaction_details.order_id,
            gross_amount: '25000.00',
            payment_type: 'qris',
            transaction_status: simulatedMidtransStatus,
            fraud_status: 'accept'
          };
        }
      };
    }

    throw new Error(`Unexpected URL: ${url}`);
  });

  // Admin dilarang membeli paket member
  const adminBlocked = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/create-transaction',
    headers: { cookie: adminCookie, 'x-portal-context': 'admin' },
    body: { planId: 'per_visit' }
  });
  assert.equal(adminBlocked.status, 403);

  // Paket tidak valid ditolak 400
  const invalidPlan = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/create-transaction',
    headers: { cookie: member1Cookie },
    body: { planId: 'paket_gratis' }
  });
  assert.equal(invalidPlan.status, 400);

  // Client mencoba mengirim grossAmount palsu Rp 1 -> server wajib tetap memakai Rp 25.000
  const createRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/create-transaction',
    headers: { cookie: member1Cookie },
    body: { planId: 'per_visit', grossAmount: 1, price: 1 }
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.json?.data?.grossAmount, 25000);
  assert.equal(capturedSnapPayload?.transaction_details?.gross_amount, 25000);
  assert.equal(createRes.json?.data?.snapToken, 'snap_tok_per_visit_25000');

  const orderId = createRes.json?.data?.orderId;
  assert.ok(orderId.startsWith('TRISIS-PV-'));

  // Member lain tidak boleh memverifikasi order milik member1 (403)
  const crossUserVerify = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/verify',
    headers: { cookie: member2Cookie },
    body: { orderId }
  });
  assert.equal(crossUserVerify.status, 403);

  // Selama status Midtrans masih 'pending', membership TIDAK boleh aktif
  const pendingVerify = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/verify',
    headers: { cookie: member1Cookie },
    body: { orderId }
  });
  assert.equal(pendingVerify.status, 200);
  assert.equal(pendingVerify.json?.paid, false);

  const meWhilePending = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: member1Cookie }
  });
  assert.equal(meWhilePending.json?.user?.hasPaid, false);
  assert.equal(meWhilePending.json?.user?.status, 'Belum Aktif');

  // Setelah member membayar di Midtrans Sandbox -> status berubah 'settlement'
  simulatedMidtransStatus = 'settlement';
  const settledVerify = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/verify',
    headers: { cookie: member1Cookie },
    body: { orderId }
  });
  assert.equal(settledVerify.status, 200);
  assert.equal(settledVerify.json?.paid, true);
  assert.equal(settledVerify.json?.data?.alreadyActivated, false);

  // Pemanggilan verifikasi kedua harus idempoten (alreadyActivated: true)
  const secondVerify = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/verify',
    headers: { cookie: member1Cookie },
    body: { orderId }
  });
  assert.equal(secondVerify.status, 200);
  assert.equal(secondVerify.json?.paid, true);
  assert.equal(secondVerify.json?.data?.alreadyActivated, true);

  // Status sesi member1 sekarang Aktif
  const meAfterPaid = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: member1Cookie }
  });
  assert.equal(meAfterPaid.json?.user?.hasPaid, true);
  assert.equal(meAfterPaid.json?.user?.status, 'Aktif');
  assert.equal(meAfterPaid.json?.user?.planId, 'per_visit');
});

test('3. Pembayaran Bulanan Rp 100.000 terkonfirmasi melalui Webhook Notification resmi Midtrans dengan validasi SHA-512 signature_key', async () => {
  setMidtransHttpClientForTest(async (url) => {
    if (url.endsWith('/snap/v1/transactions')) {
      return {
        ok: true,
        status: 201,
        async json() {
          return {
            token: 'snap_tok_bulanan_100000',
            redirect_url: 'https://app.sandbox.midtrans.com/snap/v4/redirection/snap_tok_bulanan_100000'
          };
        }
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const createRes = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/create-transaction',
    headers: { cookie: member2Cookie },
    body: { planId: 'bulanan' }
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.json?.data?.grossAmount, 100000);
  const orderId = createRes.json?.data?.orderId;
  assert.ok(orderId.startsWith('TRISIS-BLN-'));

  // Webhook dengan signature palsu wajib ditolak 401
  const forgedWebhook = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/notification',
    body: {
      order_id: orderId,
      status_code: '200',
      gross_amount: '100000.00',
      transaction_status: 'settlement',
      payment_type: 'bank_transfer',
      signature_key: '0'.repeat(128)
    }
  });
  assert.equal(forgedWebhook.status, 401);
  assert.equal(forgedWebhook.json?.code, 'INVALID_MIDTRANS_SIGNATURE');

  // Webhook resmi dengan signature SHA-512 valid mengaktifkan membership Bulanan Rp 100.000
  const validSig = computeMidtransSignature({
    orderId,
    statusCode: '200',
    grossAmount: '100000.00',
    serverKey: MOCK_SERVER_KEY
  });

  const validWebhook = await invokeApp(app, {
    method: 'POST',
    url: '/api/payments/midtrans/notification',
    body: {
      order_id: orderId,
      status_code: '200',
      gross_amount: '100000.00',
      transaction_id: 'mid-trx-100k-002',
      transaction_status: 'settlement',
      fraud_status: 'accept',
      payment_type: 'bank_transfer',
      signature_key: validSig
    }
  });
  assert.equal(validWebhook.status, 200);
  assert.equal(validWebhook.json?.data?.paid, true);

  const meMember2 = await invokeApp(app, {
    method: 'GET',
    url: '/api/auth/me',
    headers: { cookie: member2Cookie }
  });
  assert.equal(meMember2.json?.user?.hasPaid, true);
  assert.equal(meMember2.json?.user?.status, 'Aktif');
  assert.equal(meMember2.json?.user?.planId, 'bulanan');

  // Riwayat transaksi member2 tercatat di /api/payments/my-transactions
  const historyRes = await invokeApp(app, {
    method: 'GET',
    url: '/api/payments/my-transactions',
    headers: { cookie: member2Cookie }
  });
  assert.equal(historyRes.status, 200);
  assert.equal(historyRes.json?.data?.length, 1);
  assert.equal(historyRes.json?.data?.[0]?.orderId, orderId);
  assert.equal(historyRes.json?.data?.[0]?.grossAmount, 100000);
  assert.equal(historyRes.json?.data?.[0]?.membershipActivated, true);
});

test('4. Refund penuh mencabut membership, dan notifikasi settlement lama tidak mengaktifkannya kembali', async () => {
  const send = (orderId, transactionStatus) =>
    invokeApp(app, {
      method: 'POST',
      url: '/api/payments/midtrans/notification',
      body: {
        order_id: orderId,
        status_code: '200',
        gross_amount: '100000.00',
        transaction_status: transactionStatus,
        signature_key: computeMidtransSignature({
          orderId,
          statusCode: '200',
          grossAmount: '100000.00',
          serverKey: MOCK_SERVER_KEY
        })
      }
    });
  const me = async () =>
    (await invokeApp(app, { method: 'GET', url: '/api/auth/me', headers: { cookie: member2Cookie } })).json?.user;

  const user = await me();
  const firstEnd = localStore.getMembershipByUserId(user.id).end_date;
  const [firstOrder] = localStore.getPaymentTransactionsByUserId(user.id);

  // Perpanjangan kedua lalu di-refund: sisa masa aktif dari pembayaran pertama tetap utuh
  const secondOrderId = 'TRISIS-BLN-REFUND-TEST';
  localStore.savePaymentTransaction({
    ...firstOrder,
    order_id: secondOrderId,
    membership_id: null,
    membership_activated: 0,
    transaction_status: 'pending'
  });
  assert.equal((await send(secondOrderId, 'settlement')).json?.data?.paid, true);
  assert.ok(localStore.getMembershipByUserId(user.id).end_date > firstEnd);
  assert.equal((await send(secondOrderId, 'partial_refund')).json?.data?.paid, true);
  assert.equal((await send(secondOrderId, 'refund')).json?.data?.paid, false);
  assert.equal(localStore.getMembershipByUserId(user.id).end_date, firstEnd);
  assert.equal((await me()).hasPaid, true);

  // Refund berulang tidak memotong dua kali
  await send(secondOrderId, 'refund');
  assert.equal(localStore.getMembershipByUserId(user.id).end_date, firstEnd);

  // Refund yang tiba lebih dulu daripada settlement juga final
  const lateOrderId = 'TRISIS-BLN-LATE-TEST';
  localStore.savePaymentTransaction({
    ...firstOrder,
    order_id: lateOrderId,
    membership_id: null,
    membership_activated: 0,
    transaction_status: 'pending'
  });
  await send(lateOrderId, 'refund');
  assert.equal((await send(lateOrderId, 'settlement')).json?.data?.paid, false);
  assert.equal(localStore.getMembershipByUserId(user.id).end_date, firstEnd);

  // Refund pembayaran pertama -> membership tidak aktif, dan replay settlement ditolak
  await send(firstOrder.order_id, 'refund');
  assert.equal((await me()).hasPaid, false);
  assert.equal((await send(firstOrder.order_id, 'settlement')).json?.data?.paid, false);
  assert.equal((await me()).hasPaid, false);
});
