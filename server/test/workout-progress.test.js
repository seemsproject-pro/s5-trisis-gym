import test from 'node:test';
import assert from 'node:assert/strict';
import * as log from '../../client/src/utils/workoutLog.js';
import { createWorkoutSync } from '../../client/src/utils/workoutSync.js';

const kg = (...sets) => sets.map(([weight, reps]) => ({ weight, reps }));
const plainSet = (set) => log.formatSet(set).replaceAll('\u00a0', ' ');
const BENCH = 'Barbell Bench Press';
const logs = [
  { id: 'c', date: '2026-12-20', sessionName: 'A', exercises: [{ name: BENCH, sets: kg([45, 6], [40, 10]) }] },
  { id: 'b', date: '2026-12-13', sessionName: 'A', exercises: [{ name: 'Plank', sets: [{ seconds: 40 }] }] },
  { id: 'a', date: '2026-12-06', sessionName: 'A', exercises: [{ name: BENCH, sets: kg([40, 8]) }] }
];

test('1. Isian angka menerima koma Indonesia dan menolak yang bukan angka', () => {
  assert.equal(log.parseNumber('42,5'), 42.5);
  assert.equal(log.parseNumber(' 40 '), 40);
  assert.equal(log.parseNumber(''), null);
  for (const bad of ['abc', '4,5,6', '-3', '1e3']) assert.equal(log.parseNumber(bad), null, bad);
});

test('2. Gerakan dicatat dengan satuan yang cocok', () => {
  assert.equal(log.unitOf(BENCH), 'reps');
  assert.equal(log.unitOf('Plank'), 'seconds');
  assert.equal(log.unitOf('Stationary Bike Interval (DHZ)'), 'minutes');
});

test('3. Baris set diisi dari latihan terakhir, atau kosong kalau belum pernah', () => {
  const info = { recommendedSets: '3 - 4 Set' };
  assert.deepEqual(log.lastPerformance(logs, BENCH), { date: '2026-12-20', sets: kg([45, 6], [40, 10]) });
  const rows = log.startRows({ info, unit: 'reps', previous: kg([45, 6], [40, 10]) });
  assert.deepEqual(rows.map((r) => [r.weight, r.amount, r.done]), [['45', '6', false], ['40', '10', false], ['40', '10', false]]);
  assert.deepEqual(log.startRows({ info, unit: 'reps' }).map((r) => r.amount), ['', '', '']);
  const resumed = log.startRows({ info, unit: 'reps', saved: kg([42.5, 8]), previous: kg([40, 10]) });
  assert.deepEqual(resumed.map((r) => [r.weight, r.done]), [['42,5', true], ['40', false], ['40', false]]);
});

test('4. Hanya set yang dicentang yang disimpan; menit disimpan sebagai detik', () => {
  const rows = [{ weight: '42,5', amount: '8', done: true }, { weight: '40', amount: '8', done: false }];
  assert.deepEqual(log.toExercises([{ name: BENCH, rows }, { name: 'Leg Press', rows: [rows[1]] }]), [{ name: BENCH, sets: kg([42.5, 8]) }]);
  assert.deepEqual(log.readSet({ weight: '', amount: '15' }, 'minutes'), { seconds: 900 });
  assert.deepEqual(log.readSet({ weight: '', amount: '8' }, 'reps'), { weight: 0, reps: 8 });
  assert.equal(log.readSet({ weight: '40', amount: '' }, 'reps'), null);
  assert.equal(log.readSet({ weight: '900', amount: '8' }, 'reps'), null);
  assert.equal(log.readSet({ weight: 'abc', amount: '8' }, 'reps'), null);
});

test('5. Rekor hanya muncul kalau melewati catatan sebelumnya', () => {
  const today = (sets) => [{ name: BENCH, sets: kg(...sets) }];
  assert.deepEqual(log.findRecords(today([[47.5, 5]]), logs).map((r) => r.name), [BENCH]);
  assert.deepEqual(log.findRecords(today([[45, 7]]), logs).map((r) => r.name), [BENCH]);
  assert.deepEqual(log.findRecords(today([[45, 6]]), logs), []);
  assert.deepEqual(log.findRecords([{ name: 'Leg Press', sets: kg([100, 10]) }], logs), [], 'catatan pertama bukan rekor');
});

test('6. Perkembangan membandingkan set terberat tiap latihan, dari lama ke baru', () => {
  const [bench] = log.progressByExercise(logs);
  assert.equal(bench.name, BENCH);
  assert.deepEqual(bench.points.map((p) => [p.date, p.value]), [['2026-12-06', 40], ['2026-12-20', 45]]);
  assert.equal(log.describeChange(bench), 'Naik 5 kg sejak 6 Des 2026');
  assert.equal(plainSet({ weight: 42.5, reps: 8 }), '42,5 kg × 8');
  assert.equal(plainSet({ weight: 0, reps: 8 }), '8 repetisi');
  assert.equal(plainSet({ seconds: 900 }), '15 menit');
  assert.equal(plainSet({ seconds: 45 }), '45 detik');
});

