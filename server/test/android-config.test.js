import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../../client/${file}`, import.meta.url), 'utf8');
const config = JSON.parse(read('capacitor.config.json'));

// Alamat berisi path/query membuat Capacitor memakai jembatan lama yang terbuka untuk semua iframe
test('1. Fungsi aplikasi Android hanya terbuka untuk https://trisisgym.fit', () => {
  assert.equal(config.server.url, 'https://trisisgym.fit');
  assert.equal(config.server.cleartext, false);
  assert.equal(config.server.allowNavigation, undefined);
  assert.equal(config.android.webContentsDebuggingEnabled, false);
});

// Login Google terikat ke nama paket ini di Google Cloud Console
test('2. Nama paket sama di Capacitor dan Gradle, dan data login tidak ikut backup HP', () => {
  assert.equal(config.appId, 'fit.trisisgym.app');
  assert.match(read('android/app/build.gradle'), /applicationId "fit\.trisisgym\.app"/);
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /android:allowBackup="false"/);
});

test('3. Kunci tanda tangan hanya diambil dari environment', () => {
  const gradle = read('android/app/build.gradle');
  assert.match(gradle, /storePassword System\.getenv\("ANDROID_KEYSTORE_PASSWORD"\)/);
  assert.doesNotMatch(gradle, /(storePassword|keyPassword) ["']/);
});

// Tanpa google-services.json, plugin notifikasi membuat aplikasi langsung tertutup saat dibuka
test('4. APK rilis tidak bisa dibuat tanpa konfigurasi Firebase', () => {
  assert.match(read('android/app/build.gradle'), /throw new GradleException\("google-services\.json/);
  assert.match(read('../.github/workflows/build-android-apk.yml'), /secrets\.GOOGLE_SERVICES_JSON/);
  assert.match(read('android/.gitignore'), /^google-services\.json$/m);
});

test('5. Notifikasi tampil saat aplikasi terbuka, berikon sendiri, dan token baru dibuat setelah member masuk', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.deepEqual(config.plugins.PushNotifications.presentationOptions, ['alert', 'sound']);
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  assert.match(manifest, /default_notification_icon"\s+android:resource="@drawable\/ic_notification"/);
  assert.match(manifest, /firebase_messaging_auto_init_enabled"\s+android:value="false"/);
  assert.ok(fs.existsSync(new URL('../../client/android/app/src/main/res/drawable/ic_notification.xml', import.meta.url)));
  assert.match(read('android/capacitor.settings.gradle'), /push-notifications/);
});
