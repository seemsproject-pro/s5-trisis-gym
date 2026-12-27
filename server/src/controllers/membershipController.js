import { pool, isDbConnected, withTransaction } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { getSeedPassword } from '../config/security.js';
import { DEFAULT_CMS_SETTINGS } from './gymSettingsController.js';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const RESERVED_ADMIN_EMAILS = new Set(['admin@trisisgym.com', 'admin@trisisgym.id']);

function toDateKey(val) {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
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

function addDaysToDateKey(baseKey, days) {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + Number(days || 0));
  return toDateKey(dt);
}

function normalizePlanAlias(rawPlanId) {
  const clean = String(rawPlanId || '').trim().toLowerCase();
  if (!clean || clean === 'none' || clean === 'belum_aktif') return null;
  if (clean === 'per_visit' || clean === 'harian') return 'per_visit';
  if (clean === 'tahunan' || clean === 'annual') return 'tahunan';
  if (clean === 'bulanan' || clean === 'reguler' || clean === 'monthly' || clean === 'mahasiswa') return 'bulanan';
  return null;
}

async function loadDynamicPlanCatalog() {
  const local = localStore.getSettings() || {};
  let parsedCms = {};

  if (isDbConnected) {
    try {
      const [rows] = await pool.query('SELECT cms_json FROM gym_settings WHERE id = 1');
      if (rows.length > 0 && rows[0].cms_json) {
        parsedCms = typeof rows[0].cms_json === 'string' ? JSON.parse(rows[0].cms_json) : rows[0].cms_json;
      }
    } catch {
      parsedCms = {};
    }
  }

  const merged = {
    ...DEFAULT_CMS_SETTINGS,
    ...local,
    ...parsedCms
  };

  return {
    per_visit: {
      planId: 'per_visit',
      planName: String(merged.planPerVisitName || 'Per-Visit (Harian Flex)').trim(),
      pricePaid: Math.max(1000, Math.round(Number(merged.pricePerVisit ?? 25000))),
      days: 1
    },
    bulanan: {
      planId: 'bulanan',
      planName: String(merged.planMonthlyName || 'Paket Bulanan (Monthly Pass)').trim(),
      pricePaid: Math.max(1000, Math.round(Number(merged.priceMonthly ?? 100000))),
      days: 30
    },
    tahunan: {
      planId: 'tahunan',
      planName: String(merged.planAnnualName || 'Paket Tahunan (Annual Pass)').trim(),
      pricePaid: Math.max(1000, Math.round(Number(merged.priceAnnual ?? 1200000))),
      days: 365
    }
  };
}

function evaluateMembershipStatus(membershipRow, todayKey) {
  if (!membershipRow || !membershipRow.status || membershipRow.status === 'inactive' || membershipRow.status === 'unpaid') {
    return { statusLabel: 'Belum Aktif', isActive: false, startKey: null, endKey: null };
  }
  const startKey = toDateKey(membershipRow.start_date);
  const endKey = toDateKey(membershipRow.end_date);
  const isDateExpired = Boolean(endKey && endKey < todayKey);
  const isActive = membershipRow.status === 'active' && !isDateExpired;
  return {
    statusLabel: isActive ? 'Aktif' : 'Kadaluarsa',
    isActive,
    startKey,
    endKey
  };
}

export async function getMyMembership(req, res) {
  try {
    const userId = req.user.id;
    let membership = null;

    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT id, plan_id, plan_name, status, start_date, end_date, price_paid FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
        [userId]
      );
      if (rows.length > 0) membership = rows[0];
    } else {
      membership = localStore.getMembershipByUserId(userId);
    }

    const todayKey = toDateKey(new Date());
    const evalState = evaluateMembershipStatus(membership, todayKey);

    if (!membership || evalState.statusLabel === 'Belum Aktif') {
      return res.json({
        success: true,
        data: {
          planId: null,
          planName: 'Belum Memiliki Paket',
          status: 'Belum Aktif',
          validUntil: '-',
          validUntilIso: ''
        }
      });
    }

    return res.json({
      success: true,
      data: {
        id: membership.id,
        planId: membership.plan_id,
        planName: membership.plan_name,
        status: evalState.statusLabel,
        startDate: formatDateIdFromKey(evalState.startKey),
        validUntil: formatDateIdFromKey(evalState.endKey),
        validUntilIso: evalState.endKey || ''
      }
    });
  } catch (error) {
    console.error('getMyMembership error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data keanggotaan.' });
  }
}

