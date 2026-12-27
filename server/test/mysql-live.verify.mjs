import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve('server/.env') });

const { pool, testConnection, withTransaction } = await import('../src/config/db.js');
const { getAllMembers, updateMember, activateMembership } = await import('../src/controllers/membershipController.js');
const { adminScanQrCheckIn, adminDeleteCheckIn } = await import('../src/controllers/checkinController.js');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

const createdUserIds = [];

test.before(async () => {
  const ok = await testConnection();
  assert.equal(ok, true, 'Laragon MySQL 8.x harus aktif untuk menjalankan test:mysql');
});

test.after(async () => {
  for (const id of createdUserIds) {
    await pool.query('DELETE FROM users WHERE id = ?', [id]).catch(() => {});
  }
  await pool.end();
});

test('1. Seluruh 7 tabel inti dan 4 kolom fisiologis ML pada profiles terverifikasi di MySQL', async () => {
  const expectedTables = [
    'users',
    'memberships',
    'profiles',
    'checkins',
    'gym_settings',
    'exercises',
    'recommendation_logs'
  ];
  const [rows] = await pool.query(
    'SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE()'
  );
  const existing = new Set(rows.map((r) => r.TABLE_NAME));
  for (const tbl of expectedTables) {
    assert.ok(existing.has(tbl), `Tabel ${tbl} wajib ada di database MySQL`);
  }

  const [profCols] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'profiles'
       AND COLUMN_NAME IN ('fat_percentage', 'water_intake', 'resting_bpm', 'workout_type')`
  );
  assert.equal(profCols.length, 4, 'Tabel profiles wajib memiliki 4 kolom fisiologis ML');

  const [[exCount]] = await pool.query('SELECT COUNT(*) AS cnt FROM exercises');
  assert.ok(exCount.cnt >= 8, 'Tabel exercises wajib memiliki minimal 8 gerakan master ter-seed');
});

test('2. withTransaction() melakukan rollback atomik penuh saat terjadi kegagalan di tengah transaksi', async () => {
  const rollbackUserId = `usr_rb_${crypto.randomUUID()}`;
  const rollbackEmail = `rollback.${crypto.randomBytes(4).toString('hex')}@example.com`;
  const rollbackMemberId = `TRISIS-RB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  await assert.rejects(
    withTransaction(async (conn) => {
      await conn.query(
        'INSERT INTO users (id, email, password_hash, full_name, role, member_id) VALUES (?, ?, ?, ?, ?, ?)',
        [rollbackUserId, rollbackEmail, '$2a$10$dummyhashrollbacktest', 'Rollback User', 'member', rollbackMemberId]
      );
      throw new Error('SIMULATED_MID_TX_FAILURE');
    }),
    /SIMULATED_MID_TX_FAILURE/
  );

  const [checkRows] = await pool.query('SELECT id FROM users WHERE id = ?', [rollbackUserId]);
  assert.equal(checkRows.length, 0, 'User yang gagal transaksi harus ter-rollback total (0 baris tersisa)');
});

