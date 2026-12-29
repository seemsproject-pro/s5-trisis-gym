import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { invokeApp, extractSessionCookie } from './helpers/httpTestClient.js';

const TEST_DB_FILE = path.join(os.tmpdir(), `trisis_test_workout_${crypto.randomUUID()}.json`);
const MEMBER_PASSWORD = crypto.randomBytes(12).toString('hex');
process.env.NODE_ENV = 'test';
process.env.LOCAL_DB_FILE = TEST_DB_FILE;
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.ADMIN_SEED_PASSWORD = crypto.randomBytes(12).toString('hex');
process.env.MEMBER_SEED_PASSWORD = MEMBER_PASSWORD;

const { default: app } = await import('../src/app.js');
const { localStore } = await import('../src/config/localStore.js');
const { wibDateKey, shiftDateKey } = await import('../src/utils/dateUtils.js');
test.after(() => fs.rmSync(TEST_DB_FILE, { force: true }));

const login = async (email) => {
  const res = await invokeApp(app, { method: 'POST', url: '/api/auth/login', body: { email, password: MEMBER_PASSWORD } });
  assert.equal(res.status, 200);
  return extractSessionCookie(res);
};
const budi = await login('budi.santoso@trisisgym.com');
localStore.addUser({ ...localStore.findUserById('usr_m_089'), id: 'usr_m_002', email: 'sari@uji.test', member_id: 'TRISIS-UJI-002' });
const sari = await login('sari@uji.test');

const call = (cookie, method, url, body) => invokeApp(app, { method, url, headers: cookie ? { cookie } : {}, body });
const today = wibDateKey();
const bench = (...sets) => ({ name: 'Barbell Bench Press', sets: sets.map(([weight, reps]) => ({ weight, reps })) });
const list = async (cookie) => (await call(cookie, 'GET', '/api/workouts')).json.data;

test('1. Catatan latihan wajib login', async () => {
  for (const method of ['GET', 'PUT']) assert.equal((await call(null, method, '/api/workouts', {})).status, 401);
  assert.equal((await call(null, 'DELETE', '/api/workouts/x')).status, 401);
});

test('2. Set tersimpan, dan menyimpan ulang sesi yang sama tidak membuat catatan ganda', async () => {
  const first = await call(budi, 'PUT', '/api/workouts', { sessionName: 'Upper Body A', exercises: [bench([40, 10])] });
  assert.equal(first.status, 200);
  assert.equal(first.json.data.date, today);
  const second = await call(budi, 'PUT', '/api/workouts', {
    sessionName: 'Upper Body A',
    exercises: [bench([40, 10], [42.5, 8]), { name: 'Plank', sets: [{ seconds: 45 }] }]
  });
  assert.equal(second.json.data.id, first.json.data.id);
  const logs = await list(budi);
  assert.equal(logs.length, 1);
  assert.deepEqual(logs[0].exercises, [bench([40, 10], [42.5, 8]), { name: 'Plank', sets: [{ seconds: 45 }] }]);
});

test('3. Member lain tidak bisa melihat atau menghapus catatan ini', async () => {
  assert.deepEqual(await list(sari), []);
  const [{ id }] = await list(budi);
  assert.equal((await call(sari, 'DELETE', `/api/workouts/${id}`)).status, 404);
  await call(sari, 'PUT', '/api/workouts', { userId: 'usr_m_089', sessionName: 'Upper Body A', exercises: [bench([5, 5])] });
  assert.equal((await list(budi))[0].exercises.length, 2);
  assert.equal((await list(sari)).length, 1);
});

test('4. Isian yang tidak masuk akal ditolak', async () => {
  const bad = [
    {},
    { sessionName: '', exercises: [bench([40, 10])] },
    { sessionName: 'A', exercises: 'x' },
    { sessionName: 'A', exercises: [bench([-1, 10])] },
    { sessionName: 'A', exercises: [bench([501, 10])] },
    { sessionName: 'A', exercises: [bench([40, 0])] },
    { sessionName: 'A', exercises: [bench([40, 2.5])] },
    { sessionName: 'A', exercises: [bench(['40', 10])] },
    { sessionName: 'A', exercises: [bench()] },
    { sessionName: 'A', exercises: [bench([40, 10]), bench([40, 10])] },
    { sessionName: 'A', exercises: [{ name: 'Plank', sets: [{ seconds: 0 }] }] },
    { sessionName: 'A', exercises: [{ name: 'x'.repeat(101), sets: [{ seconds: 5 }] }] },
    { sessionName: 'A', exercises: [bench(...Array(13).fill([40, 10]))] },
    { sessionName: 'A', exercises: [null] },
    { sessionName: 'A', date: shiftDateKey(today, 1), exercises: [bench([40, 10])] },
    { sessionName: 'A', date: shiftDateKey(today, -8), exercises: [bench([40, 10])] },
    { sessionName: 'A', date: '2026-02-31', exercises: [bench([40, 10])] }
  ];
  for (const body of bad) assert.equal((await call(budi, 'PUT', '/api/workouts', body)).status, 400, JSON.stringify(body).slice(0, 120));
  assert.equal((await list(budi)).length, 1);
});

test('5. Catatan yang tertahan karena sinyal putus tetap masuk ke tanggal latihannya, urut dari yang terbaru', async () => {
  const yesterday = shiftDateKey(today, -1);
  await call(budi, 'PUT', '/api/workouts', { sessionName: 'Lower Body A', date: yesterday, exercises: [bench([30, 10])] });
  assert.deepEqual((await list(budi)).map((log) => log.date), [today, yesterday]);
});

test('6. Semua centang dilepas berarti catatannya hilang, dan member bisa menghapus sendiri', async () => {
  const cleared = await call(budi, 'PUT', '/api/workouts', { sessionName: 'Upper Body A', exercises: [] });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.data, null);
  const [{ id }] = await list(budi);
  assert.equal((await call(budi, 'DELETE', `/api/workouts/${id}`)).status, 200);
  assert.deepEqual(await list(budi), []);
});

test('7. Menghapus member ikut menghapus catatan latihannya', async () => {
  assert.equal(localStore.getWorkouts('usr_m_002').length, 1);
  localStore.deleteUser('usr_m_002');
  assert.equal(localStore.getWorkouts('usr_m_002').length, 0);
});
