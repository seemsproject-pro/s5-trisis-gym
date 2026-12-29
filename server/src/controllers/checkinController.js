import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { generateCheckInToken, verifyCheckInToken } from '../config/security.js';
import { wibDateKey, wibTime, dbDateKey } from '../utils/dateUtils.js';
import { notifyCheckIn } from '../services/notificationService.js';
import crypto from 'crypto';

export function getMemberCheckInToken(req, res) {
  const userId = req.user.id;
  const issued = generateCheckInToken(`member:${userId}`);
  return res.json({
    success: true,
    mode: 'HMAC_60S_DYNAMIC',
    memberId: req.user.memberId,
    ...issued
  });
}

export function getBoothCheckInToken(req, res) {
  const issued = generateCheckInToken('booth:kasir');
  return res.json({
    success: true,
    mode: 'HMAC_60S_BOOTH',
    ...issued
  });
}

export async function performCheckIn(req, res) {
  try {
    const userId = req.user.id;
    const memberId = req.user.memberId;
    const { notes, location, checkInToken } = req.body || {};

    if (!checkInToken || typeof checkInToken !== 'string') {
      return res.status(400).json({
        success: false,
        code: 'CHECKIN_TOKEN_REQUIRED',
        message: 'Token presensi QR dinamis (60 detik) wajib disertakan.'
      });
    }

    // Hanya token meja kasir yang membuktikan member berada di gym; token QR milik member sendiri
    // cuma sah bila dipindai kasir (admin-scan).
    if (!verifyCheckInToken(checkInToken, 'booth:kasir')) {
      return res.status(401).json({
        success: false,
        code: 'CHECKIN_TOKEN_INVALID',
        message: 'Token meja kasir tidak valid atau sudah kedaluwarsa. Tunjukkan QR member Anda ke kasir.'
      });
    }

    const now = new Date();
    const todayDate = wibDateKey(now);
    const timeStr = `${wibTime(now).slice(0, 5)} WIB`;
    const dateFormatted = formatDateIdFromKey(todayDate);
    const loc = location || 'Trisis Gym — Kasir & Turnstile Utama';
    const checkInId = `chk_${crypto.randomUUID()}`;

    // Validasi Keanggotaan: Wajib Aktif & Sudah Membayar
    let membership = null;
    if (isDbConnected) {
      const [mRows] = await pool.query(
        'SELECT plan_id, plan_name, status, end_date FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
        [userId]
      );
      if (mRows.length > 0) membership = mRows[0];
    } else {
      membership = localStore.getMembershipByUserId(userId);
    }

    if (!membership || membership.status !== 'active') {
      return res.status(403).json({
        success: false,
        code: 'MEMBERSHIP_INACTIVE',
        message: 'Akses Ditolak: Anda belum memiliki paket membership aktif atau belum membayar. Silakan pilih paket dan selesaikan pembayaran terlebih dahulu.'
      });
    }

    if (membership.end_date && dbDateKey(membership.end_date) < todayDate) {
      return res.status(403).json({
        success: false,
        code: 'MEMBERSHIP_EXPIRED',
        message: 'Akses Ditolak: Masa aktif paket membership Anda telah habis. Silakan perpanjang paket terlebih dahulu.'
      });
    }

    if (isDbConnected) {
      const [existing] = await pool.query(
        'SELECT id, checkin_time, location FROM checkins WHERE user_id = ? AND checkin_date = ?',
        [userId, todayDate]
      );

      if (existing.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Anda sudah melakukan presensi check-in hari ini.',
          alreadyCheckedIn: true
        });
      }

      await pool.query(
        'INSERT INTO checkins (id, user_id, member_id, checkin_date, checkin_time, location, method, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [checkInId, userId, memberId, todayDate, wibTime(now), loc, 'QR_SCAN_KASIR', notes || null]
      );
    } else {
      const existing = localStore.getCheckIns(userId).find(c => c.checkin_date === todayDate);
      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'Anda sudah melakukan presensi check-in hari ini.',
          alreadyCheckedIn: true
        });
      }

      localStore.addCheckIn({
        id: checkInId,
        user_id: userId,
        member_id: memberId,
        checkin_date: todayDate,
        checkin_time: wibTime(now),
        location: loc,
        method: 'QR_SCAN_KASIR',
        notes: notes || null
      });
    }

    notifyCheckIn(userId, timeStr);
    return res.status(201).json({
      success: true,
      message: 'Presensi check-in berhasil dicatat!',
      checkIn: {
        id: checkInId,
        memberId,
        date: dateFormatted,
        time: timeStr,
        location: loc,
        notes: notes || 'Presensi kasir turnstile berhasil.'
      }
    });
  } catch (error) {
    console.error('performCheckIn error:', error);
    return res.status(500).json({ success: false, message: 'Gagal memproses presensi check-in.' });
  }
}

