import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.includes('/client/src/')) return result;
    return { ...result, source: String(result.source).replaceAll('import.meta.env', '({})') };
  }
});

/** Jembatan Capacitor tiruan; plugin notifikasi dan kode aplikasi yang dites tetap asli. */
const TOKEN = 'token-hp:'.padEnd(140, 'x');
const bridge = { calls: [], listeners: {}, permission: 'prompt', answer: 'granted' };
const replies = {
  checkPermissions: () => ({ receive: bridge.permission }),
  requestPermissions: () => ({ receive: (bridge.permission = bridge.answer) }),
  register: () => setImmediate(() => bridge.listeners.registration?.({ value: TOKEN }))
};
const methods = ['checkPermissions', 'requestPermissions', 'register', 'unregister', 'createChannel', 'removeAllListeners'];
globalThis.window = globalThis;
globalThis.location = { hostname: 'trisisgym.fit', pathname: '/member', search: '', hash: '' };
globalThis.androidBridge = { postMessage() {} };
globalThis.Capacitor = {
  isNativePlatform: () => true,
  Plugins: {},
  PluginHeaders: [
    {
      name: 'PushNotifications',
      methods: [...methods.map((name) => ({ name, rtype: 'promise' })), { name: 'addListener' }, { name: 'removeListener' }]
    }
  ],
  nativePromise: async (plugin, name, options) => {
    bridge.calls.push({ name, options });
    return replies[name]?.();
  },
  nativeCallback: (plugin, name, options, callback) => {
    if (name === 'addListener') bridge.listeners[options.eventName] = callback;
    return Promise.resolve('1');
  }
};

const requests = [];
let configured = true;
globalThis.fetch = async (url, init = {}) => {
  requests.push({ url, method: init.method || 'GET', body: init.body && JSON.parse(init.body) });
  return new Response(JSON.stringify({ success: true, data: { configured, promo: true, reminder: true } }));
};

const { enablePush, disablePush, isPushSupported } = await import('../../client/src/utils/pushNotifications.js');
const { nextCheckInState } = await import('../../client/src/utils/checkInWatcher.js');

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
/** Menunggu HP benar-benar terdaftar, bukan menebak lamanya, supaya tetap andal saat komputer sibuk. */
const waitForRegistration = async () => {
  for (let i = 0; i < 250 && !requests.some((r) => r.url === '/api/notifications/device'); i += 1) await settle();
};
const called = (name) => bridge.calls.filter((c) => c.name === name);

test.beforeEach(() => {
  bridge.calls.length = 0;
  bridge.listeners = {};
  bridge.permission = 'prompt';
  bridge.answer = 'granted';
  requests.length = 0;
  configured = true;
});

test('1. Setelah diizinkan, HP didaftarkan ke server dan ketukan notifikasi membuka halaman yang tepat', async () => {
  const opened = [];
  assert.equal(await enablePush((type) => opened.push(type)), 'enabled');
  await waitForRegistration();
  assert.deepEqual(requests.find((r) => r.url === '/api/notifications/device').body, { token: TOKEN });
  assert.deepEqual(called('createChannel').map((c) => c.options.id).sort(), ['checkin', 'promo', 'reminder']);

  bridge.listeners.pushNotificationActionPerformed({ notification: { data: { type: 'promo' } } });
  assert.deepEqual(opened, ['promo']);
});

test('2. Kalau izin ditolak, HP tidak didaftarkan', async () => {
  bridge.answer = 'denied';
  assert.equal(await enablePush(() => {}), 'denied');
  await settle();
  assert.equal(called('register').length, 0);
});

test('3. Izin tidak diminta selama Firebase belum dipasang di server', async () => {
  configured = false;
  assert.equal(await enablePush(() => {}), 'off');
  assert.equal(called('requestPermissions').length, 0);
});

test('4. Logout melepas HP dari akun di server lalu mematikan token di HP', async () => {
  await enablePush(() => {});
  await waitForRegistration();
  requests.length = 0;
  await disablePush();
  assert.deepEqual(requests.map((r) => [r.url, r.body]), [['/api/notifications/device/remove', { token: TOKEN }]]);
  assert.equal(called('unregister').length, 1);
});

test('5. Aplikasi versi lama dan browser biasa tidak menyentuh notifikasi sama sekali', async () => {
  const { PluginHeaders } = globalThis.Capacitor;
  globalThis.Capacitor.PluginHeaders = [];
  try {
    assert.equal(isPushSupported(), false);
    assert.equal(await enablePush(() => {}), 'unsupported');
    await disablePush();
    assert.equal(requests.length, 0);
  } finally {
    globalThis.Capacitor.PluginHeaders = PluginHeaders;
  }
});

test('6. Pop-up berhasil hanya muncul bila presensi tercatat saat layar QR terbuka', () => {
  const no = { checkedIn: false, time: null };
  const yes = { checkedIn: true, time: '17:05 WIB' };
  assert.equal(nextCheckInState(null, no), 'waiting');
  assert.equal(nextCheckInState('waiting', no), 'waiting');
  assert.equal(nextCheckInState('waiting', yes), 'success');
  assert.equal(nextCheckInState(null, yes), 'already');
  assert.equal(nextCheckInState('already', yes), 'already');
});