test('3. Integritas relasional MySQL: UNIQUE(user_id, checkin_date) & ON DELETE CASCADE bekerja penuh', async () => {
  const userId = `usr_sql_${crypto.randomUUID()}`;
  const email = `sql.live.${crypto.randomBytes(4).toString('hex')}@example.com`;
  const memberId = `TRISIS-SQL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const today = new Date().toISOString().split('T')[0];
  createdUserIds.push(userId);

  await withTransaction(async (conn) => {
    await conn.query(
      'INSERT INTO users (id, email, password_hash, full_name, role, member_id) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, email, '$2a$10$dummyhashsqltest', 'SQL Integrity Test', 'member', memberId]
    );
    await conn.query(
      'INSERT INTO memberships (id, user_id, plan_id, plan_name, status, start_date, end_date, price_paid) VALUES (?, ?, ?, ?, ?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 100000)',
      [`mem_${crypto.randomUUID()}`, userId, 'bulanan', 'Paket Bulanan', 'active']
    );
    await conn.query(
      'INSERT INTO profiles (id, user_id, age, gender, height_cm, weight_kg, fat_percentage, water_intake, resting_bpm, workout_type) VALUES (?, ?, 25, ?, 175, 70, 16.5, 2.5, 62, ?)',
      [`prof_${crypto.randomUUID()}`, userId, 'male', 'strength']
    );
    await conn.query(
      'INSERT INTO checkins (id, user_id, member_id, checkin_date, checkin_time, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [`chk_${crypto.randomUUID()}`, userId, memberId, today, '10:00:00', 'Check-in pertama']
    );
    await conn.query(
      'INSERT INTO recommendation_logs (id, user_id, method_used, split_name, target_calories, protein_grams, carbs_grams, fat_grams) VALUES (?, ?, ?, ?, 2600, 126, 360, 72)',
      [`rec_${crypto.randomUUID()}`, userId, 'RANDOM_FOREST', 'Full Body']
    );
  });

  // Duplikat check-in di tanggal sama harus ditolak ER_DUP_ENTRY oleh MySQL UNIQUE KEY
  await assert.rejects(
    pool.query(
      'INSERT INTO checkins (id, user_id, member_id, checkin_date, checkin_time, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [`chk_${crypto.randomUUID()}`, userId, memberId, today, '11:00:00', 'Duplikat']
    ),
    (err) => err?.code === 'ER_DUP_ENTRY'
  );

  // Hapus user -> seluruh relasi memberships, profiles, checkins, recommendation_logs harus terhapus otomatis (CASCADE)
  await pool.query('DELETE FROM users WHERE id = ?', [userId]);

  const [[mCnt]] = await pool.query('SELECT COUNT(*) AS cnt FROM memberships WHERE user_id = ?', [userId]);
  const [[pCnt]] = await pool.query('SELECT COUNT(*) AS cnt FROM profiles WHERE user_id = ?', [userId]);
  const [[cCnt]] = await pool.query('SELECT COUNT(*) AS cnt FROM checkins WHERE user_id = ?', [userId]);
  const [[rCnt]] = await pool.query('SELECT COUNT(*) AS cnt FROM recommendation_logs WHERE user_id = ?', [userId]);

  assert.equal(mCnt.cnt, 0);
  assert.equal(pCnt.cnt, 0);
  assert.equal(cCnt.cnt, 0);
  assert.equal(rCnt.cnt, 0);
});

test('4. Regresi BUG-01 & BUG-02 pada mode MySQL: updateMember tolak ID fiktif (404)/admin (403) & activateMembership tolak planId tidak dikenal (400)', async () => {
  // BUG-01: ID fiktif harus 404 pada mode MySQL live
  const res404 = createMockRes();
  await updateMember({ params: { id: 'usr_tidak_ada_999' }, body: { status: 'Aktif' } }, res404);
  assert.equal(res404.statusCode, 404);

  // BUG-01: Target admin harus 403 CANNOT_UPDATE_ADMIN pada mode MySQL live
  const [admRows] = await pool.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (admRows.length > 0) {
    const res403 = createMockRes();
    await updateMember({ params: { id: admRows[0].id }, body: { status: 'Kadaluarsa' } }, res403);
    assert.equal(res403.statusCode, 403);
    assert.equal(res403.body?.code, 'CANNOT_UPDATE_ADMIN');
  }

  // BUG-02: planId tidak dikenal harus 400 INVALID_PLAN_ID
  const res400 = createMockRes();
  await activateMembership({ user: { id: 'usr_m_089' }, body: { planId: 'paket_fiktif_xyz' } }, res400);
  assert.equal(res400.statusCode, 400);
  assert.equal(res400.body?.code, 'INVALID_PLAN_ID');
});

test('5. Live MySQL End-to-End Admin: akun Belum Aktif diaktifkan Admin -> Scan QR Kasir ACTIVE -> Hapus Log Presensi -> Reset Belum Aktif', async () => {
  const userId = `usr_adm_e2e_${crypto.randomUUID()}`;
  const email = `admin.e2e.${crypto.randomBytes(4).toString('hex')}@example.com`;
  const memberId = `TRISIS-E2E-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  createdUserIds.push(userId);

  // Buat akun member baru tanpa baris memberships (status awal: Belum Aktif)
  await pool.query(
    'INSERT INTO users (id, email, password_hash, full_name, phone, role, member_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [userId, email, '$2a$10$dummyhashe2etest', 'Member Uji Admin MySQL', '081200009999', 'member', memberId]
  );

  // 1) Sebelum diedit Admin, getAllMembers wajib melaporkan 'Belum Aktif'
  const resAll1 = createMockRes();
  await getAllMembers({}, resAll1);
  const rowBefore = resAll1.body?.data?.find((m) => m.id === userId);
  assert.equal(rowBefore?.status, 'Belum Aktif');

  // 2) Admin mengaktifkan member melalui updateMember dengan tanggal masa berlaku kustom
  const resUpd = createMockRes();
  await updateMember(
    {
      params: { id: userId },
      body: {
        name: 'Member Uji Admin Aktif',
        phone: '081377778888',
        status: 'Aktif',
        planId: 'bulanan',
        planName: 'Paket Bulanan Kasir MySQL',
        validUntilDate: '2027-09-30'
      }
    },
    resUpd
  );
  assert.equal(resUpd.statusCode, 200);

  // 3) getAllMembers wajib langsung melaporkan status 'Aktif' & validUntilIso '2027-09-30'
  const resAll2 = createMockRes();
  await getAllMembers({}, resAll2);
  const rowAfter = resAll2.body?.data?.find((m) => m.id === userId);
  assert.equal(rowAfter?.name, 'Member Uji Admin Aktif');
  assert.equal(rowAfter?.phone, '081377778888');
  assert.equal(rowAfter?.status, 'Aktif');
  assert.equal(rowAfter?.validUntilIso, '2027-09-30');

  // 4) Kasir memindai QR member di MySQL -> 201 ACTIVE
  const resScan = createMockRes();
  await adminScanQrCheckIn({ body: { qrCode: `${memberId}|TRISIS-DYN-LIVE` } }, resScan);
  assert.equal(resScan.statusCode, 201);
  assert.equal(resScan.body?.scanStatus, 'ACTIVE');
  const checkInId = resScan.body?.checkIn?.id;
  assert.ok(checkInId);

  // 5) Admin menghapus log presensi kasir di MySQL -> 200
  const resDelChk = createMockRes();
  await adminDeleteCheckIn({ params: { id: checkInId } }, resDelChk);
  assert.equal(resDelChk.statusCode, 200);

  // 6) Admin mengembalikan status ke 'Belum Aktif' -> baris memberships dibersihkan & scan QR kembali 403 UNPAID
  const resReset = createMockRes();
  await updateMember({ params: { id: userId }, body: { status: 'Belum Aktif' } }, resReset);
  assert.equal(resReset.statusCode, 200);

  const resScanUnpaid = createMockRes();
  await adminScanQrCheckIn({ body: { qrCode: memberId } }, resScanUnpaid);
  assert.equal(resScanUnpaid.statusCode, 403);
  assert.equal(resScanUnpaid.body?.scanStatus, 'UNPAID');
});
