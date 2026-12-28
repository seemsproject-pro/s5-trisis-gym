import test from 'node:test';
import assert from 'node:assert/strict';

const { getInitialUrlTarget, resolveViewMode } = await import('../../client/src/utils/appView.js');

const at = (pathname, search = '', hash = '') => ({ pathname, search, hash });

test('1. Aplikasi selalu dibuka di area member, dari alamat mana pun', () => {
  for (const pathname of ['/', '', '/member', '/halaman-lain']) {
    assert.deepEqual(
      getInitialUrlTarget(at(pathname), true),
      { mode: 'member_tab', role: 'member', tab: 'dashboard' },
      pathname
    );
  }
  assert.equal(getInitialUrlTarget(at('/profil'), true).tab, 'profile');
});

test('2. Web di browser tetap membuka halaman depan dan portal seperti biasa', () => {
  assert.equal(getInitialUrlTarget(at('/'), false).mode, 'landing');
  assert.equal(getInitialUrlTarget(at('/member'), false).mode, 'landing');
  assert.equal(getInitialUrlTarget(at('/login'), false).mode, 'login');
  assert.equal(getInitialUrlTarget(at('/admin'), false).mode, 'admin_portal');
  assert.equal(getInitialUrlTarget(at('/profil/edit'), false).tab, 'edit_profile');
});

test('3. Halaman depan web tidak pernah tampil di aplikasi, termasuk setelah logout', () => {
  assert.equal(resolveViewMode('landing', true), 'member');
  assert.equal(resolveViewMode('login', true), 'login');
  assert.equal(resolveViewMode('landing', false), 'landing');
});