export async function getAllMembers(req, res) {
  try {
    const todayKey = toDateKey(new Date());

    if (isDbConnected) {
      const [rows] = await pool.query(`
        SELECT 
          u.id, 
          u.full_name as name, 
          u.email, 
          u.phone, 
          u.member_id as memberId,
          u.created_at as userCreatedAt,
          m.plan_name as planName,
          m.plan_id as planId,
          m.status,
          m.start_date as joinedDate,
          m.end_date as validUntil,
          m.created_at as memCreatedAt,
          p.fitness_goal as goal,
          (SELECT COUNT(*) FROM checkins c WHERE c.user_id = u.id) as totalCheckIns
        FROM users u
        LEFT JOIN memberships m ON u.id = m.user_id
        LEFT JOIN profiles p ON u.id = p.user_id
        WHERE u.role = 'member'
        ORDER BY u.created_at DESC, m.created_at DESC
      `);

      const seenIds = new Set();
      const uniqueRows = [];
      for (const r of rows) {
        if (!seenIds.has(r.id)) {
          seenIds.add(r.id);
          uniqueRows.push(r);
        }
      }

      const members = uniqueRows.map((r) => {
        const evalState = evaluateMembershipStatus(
          r.status ? { status: r.status, start_date: r.joinedDate, end_date: r.validUntil } : null,
          todayKey
        );
        const hasPlan = evalState.statusLabel !== 'Belum Aktif';
        const joinedKey = evalState.startKey || toDateKey(r.userCreatedAt);
        return {
          id: r.id,
          name: r.name,
          email: r.email,
          phone: r.phone || '-',
          memberId: r.memberId,
          planName: hasPlan ? (r.planName || 'Paket Keanggotaan') : 'Belum Memiliki Paket',
          planId: hasPlan ? (r.planId || null) : null,
          status: evalState.statusLabel,
          hasPaid: evalState.isActive,
          joinedDate: formatDateIdFromKey(joinedKey),
          validUntil: hasPlan ? formatDateIdFromKey(evalState.endKey) : '-',
          validUntilIso: hasPlan ? (evalState.endKey || '') : '',
          totalCheckIns: Number(r.totalCheckIns || 0),
          goal: r.goal || 'general_fitness'
        };
      });

      return res.json({ success: true, data: members });
    }

    const members = localStore.getAllMembers();
    return res.json({ success: true, data: members });
  } catch (error) {
    console.error('getAllMembers error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil daftar member.' });
  }
}

