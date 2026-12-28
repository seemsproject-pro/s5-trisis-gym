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