test('7. Gerakan yang kadang tanpa beban tidak mencampur kilogram dengan repetisi', () => {
  const mixed = [
    { id: '2', date: '2026-12-10', exercises: [{ name: 'Pull-up / Lat Pulldown', sets: kg([30, 8]) }] },
    { id: '1', date: '2026-12-03', exercises: [{ name: 'Pull-up / Lat Pulldown', sets: kg([0, 12]) }] }
  ];
  const [item] = log.progressByExercise(mixed);
  assert.equal(item.measure, 'kg');
  assert.deepEqual(item.points.map((p) => p.value), [30]);
});

test('8. Latihan ikut tampil di Aktivitas menurut tanggalnya', () => {
  const merged = log.mergeActivities([{ id: 'x', type: 'CHECK_IN', dateKey: '2026-12-13', timestamp: '13 Des 2026, 08:00 WIB' }], logs);
  assert.deepEqual(merged.map((a) => [a.type, a.timestamp.split(', ')[0]]), [
    ['WORKOUT', '20 Des 2026'], ['CHECK_IN', '13 Des 2026'], ['WORKOUT', '13 Des 2026'], ['WORKOUT', '6 Des 2026']
  ]);
});

function memoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}
const draft = (reps) => ({ date: '2026-12-29', sessionName: 'A', exercises: [{ name: BENCH, sets: kg([40, reps]) }] });

test('9. Saat sinyal putus catatan ditahan di HP, lalu terkirim setelah tersambung', async () => {
  const storage = memoryStorage();
  const sent = [];
  let online = false;
  const send = async (d) => {
    if (!online) throw new Error('Failed to fetch');
    sent.push(d);
    return { id: '1', ...d };
  };
  const statuses = [];
  const make = () => createWorkoutSync({ userId: 'u1', storage, send, onSaved() {}, onStatus: (s) => statuses.push(s) });
  await make().save(draft(8));
  assert.equal(statuses.at(-1), 'waiting');
  assert.deepEqual(make().pending(), [draft(8)], 'tetap ada setelah aplikasi ditutup');
  assert.deepEqual(createWorkoutSync({ userId: 'u2', storage, send }).pending(), [], 'tidak bocor ke akun lain');
  online = true;
  await make().flush();
  assert.deepEqual(sent, [draft(8)]);
  assert.equal(statuses.at(-1), 'saved');
  assert.equal(storage.length, 0);
});

test('10. Perubahan saat pengiriman berjalan tidak hilang, dan urutannya terjaga', async () => {
  const sent = [];
  let release;
  const send = (d) => new Promise((resolve) => { sent.push(d.exercises[0].sets[0].reps); release = () => resolve({ id: '1', ...d }); });
  const sync = createWorkoutSync({ userId: 'u1', storage: memoryStorage(), send });
  const done = sync.save(draft(8));
  sync.save(draft(9));
  sync.save(draft(10));
  assert.deepEqual(sent, [8]);
  release();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(sent, [8, 10]);
  release();
  await done;
  assert.deepEqual(sync.pending(), []);
});

test('11. Catatan yang ditolak server tidak dikirim terus-menerus', async () => {
  const statuses = [];
  const send = async () => { throw Object.assign(new Error('ditolak'), { status: 400 }); };
  const sync = createWorkoutSync({ userId: 'u1', storage: memoryStorage(), send, onStatus: (s) => statuses.push(s) });
  await sync.save(draft(8));
  assert.equal(statuses.at(-1), 'rejected');
  assert.deepEqual(sync.pending(), []);
});

test('12. Jeda dibaca dari panduan gerakan, dan kardio tidak punya hitung mundur', () => {
  assert.equal(log.restSecondsOf({ restSeconds: '90 - 120 Detik' }), 90);
  assert.equal(log.restSecondsOf({ restSeconds: '45 Detik' }), 45);
  assert.equal(log.restSecondsOf({ restSeconds: 'Kayuhan Ringan' }), 0);
  assert.equal(log.restSecondsOf({ restSeconds: 'Pendinginan 3 Menit' }), 0);
});

test('13. Kalau riwayat belum sempat dimuat, gerakan yang sudah tersimpan di server tidak tertimpa', () => {
  const saved = [{ name: BENCH, sets: kg([40, 8]) }, { name: 'Plank', sets: [{ seconds: 40 }] }];
  const current = [{ name: BENCH, sets: kg([45, 8]) }];
  assert.deepEqual(log.mergeExercises(saved, current), [saved[1], current[0]]);
});