export async function createMember(req, res) {
  try {
    const {
      name,
      email,
      phone,
      planId: rawPlanId,
      planName: rawPlanName,
      status: rawStatus = 'Aktif',
      validUntilDate,
      validUntil,
      goal
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Nama member wajib diisi.' });
    }

    const cleanEmail = email && String(email).trim()
      ? String(email).trim().toLowerCase()
      : `member_${Date.now()}@trisisgym.com`;

    if (RESERVED_ADMIN_EMAILS.has(cleanEmail)) {
      return res.status(403).json({ success: false, message: 'Email administrator tidak dapat dipakai untuk member.' });
    }

    const catalog = await loadDynamicPlanCatalog();
    const isUnpaidDesired = rawStatus === 'Belum Aktif' || rawPlanId === 'none' || rawPlanId === 'belum_aktif';
    const canonicalPlanId = isUnpaidDesired ? null : (normalizePlanAlias(rawPlanId) || 'bulanan');
    const selectedPlan = canonicalPlanId ? catalog[canonicalPlanId] : null;

    const resolvedPlanName = isUnpaidDesired
      ? 'Belum Memiliki Paket'
      : (rawPlanName && String(rawPlanName).trim()) || selectedPlan.planName;

    const todayKey = toDateKey(new Date());
    const explicitEndKey = toDateKey(validUntilDate) || (/^\d{4}-\d{2}-\d{2}/.test(String(validUntil || '')) ? toDateKey(validUntil) : null);
    const computedEndKey = isUnpaidDesired
      ? null
      : explicitEndKey || addDaysToDateKey(todayKey, selectedPlan?.days || 30);

    const dbMemStatus = rawStatus === 'Kadaluarsa' ? 'expired' : 'active';
    const userId = `usr_${crypto.randomUUID()}`;
    const prefix = canonicalPlanId === 'per_visit' ? 'V' : canonicalPlanId === 'tahunan' ? 'T' : 'R';
    const memberId = `TRISIS-${prefix}-2026-${Math.floor(100 + Math.random() * 900)}`;
    const cleanPhone = phone && String(phone).trim() ? String(phone).trim() : null;
    const defaultHash = await bcrypt.hash(
      req.body?.password ? String(req.body.password) : getSeedPassword('MEMBER_SEED_PASSWORD'),
      10
    );

    if (isDbConnected) {
      const [dupRows] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
      if (dupRows.length > 0) {
        return res.status(409).json({ success: false, message: 'Email member sudah terdaftar di sistem.' });
      }

      const membershipId = `mem_${crypto.randomUUID()}`;
      const profileId = `prof_${crypto.randomUUID()}`;

      await withTransaction(async (conn) => {
        await conn.query(
          'INSERT INTO users (id, email, password_hash, full_name, phone, role, member_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [userId, cleanEmail, defaultHash, String(name).trim(), cleanPhone, 'member', memberId]
        );

        if (!isUnpaidDesired && canonicalPlanId) {
          await conn.query(
            'INSERT INTO memberships (id, user_id, plan_id, plan_name, status, start_date, end_date, price_paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [membershipId, userId, canonicalPlanId, resolvedPlanName, dbMemStatus, todayKey, computedEndKey, selectedPlan?.pricePaid || 0]
          );
        }

        await conn.query(
          'INSERT INTO profiles (id, user_id, fitness_goal, profile_completed) VALUES (?, ?, ?, ?)',
          [profileId, userId, goal || 'general_fitness', cleanPhone ? 1 : 0]
        );
      });
    } else {
      if (localStore.findUserByEmail(cleanEmail)) {
        return res.status(409).json({ success: false, message: 'Email member sudah terdaftar di sistem.' });
      }
      localStore.addUser({
        id: userId,
        email: cleanEmail,
        password_hash: defaultHash,
        full_name: String(name).trim(),
        phone: cleanPhone,
        role: 'member',
        member_id: memberId,
        is_active: 1,
        created_at: new Date().toISOString()
      });

      if (!isUnpaidDesired && canonicalPlanId) {
        localStore.addMembership({
          id: `mem_${Date.now()}`,
          user_id: userId,
          plan_id: canonicalPlanId,
          plan_name: resolvedPlanName,
          status: dbMemStatus,
          start_date: todayKey,
          end_date: computedEndKey,
          price_paid: selectedPlan?.pricePaid || 0
        });
      }

      localStore.setProfile(userId, {
        fitness_goal: goal || 'general_fitness',
        profile_completed: cleanPhone ? 1 : 0
      });
    }

    const finalStatusLabel = isUnpaidDesired
      ? 'Belum Aktif'
      : dbMemStatus === 'active' && (!computedEndKey || computedEndKey >= todayKey)
      ? 'Aktif'
      : 'Kadaluarsa';

    return res.status(201).json({
      success: true,
      message: 'Member baru berhasil ditambahkan.',
      data: {
        id: userId,
        name: String(name).trim(),
        email: cleanEmail,
        phone: cleanPhone || '-',
        memberId,
        planName: resolvedPlanName,
        planId: canonicalPlanId,
        status: finalStatusLabel,
        hasPaid: finalStatusLabel === 'Aktif',
        joinedDate: formatDateIdFromKey(todayKey),
        validUntil: isUnpaidDesired ? '-' : formatDateIdFromKey(computedEndKey),
        validUntilIso: isUnpaidDesired ? '' : (computedEndKey || ''),
        totalCheckIns: 0,
        goal: goal || 'general_fitness'
      }
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Email atau ID member sudah terdaftar di sistem.' });
    }
    console.error('createMember error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan member baru.' });
  }
}

