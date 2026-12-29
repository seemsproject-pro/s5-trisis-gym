/**
 * Membuat kunci tanda tangan aplikasi Android dan mengirimnya ke GitHub Secrets.
 * Dijalankan SEKALI oleh pemilik proyek:  node client/scripts/buat-kunci-android.mjs
 *
 * Kunci disimpan di luar repo (folder "TrisisGym-Kunci-Android" di folder user) dan tidak pernah ditimpa.
 * Bila kunci hilang, aplikasi yang sudah terpasang tidak bisa diperbarui tanpa dihapus dulu.
 *
 * Opsi: --folder <path>   lokasi penyimpanan lain
 *       --tanpa-github    hanya membuat kunci, tidak mengirim ke GitHub
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const folderIndex = args.indexOf('--folder');
const folder = folderIndex >= 0 ? path.resolve(args[folderIndex + 1]) : path.join(os.homedir(), 'TrisisGym-Kunci-Android');
const REPO = 'seemsproject-pro/s5-trisis-gym';
const keystorePath = path.join(folder, 'trisisgym-release.p12');
const passwordPath = path.join(folder, 'kata-sandi-kunci.txt');

const openssl = [
  'C:/Program Files/Git/usr/bin/openssl.exe',
  'C:/Program Files/Git/mingw64/bin/openssl.exe'
].find((candidate) => fs.existsSync(candidate)) || 'openssl';

function runOpenssl(opensslArgs, password, input) {
  return execFileSync(openssl, opensslArgs, {
    input,
    env: { ...process.env, KUNCI_PASS: password, MSYS_NO_PATHCONV: '1' },
    stdio: ['pipe', 'pipe', 'pipe']
  });
}

fs.mkdirSync(folder, { recursive: true });
const hasKey = fs.existsSync(keystorePath);
const hasPassword = fs.existsSync(passwordPath);

if (hasKey !== hasPassword) {
  console.error(`Folder ${folder} tidak lengkap (kunci dan kata sandi harus ada dua-duanya). Tidak ada yang diubah.`);
  process.exit(1);
}

if (hasKey) {
  console.log('Kunci sudah ada, dipakai ulang (tidak dibuat baru).');
} else {
  const password = randomBytes(24).toString('hex');
  const tempKey = path.join(folder, 'sementara.key');
  const tempCert = path.join(folder, 'sementara.crt');
  try {
    runOpenssl(
      ['req', '-x509', '-newkey', 'rsa:2048', '-sha256', '-days', '10950', '-subj', '/CN=Trisis Gym/O=Trisis Gym/C=ID',
        '-keyout', tempKey, '-out', tempCert, '-passout', 'env:KUNCI_PASS'],
      password
    );
    fs.writeFileSync(passwordPath, `${password}\n`, { flag: 'wx' });
    runOpenssl(
      ['pkcs12', '-export', '-name', 'trisisgym', '-inkey', tempKey, '-in', tempCert, '-out', keystorePath,
        '-passin', 'env:KUNCI_PASS', '-passout', 'env:KUNCI_PASS'],
      password
    );
  } finally {
    fs.rmSync(tempKey, { force: true });
    fs.rmSync(tempCert, { force: true });
  }
  console.log('Kunci baru berhasil dibuat.');
}

const password = fs.readFileSync(passwordPath, 'utf8').trim();
const certificate = runOpenssl(['pkcs12', '-in', keystorePath, '-nokeys', '-passin', 'env:KUNCI_PASS'], password);
const sha1 = runOpenssl(['x509', '-noout', '-fingerprint', '-sha1'], password, certificate).toString().split('=')[1].trim();

if (!args.includes('--tanpa-github')) {
  const secrets = {
    ANDROID_KEYSTORE_BASE64: fs.readFileSync(keystorePath).toString('base64'),
    ANDROID_KEYSTORE_PASSWORD: password
  };
  for (const [name, value] of Object.entries(secrets)) {
    execFileSync('gh', ['secret', 'set', name, '--repo', REPO], { input: value, stdio: ['pipe', 'ignore', 'inherit'] });
  }
  console.log('Kunci tersimpan di GitHub Secrets.');
}

console.log(`
Folder kunci : ${folder}
SHA-1        : ${sha1}

1. Salin folder kunci ke tempat aman (flashdisk / Drive pribadi). Jangan dibagikan ke siapa pun.
2. SHA-1 di atas dipakai saat mendaftarkan aplikasi di Google Cloud Console (nilai ini tidak rahasia).
`);