/** Status presensi hari ini, dipakai layar QR member untuk tahu kapan kasir selesai memindai. */
export async function getMyCheckInToday(req, res) {
  const today = wibDateKey();
  let time = null;
  if (isDbConnected) {
    const [rows] = await pool.query(
      'SELECT checkin_time FROM checkins WHERE user_id = ? AND checkin_date = ? LIMIT 1',
      [req.user.id, today]
    );
    time = rows[0]?.checkin_time || null;
  } else {
    time = localStore.getCheckIns(req.user.id).find((c) => c.checkin_date === today)?.checkin_time || null;
  }
  return res.json({
    success: true,
    data: { checkedIn: Boolean(time), time: time ? `${String(time).slice(0, 5)} WIB` : null }
  });
}

export async function getMyCheckIns(req, res) {
  try {
    const userId = req.user.id;
    let checkIns = [];

    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT id, member_id, checkin_date, checkin_time, location, method, notes FROM checkins WHERE user_id = ? ORDER BY checkin_date DESC, checkin_time DESC',
        [userId]
      );
      checkIns = rows.map(r => ({
        id: r.id,
        memberId: r.member_id,
        date: new Date(r.checkin_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        dateKey: dbDateKey(r.checkin_date),
        time: r.checkin_time?.slice(0, 5) + ' WIB',
        location: r.location,
        method: r.method,
        notes: r.notes
      }));
    } else {
      checkIns = localStore.getCheckIns(userId).map(r => ({
        id: r.id,
        memberId: r.member_id,
        date: new Date(r.checkin_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        dateKey: dbDateKey(r.checkin_date),
        time: r.checkin_time?.slice(0, 5) + ' WIB',
        location: r.location,
        method: r.method,
        notes: r.notes
      }));
    }

    return res.json({ success: true, data: checkIns });
  } catch (error) {
    console.error('getMyCheckIns error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil riwayat presensi.' });
  }
}

export async function getAllCheckIns(req, res) {
  try {
    let checkIns = [];

    if (isDbConnected) {
      const [rows] = await pool.query(
        `SELECT c.id, c.member_id, u.full_name as member_name, c.checkin_date, c.checkin_time, c.location, c.method, c.notes
         FROM checkins c
         JOIN users u ON c.user_id = u.id
         ORDER BY c.checkin_date DESC, c.checkin_time DESC LIMIT 100`
      );
      checkIns = rows.map(r => ({
        id: r.id,
        memberId: r.member_id,
        memberName: r.member_name,
        date: new Date(r.checkin_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        time: r.checkin_time?.slice(0, 5) + ' WIB',
        location: r.location,
        method: r.method,
        notes: r.notes
      }));
    } else {
      checkIns = localStore.getCheckIns().map(c => {
        const u = localStore.findUserById(c.user_id) || {};
        return {
          id: c.id,
          memberId: c.member_id,
          memberName: u.full_name || 'Budi Santoso',
          date: new Date(c.checkin_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
          time: c.checkin_time?.slice(0, 5) + ' WIB',
          location: c.location,
          method: c.method,
          notes: c.notes
        };
      });
    }

    return res.json({ success: true, data: checkIns });
  } catch (error) {
    console.error('getAllCheckIns error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data presensi kasir.' });
  }
}

export async function adminDeleteCheckIn(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID presensi wajib disertakan.' });
    }

    if (isDbConnected) {
      const [result] = await pool.query('DELETE FROM checkins WHERE id = ?', [id]);
      if (!result || result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Data log presensi tidak ditemukan.' });
      }
    } else {
      const deleted = localStore.deleteCheckInById(id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Data log presensi tidak ditemukan.' });
      }
    }

    return res.json({ success: true, message: 'Rekaman log presensi berhasil dihapus dari database.' });
  } catch (error) {
    console.error('adminDeleteCheckIn error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menghapus log presensi.' });
  }
}