export async function updateMember(req, res) {
  try {
    const { id } = req.params;
    const {
      name,
      email,
      phone,
      planName: rawPlanName,
      planId: rawPlanId,
      status,
      validUntilDate,
      validUntil
    } = req.body || {};

    const cleanName = name !== undefined && String(name).trim() ? String(name).trim() : undefined;
    const cleanEmail = email !== undefined && String(email).trim() ? String(email).trim().toLowerCase() : undefined;
    const cleanPhone =
      phone !== undefined
        ? String(phone).trim() === '-' || String(phone).trim() === ''
          ? null
          : String(phone).trim()
        : undefined;

    if (cleanEmail && RESERVED_ADMIN_EMAILS.has(cleanEmail)) {
      return res.status(403).json({
        success: false,
        message: 'Email administrator tidak dapat digunakan untuk akun member.'
      });
    }

    const catalog = await loadDynamicPlanCatalog();
    const todayKey = toDateKey(new Date());
    const explicitEndKey =
      toDateKey(validUntilDate) ||
      (/^\d{4}-\d{2}-\d{2}/.test(String(validUntil || '')) ? toDateKey(validUntil) : null);

    const setToUnpaid = status === 'Belum Aktif' || rawPlanId === 'none' || rawPlanId === 'belum_aktif';
    const hasMembershipMutation =
      rawPlanName !== undefined ||
      rawPlanId !== undefined ||
      status !== undefined ||
      explicitEndKey !== null;

    if (isDbConnected) {
      const [existingRows] = await pool.query('SELECT id, email, role FROM users WHERE id = ? LIMIT 1', [id]);
      if (existingRows.length === 0) {
        return res.status(404).json({ success: false, message: 'Member tidak ditemukan.' });
      }
      if (existingRows[0].role !== 'member') {
        return res.status(403).json({
          success: false,
          code: 'CANNOT_UPDATE_ADMIN',
          message: 'Akun administrator tidak dapat diubah melalui endpoint manajemen member.'
        });
      }

      if (cleanEmail && cleanEmail !== String(existingRows[0].email || '').toLowerCase()) {
        const [dupEmail] = await pool.query('SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1', [cleanEmail, id]);
        if (dupEmail.length > 0) {
          return res.status(409).json({ success: false, message: 'Alamat email sudah dipakai member lain.' });
        }
      }

      await withTransaction(async (conn) => {
        if (cleanName !== undefined || cleanEmail !== undefined || cleanPhone !== undefined) {
          const fields = [];
          const params = [];
          if (cleanName !== undefined) {
            fields.push('full_name = ?');
            params.push(cleanName);
          }
          if (cleanEmail !== undefined) {
            fields.push('email = ?');
            params.push(cleanEmail);
          }
          if (cleanPhone !== undefined) {
            fields.push('phone = ?');
            params.push(cleanPhone);
          }
          if (fields.length > 0) {
            params.push(id);
            await conn.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ? AND role = 'member'`, params);
          }
        }

        if (hasMembershipMutation) {
          if (setToUnpaid) {
            await conn.query('DELETE FROM memberships WHERE user_id = ?', [id]);
          } else {
            const [memRows] = await conn.query(
              'SELECT id, plan_id, plan_name, status, start_date, end_date, price_paid FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE',
              [id]
            );
            const currentMem = memRows[0] || null;
            const resolvedPlanId =
              normalizePlanAlias(rawPlanId) ||
              normalizePlanAlias(currentMem?.plan_id) ||
              'bulanan';
            const catalogPlan = catalog[resolvedPlanId] || catalog.bulanan;

            const nextPlanId = rawPlanId !== undefined ? resolvedPlanId : (currentMem?.plan_id || resolvedPlanId);
            const nextPlanName =
              rawPlanName !== undefined && String(rawPlanName).trim()
                ? String(rawPlanName).trim()
                : rawPlanId !== undefined && rawPlanId !== currentMem?.plan_id
                ? catalogPlan.planName
                : currentMem?.plan_name || catalogPlan.planName;

            const nextDbStatus =
              status !== undefined
                ? status === 'Kadaluarsa'
                  ? 'expired'
                  : 'active'
                : currentMem?.status || 'active';

            const currentEndKey = toDateKey(currentMem?.end_date);
            let nextEndKey = explicitEndKey || currentEndKey;
            if (!nextEndKey || (nextDbStatus === 'active' && !explicitEndKey && nextEndKey < todayKey)) {
              nextEndKey = addDaysToDateKey(todayKey, catalogPlan.days);
            }
            const nextStartKey = toDateKey(currentMem?.start_date) || todayKey;

            if (currentMem) {
              await conn.query(
                `UPDATE memberships
                 SET plan_id = ?, plan_name = ?, status = ?, start_date = ?, end_date = ?, price_paid = COALESCE(price_paid, ?)
                 WHERE id = ?`,
                [nextPlanId, nextPlanName, nextDbStatus, nextStartKey, nextEndKey, catalogPlan.pricePaid, currentMem.id]
              );
            } else {
              const newMemId = `mem_${crypto.randomUUID()}`;
              await conn.query(
                `INSERT INTO memberships (id, user_id, plan_id, plan_name, status, start_date, end_date, price_paid)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [newMemId, id, nextPlanId, nextPlanName, nextDbStatus, nextStartKey, nextEndKey, catalogPlan.pricePaid]
              );
            }
          }
        }
      });
    } else {
      const u = localStore.findUserById(id);
      if (!u) {
        return res.status(404).json({ success: false, message: 'Member tidak ditemukan.' });
      }
      if (u.role !== 'member') {
        return res.status(403).json({
          success: false,
          code: 'CANNOT_UPDATE_ADMIN',
          message: 'Akun administrator tidak dapat diubah melalui endpoint manajemen member.'
        });
      }
      if (cleanEmail && cleanEmail !== String(u.email || '').toLowerCase()) {
        const dup = localStore.findUserByEmail(cleanEmail);
        if (dup && dup.id !== id) {
          return res.status(409).json({ success: false, message: 'Alamat email sudah dipakai member lain.' });
        }
        u.email = cleanEmail;
      }
      if (cleanName !== undefined) u.full_name = cleanName;
      if (cleanPhone !== undefined) u.phone = cleanPhone;

      if (hasMembershipMutation) {
        if (setToUnpaid) {
          localStore.removeMembershipsByUserId(id);
        } else {
          const currentMem = localStore.getMembershipByUserId(id);
          const resolvedPlanId =
            normalizePlanAlias(rawPlanId) ||
            normalizePlanAlias(currentMem?.plan_id) ||
            'bulanan';
          const catalogPlan = catalog[resolvedPlanId] || catalog.bulanan;

          const nextPlanId = rawPlanId !== undefined ? resolvedPlanId : (currentMem?.plan_id || resolvedPlanId);
          const nextPlanName =
            rawPlanName !== undefined && String(rawPlanName).trim()
              ? String(rawPlanName).trim()
              : rawPlanId !== undefined && rawPlanId !== currentMem?.plan_id
              ? catalogPlan.planName
              : currentMem?.plan_name || catalogPlan.planName;

          const nextDbStatus =
            status !== undefined
              ? status === 'Kadaluarsa'
                ? 'expired'
                : 'active'
              : currentMem?.status || 'active';

          const currentEndKey = toDateKey(currentMem?.end_date);
          let nextEndKey = explicitEndKey || currentEndKey;
          if (!nextEndKey || (nextDbStatus === 'active' && !explicitEndKey && nextEndKey < todayKey)) {
            nextEndKey = addDaysToDateKey(todayKey, catalogPlan.days);
          }
          const nextStartKey = toDateKey(currentMem?.start_date) || todayKey;

          if (currentMem) {
            localStore.updateMembership(id, {
              plan_id: nextPlanId,
              plan_name: nextPlanName,
              status: nextDbStatus,
              start_date: nextStartKey,
              end_date: nextEndKey
            });
          } else {
            localStore.addMembership({
              id: `mem_${Date.now()}`,
              user_id: id,
              plan_id: nextPlanId,
              plan_name: nextPlanName,
              status: nextDbStatus,
              start_date: nextStartKey,
              end_date: nextEndKey,
              price_paid: catalogPlan.pricePaid
            });
          }
        }
      }
      localStore.save(localStore.get());
    }

    return res.json({ success: true, message: 'Data member berhasil diperbarui.' });
  } catch (error) {
    console.error('updateMember error:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui data member.' });
  }
}

