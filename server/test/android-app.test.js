import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { invokeApp } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_android_${crypto.randomUUID()}.json`);
process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.ADMIN_SEED_PASSWORD = crypto.randomBytes(12).toString('hex');
process.env.MEMBER_SEED_PASSWORD = crypto.randomBytes(12).toString('hex');

const CLIENT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client');
const DIST_DIR = path.join(CLIENT_DIR, 'dist');

// import.meta.env hanya ada di Vite; di Node diganti objek kosong agar Client ID bawaan dipakai
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.endsWith('/client/src/utils/googleAuth.js')) return result;
    return { ...result, source: String(result.source).replaceAll('import.meta.env', '({})') };
  }
});

/**
 * Meniru jembatan Capacitor yang disuntikkan APK. Plugin Google dan @capacitor/core yang dipakai tetap asli;
 * hanya sisi Android-nya (nativePromise) yang diganti.
 */
const android = { calls: [], signIn: async () => ({ idToken: 'token-google' }), initialize: async () => {} };
const method = (name) => ({ name, rtype: 'promise' });
const nativeCapacitor = {
  isNativePlatform: () => true,
  Plugins: {},
  PluginHeaders: [{ name: 'GoogleSignIn', methods: ['initialize', 'signIn', 'signOut'].map(method) }],
  nativePromise: async (plugin, name, options) => {
    android.calls.push({ plugin, name, options });
    return android[name]?.(options);
  }
};
globalThis.window = globalThis;
globalThis.androidBridge = { postMessage() {} };
globalThis.Capacitor = nativeCapacitor;

const { default: app } = await import('../src/app.js');
const { nativeGoogleSignIn, isCapacitorNative } = await import('../../client/src/utils/nativeApp.js');
const { renderGoogleSignInButton, disableGoogleAutoSelect, getGoogleClientId } = await import(
  '../../client/src/utils/googleAuth.js'
);
const { readApkResponse, ANDROID_APK_URL } = await import('../../client/src/utils/appDownload.js');

const failWith = (code) => async () => {
  throw Object.assign(new Error('native error'), { code });
};

test.beforeEach(() => {
  android.calls.length = 0;
  android.signIn = async () => ({ idToken: 'token-google' });
  android.initialize = async () => {};
});

test.after(() => {
  fs.rmSync(TEST_DB_FILE, { force: true });
});

// Urutan penting: tes ini harus yang pertama karena plugin yang berhasil dimuat disimpan untuk panggilan berikutnya
test('1. Login bisa dicoba lagi setelah plugin Google gagal disiapkan', async () => {
  android.initialize = failWith('LAIN');
  await assert.rejects(nativeGoogleSignIn('client-web'), /Login Google gagal dibuka/);

  android.initialize = async () => {};
  assert.equal(await nativeGoogleSignIn('client-web'), 'token-google');
  assert.equal(android.calls.find((call) => call.name === 'initialize').options.clientId, 'client-web');
});

test('2. Membatalkan pemilih akun Google bukan error', async () => {
  android.signIn = failWith('SIGN_IN_CANCELED');
  assert.equal(await nativeGoogleSignIn('client-web'), null);
});

test('3. Kegagalan login Google menjelaskan apa yang harus dilakukan member', async () => {
  for (const [code, message] of [
    ['NO_CREDENTIAL_AVAILABLE', /Belum ada akun Google/],
    ['PROVIDER_CONFIGURATION_ERROR', /Google Play/],
    ['UNIMPLEMENTED', /Unduh versi terbaru/],
    ['LAIN', /masuk dengan email/]
  ]) {
    android.signIn = failWith(code);
    await assert.rejects(nativeGoogleSignIn('client-web'), message, code);
  }
  android.signIn = async () => ({ idToken: '' });
  await assert.rejects(nativeGoogleSignIn('client-web'), /Login Google gagal/);
});

function mountButton(options) {
  const created = [];
  globalThis.document = {
    createElement: () => {
      const element = { addEventListener: (type, handler) => (element[`on${type}`] = handler) };
      created.push(element);
      return element;
    }
  };
  const container = { children: [], replaceChildren: (...nodes) => (container.children = nodes) };
  return renderGoogleSignInButton(container, options).then((ok) => ({ ok, button: container.children[0] }));
}

test('4. Tombol di aplikasi mengirim ID Token ke proses login memakai Client ID web', async () => {
  const received = [];
  const { ok, button } = await mountButton({ onCredential: (token) => received.push(token), text: 'signin_with' });
  assert.equal(ok, true);
  assert.match(button.innerHTML, /Masuk dengan Google/);

  await button.onclick();
  assert.deepEqual(received, ['token-google']);
  assert.equal(button.disabled, false);
});

test('5. Tombol yang dibatalkan tidak memicu login maupun pesan error, dan yang gagal meneruskan error', async () => {
  const events = [];
  const { button } = await mountButton({
    onCredential: () => events.push('login'),
    onError: (err) => events.push(err.message),
    text: 'signup_with'
  });
  assert.match(button.innerHTML, /Daftar dengan Google/);

  android.signIn = failWith('SIGN_IN_CANCELED');
  await button.onclick();
  assert.deepEqual(events, []);

  android.signIn = failWith('PROVIDER_CONFIGURATION_ERROR');
  await button.onclick();
  assert.equal(events.length, 1);
  assert.match(events[0], /Google Play/);
  assert.equal(button.disabled, false);
});

test('6. Logout di aplikasi melepas akun Google yang terakhir dipilih', async () => {
  disableGoogleAutoSelect();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(android.calls.map((call) => call.name), ['signOut']);
  assert.match(getGoogleClientId(), /\.apps\.googleusercontent\.com$/);
});

test('7. Browser biasa tidak dianggap aplikasi walau dibuka dengan ?app=android', () => {
  globalThis.Capacitor = { isNativePlatform: () => false };
  globalThis.location = { search: '?app=android' };
  try {
    assert.equal(isCapacitorNative(), false);
  } finally {
    globalThis.Capacitor = nativeCapacitor;
    delete globalThis.location;
  }
  assert.equal(isCapacitorNative(), true);
});

test('8. Tombol unduh hanya muncul bila server benar-benar mengirim file APK', () => {
  const reply = (status, headers) => new Response(null, { status, headers });
  const hidden = { available: false, sizeLabel: '' };

  assert.deepEqual(readApkResponse(reply(404, { 'content-type': 'text/plain' })), hidden);
  assert.deepEqual(readApkResponse(reply(200, { 'content-type': 'text/html; charset=utf-8' })), hidden);
  assert.deepEqual(
    readApkResponse(
      reply(200, { 'content-type': 'application/vnd.android.package-archive', 'content-length': '13973914' })
    ),
    { available: true, sizeLabel: '13,3 MB' }
  );
  assert.deepEqual(readApkResponse(reply(200, { 'content-type': 'application/octet-stream' })), {
    available: true,
    sizeLabel: ''
  });
});

const withoutBuild = fs.existsSync(DIST_DIR) ? false : 'client/dist belum ada, jalankan build client dulu';

test('9. APK yang belum ada dijawab 404, bukan halaman web yang terunduh sebagai APK', { skip: withoutBuild }, async () => {
  const res = await invokeApp(app, { url: `/tidak-ada-${crypto.randomUUID()}.apk` });
  assert.equal(res.status, 404);
  assert.doesNotMatch(String(res.headers['content-type']), /html/);

  const page = await invokeApp(app, { url: '/member' });
  assert.equal(page.status, 200);
  assert.match(String(page.headers['content-type']), /html/);
});

test('10. APK yang ada dikirim utuh dengan tipe yang dikenali Android', { skip: withoutBuild }, async () => {
  const name = `uji-${crypto.randomUUID()}.apk`;
  const file = path.join(DIST_DIR, name);
  fs.writeFileSync(file, 'isi-apk-uji');
  try {
    const res = await invokeApp(app, { url: `/${name}` });
    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'application/vnd.android.package-archive');
    assert.equal(res.text, 'isi-apk-uji');
  } finally {
    fs.rmSync(file, { force: true });
  }
  assert.equal(ANDROID_APK_URL, '/TrisisGym.apk');
});