export async function adminPerformCheckIn(req, res) {
  try {
    const { userId, notes, method = 'QR_SCAN_KASIR' } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'ID Member wajib disertakan.' });
    }

    const now = new Date();
    const todayDate = wibDateKey(now);
    const timeStr = `${wibTime(now).slice(0, 5)} WIB`;
    const dateFormatted = formatDateIdFromKey(todayDate);
    const loc = 'Trisis Gym — Kasir & Turnstile Utama';
    const checkInId = `chk_${crypto.randomUUID()}`;

    let targetUser = null;
    if (isDbConnected) {
      const [uRows] = await pool.query('SELECT id, full_name, member_id FROM users WHERE id = ? LIMIT 1', [userId]);
      if (uRows.length > 0) targetUser = uRows[0];
    } else {
      targetUser = localStore.findUserById(userId);
    }

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Member tidak ditemukan di database.' });
    }

    if (isDbConnected) {
      const [existing] = await pool.query(
        'SELECT id FROM checkins WHERE user_id = ? AND checkin_date = ?',
        [targetUser.id, todayDate]
      );
      if (existing.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Member "${targetUser.full_name}" sudah tercatat check-in hari ini.`
        });
      }

      await pool.query(
        'INSERT INTO checkins (id, user_id, member_id, checkin_date, checkin_time, location, method, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [checkInId, targetUser.id, targetUser.member_id, todayDate, wibTime(now), loc, method, notes || 'Presensi Kasir Pintu Masuk']
      );
    } else {
      const existing = localStore.getCheckIns(targetUser.id).find(c => c.checkin_date === todayDate);
      if (existing) {
        return res.status(409).json({
          success: false,
          message: `Member "${targetUser.full_name}" sudah tercatat check-in hari ini.`
        });
      }

      localStore.addCheckIn({
        id: checkInId,
        user_id: targetUser.id,
        member_id: targetUser.member_id,
        checkin_date: todayDate,
        checkin_time: wibTime(now),
        location: loc,
        method,
        notes: notes || 'Presensi Kasir Pintu Masuk'
      });
    }

    notifyCheckIn(targetUser.id, timeStr);
    return res.status(201).json({
      success: true,
      message: `Presensi "${targetUser.full_name}" berhasil dicatat di database!`,
      checkIn: {
        id: checkInId,
        memberId: targetUser.member_id,
        memberName: targetUser.full_name,
        date: dateFormatted,
        time: timeStr,
        location: loc,
        notes: notes || 'Presensi Kasir Pintu Masuk'
      }
    });
  } catch (error) {
    console.error('adminPerformCheckIn error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mencatat presensi kasir di server.' });
  }
}

function toDateKey(val) {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

function formatDateIdFromKey(dateKey) {
  if (!dateKey) return '-';
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function diffDaysBetweenKeys(targetKey, baseKey) {
  if (!targetKey || !baseKey) return null;
  const [ty, tm, td] = targetKey.split('-').map(Number);
  const [by, bm, bd] = baseKey.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(by, bm - 1, bd)) / 86400000);
}

/**
 * POST /api/checkins/admin-scan
 * Verifikasi QR Code member langsung ke database (MySQL / localStore):
 * - Membaca profil lengkap member (nama, foto, email, WA, profil kebugaran, total kunjungan)
 * - Menghitung sisa masa berlaku paket membership secara akurat (aktif vs kadaluarsa vs belum bayar)
 * - Otomatis mencatat presensi harian bila membership masih aktif & belum check-in hari ini
 */
export async function adminScanQrCheckIn(req, res) {
  try {
    const rawQr = String(req.body?.qrCode || req.body?.memberId || '').trim();
    const customNotes = String(req.body?.notes || '').trim();
    const isManualEntry = req.body?.manual === true;

    if (!rawQr) {
      return res.status(400).json({
        success: false,
        scanStatus: 'INVALID_INPUT',
        message: 'Kode QR atau ID Member tidak boleh kosong.'
      });
    }

    // Dukung payload QR dinamis "TRISIS-G-2026-XXX|TRISIS-DYN-..." maupun ID Member langsung
    const [codePart, tokenPart] = rawQr.split('|');
    const parsedCode = codePart.trim();
    const now = new Date();
    const todayKey = wibDateKey(now);
    const timeClockStr = wibTime(now);
    const timeLabel = `${timeClockStr} WIB`;
    const dateFormatted = formatDateIdFromKey(todayKey);
    const loc = 'Trisis Gym — Kasir & Turnstile Utama';
    const databaseSource = isDbConnected ? 'mysql' : 'local_store';

    let user = null;
    let membership = null;
    let profile = null;
    let totalCheckIns = 0;
    let todayCheckIn = null;

    if (isDbConnected) {
      const [uRows] = await pool.query(
        `SELECT id, email, full_name, phone, avatar_url, address, role, member_id, is_active, created_at
         FROM users
         WHERE LOWER(member_id) = LOWER(?) OR LOWER(id) = LOWER(?) OR LOWER(email) = LOWER(?)
         LIMIT 1`,
        [parsedCode, parsedCode, parsedCode]
      );
      if (uRows.length > 0) {
        user = uRows[0];
        const [[mRows], [pRows], [countRows], [todayRows]] = await Promise.all([
          pool.query(
            `SELECT id, plan_id, plan_name, status, start_date, end_date, price_paid
             FROM memberships
             WHERE user_id = ?
             ORDER BY created_at DESC LIMIT 1`,
            [user.id]
          ),
          pool.query(
            `SELECT age, gender, height_cm, weight_kg, target_weight_kg, fitness_goal, experience_level, days_per_week
             FROM profiles
             WHERE user_id = ? LIMIT 1`,
            [user.id]
          ),
          pool.query('SELECT COUNT(*) AS total FROM checkins WHERE user_id = ?', [user.id]),
          pool.query(
            'SELECT id, checkin_time, location FROM checkins WHERE user_id = ? AND checkin_date = ? LIMIT 1',
            [user.id, todayKey]
          )
        ]);
        membership = mRows[0] || null;
        profile = pRows[0] || null;
        totalCheckIns = Number(countRows[0]?.total || 0);
        todayCheckIn = todayRows[0] || null;
      }
    } else {
      user = localStore.findUserByMemberId(parsedCode);
      if (user) {
        membership = localStore.getMembershipByUserId(user.id);
        profile = localStore.getProfileByUserId(user.id);
        const userCheckIns = localStore.getCheckIns(user.id);
        totalCheckIns = userCheckIns.length;
        todayCheckIn = userCheckIns.find((c) => toDateKey(c.checkin_date) === todayKey) || null;
      }
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        scanStatus: 'NOT_FOUND',
        scannedCode: parsedCode,
        databaseSource,
        verifiedAt: timeLabel,
        message: `Kode "${parsedCode}" tidak terdaftar sebagai member Trisis Gym.`
      });
    }

    // QR dari kamera wajib membawa token dinamis yang masih berlaku, supaya screenshot lama ditolak.
    // ID tanpa token hanya diterima bila diketik kasir (manual).
    const isQrValid =
      tokenPart !== undefined ? verifyCheckInToken(tokenPart, `member:${user.id}`) : isManualEntry;
    if (!isQrValid) {
      return res.status(401).json({
        success: false,
        scanStatus: 'QR_INVALID',
        scannedCode: parsedCode,
        databaseSource,
        verifiedAt: timeLabel,
        message: 'QR sudah kedaluwarsa atau berupa screenshot. Minta member membuka QR Masuk Gym langsung di aplikasinya.'
      });
    }

    // Hitung status & sisa waktu membership dari database
    const startKey = toDateKey(membership?.start_date);
    const endKey = toDateKey(membership?.end_date);
    const daysRemaining = endKey ? diffDaysBetweenKeys(endKey, todayKey) : null;
    const totalPlanDays = startKey && endKey ? Math.max(1, diffDaysBetweenKeys(endKey, startKey)) : null;

    const rawMemStatus = String(membership?.status || '').toLowerCase();
    const hasMembershipRecord = Boolean(membership && membership.plan_name);
    const isUnpaid =
      !hasMembershipRecord ||
      rawMemStatus === 'pending' ||
      rawMemStatus === 'unpaid' ||
      rawMemStatus === 'inactive';
    const isExpired =
      !isUnpaid &&
      (rawMemStatus === 'expired' || (daysRemaining !== null && daysRemaining < 0));
    const isActive = !isUnpaid && !isExpired;

    let remainingPercent = 0;
    if (isActive && daysRemaining !== null && totalPlanDays) {
      remainingPercent = Math.max(4, Math.min(100, Math.round((daysRemaining / totalPlanDays) * 100)));
    }

    let durationLabel = 'Belum Memiliki Paket Aktif';
    if (isActive) {
      if (daysRemaining === null) durationLabel = 'Paket Aktif';
      else if (daysRemaining === 0) durationLabel = 'Berakhir Hari Ini (Hari Terakhir)';
      else durationLabel = `Sisa ${daysRemaining} Hari`;
    } else if (isExpired) {
      if (daysRemaining !== null && daysRemaining < 0) {
        durationLabel = `Kadaluarsa ${Math.abs(daysRemaining)} Hari Lalu`;
      } else {
        durationLabel = 'Masa Aktif Sudah Habis';
      }
    }

    const memberPayload = {
      id: user.id,
      memberId: user.member_id,
      name: user.full_name,
      email: user.email,
      phone: user.phone || '-',
      avatarUrl: user.avatar_url || null,
      address: user.address || null,
      joinedAt: formatDateIdFromKey(toDateKey(user.created_at)),
      totalCheckIns,
      fitnessProfile: profile
        ? {
            age: Number(profile.age) || null,
            gender: profile.gender || null,
            height: Number(profile.height_cm) || null,
            weight: Number(profile.weight_kg) || null,
            targetWeight: Number(profile.target_weight_kg) || null,
            goal: profile.fitness_goal || null,
            experienceLevel: profile.experience_level || null,
            daysPerWeek: Number(profile.days_per_week) || null
          }
        : null
    };

    const membershipPayload = {
      planId: membership?.plan_id || null,
      planName: membership?.plan_name || 'Belum Ada Paket',
      status: isActive ? 'Aktif' : isExpired ? 'Kadaluarsa' : 'Belum Bayar',
      startDate: formatDateIdFromKey(startKey),
      endDate: formatDateIdFromKey(endKey),
      endDateIso: endKey,
      daysRemaining,
      totalPlanDays,
      remainingPercent,
      isActive,
      isExpired,
      isUnpaid,
      durationLabel
    };

    if (isUnpaid) {
      return res.status(403).json({
        success: false,
        scanStatus: 'UNPAID',
        scannedCode: parsedCode,
        databaseSource,
        verifiedAt: timeLabel,
        message: `Akses ditolak: Member "${user.full_name}" belum memiliki paket membership aktif.`,
        tip: 'Arahkan member untuk memilih & menyelesaikan pembayaran paket di akunnya atau di meja kasir.',
        member: memberPayload,
        membership: membershipPayload
      });
    }

    if (isExpired) {
      return res.status(403).json({
        success: false,
        scanStatus: 'EXPIRED',
        scannedCode: parsedCode,
        databaseSource,
        verifiedAt: timeLabel,
        message: `Akses ditolak: Masa aktif paket ${membershipPayload.planName} telah habis pada ${membershipPayload.endDate}.`,
        tip: 'Minta member memperpanjang paket membership untuk mengaktifkan kembali akses gym.',
        member: memberPayload,
        membership: membershipPayload
      });
    }

    if (todayCheckIn) {
      const checkedInAt = todayCheckIn.checkin_time
        ? `${String(todayCheckIn.checkin_time).slice(0, 5)} WIB`
        : timeLabel;
      return res.status(409).json({
        success: false,
        scanStatus: 'DUPLICATE',
        scannedCode: parsedCode,
        databaseSource,
        verifiedAt: timeLabel,
        todayCheckInTime: checkedInAt,
        message: `Member "${user.full_name}" sudah tercatat presensi hari ini pada pukul ${checkedInAt}.`,
        member: memberPayload,
        membership: membershipPayload
      });
    }

    // Member aktif & belum check-in hari ini -> Catat presensi ke database!
    const checkInId = `chk_${crypto.randomUUID()}`;
    const noteText = customNotes || 'Presensi Kamera QR Kasir Pintu Masuk';

    if (isDbConnected) {
      await pool.query(
        'INSERT INTO checkins (id, user_id, member_id, checkin_date, checkin_time, location, method, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [checkInId, user.id, user.member_id, todayKey, timeClockStr, loc, 'QR_SCAN_KASIR', noteText]
      );
    } else {
      localStore.addCheckIn({
        id: checkInId,
        user_id: user.id,
        member_id: user.member_id,
        checkin_date: todayKey,
        checkin_time: timeClockStr,
        location: loc,
        method: 'QR_SCAN_KASIR',
        notes: noteText
      });
    }

    memberPayload.totalCheckIns = totalCheckIns + 1;
    notifyCheckIn(user.id, `${timeClockStr.slice(0, 5)} WIB`);

    return res.status(201).json({
      success: true,
      scanStatus: 'ACTIVE',
      scannedCode: parsedCode,
      databaseSource,
      verifiedAt: timeLabel,
      message: `Akses diizinkan! Selamat datang, ${user.full_name}.`,
      member: memberPayload,
      membership: membershipPayload,
      checkIn: {
        id: checkInId,
        memberId: user.member_id,
        memberName: user.full_name,
        date: dateFormatted,
        time: timeLabel,
        location: loc,
        method: 'QR_SCAN_KASIR',
        notes: noteText
      }
    });
  } catch (error) {
    console.error('adminScanQrCheckIn error:', error);
    return res.status(500).json({
      success: false,
      scanStatus: 'SERVER_ERROR',
      message: 'Gagal mengecek QR member. Coba lagi.'
    });
  }
}