export async function deleteMember(req, res) {
  try {
    const { id } = req.params;
    if (isDbConnected) {
      const [rows] = await pool.query('SELECT id, role FROM users WHERE id = ? LIMIT 1', [id]);
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Member tidak ditemukan.' });
      }
      if (rows[0].role !== 'member') {
        return res.status(403).json({
          success: false,
          code: 'CANNOT_DELETE_ADMIN',
          message: 'Akun administrator tidak dapat dihapus melalui endpoint manajemen member.'
        });
      }
      await pool.query("DELETE FROM users WHERE id = ? AND role = 'member'", [id]);
    } else {
      const result = localStore.deleteUser(id);
      if (!result.deleted) {
        if (result.reason === 'FORBIDDEN_ADMIN') {
          return res.status(403).json({
            success: false,
            code: 'CANNOT_DELETE_ADMIN',
            message: 'Akun administrator tidak dapat dihapus melalui endpoint manajemen member.'
          });
        }
        return res.status(404).json({ success: false, message: 'Member tidak ditemukan.' });
      }
    }
    return res.json({ success: true, message: 'Member berhasil dihapus.' });
  } catch (error) {
    console.error('deleteMember error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menghapus member.' });
  }
}

export async function activateMembership(req, res) {
  try {
    const userId = req.user.id;
    const canonicalId = normalizePlanAlias(req.body?.planId);

    if (!canonicalId) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PLAN_ID',
        message: 'Paket keanggotaan (planId) tidak valid. Pilih paket per_visit, bulanan, atau tahunan.'
      });
    }

    const catalog = await loadDynamicPlanCatalog();
    const planConfig = catalog[canonicalId];
    const todayKey = toDateKey(new Date());
    const endKey = addDaysToDateKey(todayKey, planConfig.days);
    const validUntilStr = formatDateIdFromKey(endKey);

    if (isDbConnected) {
      const membershipId = `mem_${crypto.randomUUID()}`;
      await pool.query(
        'INSERT INTO memberships (id, user_id, plan_id, plan_name, status, start_date, end_date, price_paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [membershipId, userId, canonicalId, planConfig.planName, 'active', todayKey, endKey, planConfig.pricePaid]
      );
    } else {
      localStore.addMembership({
        id: `mem_${Date.now()}`,
        user_id: userId,
        plan_id: canonicalId,
        plan_name: planConfig.planName,
        status: 'active',
        start_date: todayKey,
        end_date: endKey,
        price_paid: planConfig.pricePaid
      });
    }

    return res.json({
      success: true,
      message: `Aktivasi ${planConfig.planName} berhasil. Masa aktif berlaku s/d ${validUntilStr}.`,
      data: {
        planId: canonicalId,
        planName: planConfig.planName,
        pricePaid: planConfig.pricePaid,
        validUntil: validUntilStr,
        validUntilIso: endKey,
        status: 'Aktif',
        hasPaid: true
      }
    });
  } catch (error) {
    console.error('activateMembership error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengaktifkan paket membership.' });
  }
}
