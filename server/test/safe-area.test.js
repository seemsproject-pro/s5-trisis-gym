import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const srcDir = fileURLToPath(new URL('../../client/src/', import.meta.url));
const classNames = fs
  .readdirSync(srcDir, { recursive: true })
  .filter((file) => file.endsWith('.jsx'))
  .flatMap((file) =>
    [...fs.readFileSync(path.join(srcDir, file), 'utf8').matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`)/g)].map((m) => ({
      file,
      classes: (m[1] ?? m[2]).split(/\s+/)
    }))
  );
const offenders = (isBad) =>
  classNames.filter(({ classes }) => isBad(classes)).map(({ file, classes }) => `${file}: ${classes.join(' ').slice(0, 80)}`);

// Android menggambar aplikasi sampai ke belakang jam dan baterai, jadi elemen yang menempel di atas harus menghitung --safe-top
test('1. Elemen yang menempel di atas layar HP tidak menabrak bar status', () => {
  assert.deepEqual(
    offenders((classes) => {
      const isPinned = classes.includes('fixed') || classes.includes('sticky');
      const isDesktopOnly = classes.includes('hidden') && classes.includes('md:flex');
      const top = classes.find((c) => /^top-/.test(c));
      if (!isPinned || isDesktopOnly || !top) return false;
      return !top.includes('--safe-top') && !(top === 'top-0' && classes.some((c) => c === 'pt-safe' || c === 'pt-[var(--safe-top)]'));
    }),
    []
  );
});

test('2. Jendela dari bawah layar berhenti sebelum bar status', () => {
  assert.deepEqual(offenders((classes) => classes.some((c) => /^max-h-\[\d+d?vh\]$/.test(c))), []);
});
