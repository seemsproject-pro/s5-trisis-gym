import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { pool, isDbConnected, withTransaction } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { wibDateKey, dbDateKey } from '../utils/dateUtils.js';
import { revokeJwtToken, extractRequestToken } from '../middleware/authMiddleware.js';
import {
  getJwtSecret,
  getGoogleClientId,
  setSessionCookie,
  clearSessionCookie
} from '../config/security.js';

const RESERVED_ADMIN_EMAILS = new Set(['admin@trisisgym.com', 'admin@trisisgym.id']);
const VALID_GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

// Proteksi Brute-Force Login per 10 menit: 5 gagal per IP+email dan 20 gagal per akun dari IP mana pun
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 5;
const MAX_ACCOUNT_ATTEMPTS = 20;
const LOCKOUT_WINDOW_MS = 10 * 60 * 1000;

function checkRateLimit(key, max = MAX_LOGIN_ATTEMPTS) {
  const now = Date.now();
  const record = loginAttempts.get(key);
  if (!record) return { blocked: false, remaining: max };

  if (now - record.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    loginAttempts.delete(key);
    return { blocked: false, remaining: max };
  }

  if (record.count >= max) {
    const waitMinutes = Math.ceil((LOCKOUT_WINDOW_MS - (now - record.firstAttemptAt)) / 60000);
    return { blocked: true, waitMinutes };
  }

  return { blocked: false, remaining: max - record.count };
}

function recordFailedAttempt(key) {
  const now = Date.now();
  if (loginAttempts.size > 5000) {
    for (const [k, r] of loginAttempts) {
      if (now - r.firstAttemptAt > LOCKOUT_WINDOW_MS) loginAttempts.delete(k);
    }
  }
  const record = loginAttempts.get(key);
  if (!record || now - record.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAttemptAt: now });
  } else {
    record.count += 1;
    loginAttempts.set(key, record);
  }
}

function clearFailedAttempts(key) {
  loginAttempts.delete(key);
}

function signSecureToken(user) {
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      memberId: user.member_id || user.memberId,
      jti
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

function buildUserPayload(user, membership, profile = null) {
  if (user.role === 'admin') {
    return {
      id: user.id,
      name: user.full_name,
      email: user.email,
      phone: user.phone || null,
      avatarUrl: user.avatar_url || null,
      emergencyContact: user.emergency_contact || '',
      address: user.address || '',
      role: 'admin',
      memberId: user.member_id,
      planId: 'admin',
      planName: 'Administrator Trisis Gym',
      status: 'Aktif',
      hasPaid: true,
      profileCompleted: true,
      validUntil: 'Akses Penuh',
      joinedDate: user.created_at
        ? new Date(user.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
        : '10 Jan 2026'
    };
  }

  const todayStr = wibDateKey();
  const hasMembership = Boolean(membership);
  const endDateRaw = membership?.end_date;
  const endDateIso = dbDateKey(endDateRaw);
  const isExpired = endDateIso ? endDateIso < todayStr : false;
  const isActive = Boolean(hasMembership && membership.status === 'active' && !isExpired);

  const planId = hasMembership ? (membership.plan_id || null) : null;
  const planName = hasMembership ? (membership.plan_name || 'Paket Keanggotaan') : 'Belum Memiliki Paket';
  const statusLabel = !hasMembership ? 'Belum Aktif' : isActive ? 'Aktif' : 'Kadaluarsa';
  const validUntil = hasMembership && endDateRaw
    ? new Date(endDateRaw).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '-';
  const joinedDate = (membership?.start_date || user.created_at)
    ? new Date(membership?.start_date || user.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const explicitIncomplete = profile && (profile.profile_completed === 0 || profile.profile_completed === false);
  const profileCompleted = Boolean(user.phone) && !explicitIncomplete;

  return {
    id: user.id,
    name: user.full_name,
    email: user.email,
    phone: user.phone || null,
    avatarUrl: user.avatar_url || null,
    emergencyContact: user.emergency_contact || '',
    address: user.address || '',
    role: user.role || 'member',
    memberId: user.member_id,
    planId,
    planName,
    status: statusLabel,
    hasPaid: isActive,
    profileCompleted,
    validUntil,
    joinedDate
  };
}

export async function login(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email dan kata sandi wajib diisi.' });
    }

    const rawEmail = String(email).trim().toLowerCase();
    const cleanEmail = rawEmail === 'admin@trisisgym.id' ? 'admin@trisisgym.com' : rawEmail;
    const rateKey = `${req.ip || 'local'}:${cleanEmail}`;
    const accountKey = `account:${cleanEmail}`;
    const ipLimit = checkRateLimit(rateKey);
    const limitStatus = ipLimit.blocked ? ipLimit : checkRateLimit(accountKey, MAX_ACCOUNT_ATTEMPTS);

    if (limitStatus.blocked) {
      return res.status(429).json({
        success: false,
        message: `Terlalu banyak percobaan login gagal. Demi keamanan akun, silakan tunggu ${limitStatus.waitMinutes} menit lagi.`
      });
    }

    let user = null;
    let membership = null;
    let profile = null;

    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT id, email, password_hash, full_name, phone, avatar_url, emergency_contact, address, role, member_id, is_active, created_at FROM users WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (rows.length > 0) user = rows[0];

      if (user) {
        const [mRows] = await pool.query(
          'SELECT plan_id, plan_name, status, start_date, end_date FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
          [user.id]
        );
        membership = mRows[0];

        const [pRows] = await pool.query(
          'SELECT profile_completed FROM profiles WHERE user_id = ? LIMIT 1',
          [user.id]
        );
        profile = pRows[0] || null;
      }
    } else {
      user = localStore.findUserByEmail(cleanEmail);
      if (user) {
        membership = localStore.getMembershipByUserId(user.id);
        profile = localStore.getProfileByUserId(user.id);
      }
    }

    // Sesuai FR-AUTH-06: pesan gagal tidak mengungkap apakah email terdaftar atau tidak
    if (!user) {
      recordFailedAttempt(rateKey);
      recordFailedAttempt(accountKey);
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi tidak valid.'
      });
    }

    if (user.is_active === 0 || user.is_active === false) {
      return res.status(403).json({ success: false, message: 'Akun Anda dinonaktifkan. Hubungi pengelola gym.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password_hash);
    if (!isMatch) {
      recordFailedAttempt(rateKey);
      recordFailedAttempt(accountKey);
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi tidak valid.'
      });
    }

    // Pisahkan ketat portal Member vs Admin bila header X-Portal-Context disertakan
    const portalContext = String(req.headers?.['x-portal-context'] || '').trim().toLowerCase();
    if (portalContext === 'member' && user.role === 'admin') {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_MUST_USE_ADMIN_PORTAL',
        message: 'Akun Administrator tidak dapat masuk melalui halaman Member. Silakan masuk di Portal Admin (/admin).'
      });
    }
    if (portalContext === 'admin' && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        code: 'MEMBER_CANNOT_USE_ADMIN_PORTAL',
        message: 'Akun Member tidak memiliki hak akses Portal Admin. Silakan masuk di halaman Login Member (/login).'
      });
    }

    clearFailedAttempts(rateKey);
    clearFailedAttempts(accountKey);
    const token = signSecureToken(user);
    const userPayload = buildUserPayload(user, membership, profile);
    setSessionCookie(res, token, user.role === 'admin' ? 'admin' : 'member');

    return res.json({
      success: true,
      message: 'Autentikasi berhasil.',
      token,
      user: userPayload
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server saat memverifikasi login.' });
  }
}

export async function register(req, res) {
  try {
    const {
      name,
      email,
      password,
      phone,
      gender = 'male',
      goal = 'muscle_building',
      age = 23,
      height = 172,
      weight = 68,
      targetWeight = 70,
      daysPerWeek = 4,
      experienceLevel = 'intermediate'
    } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Nama lengkap, email, dan kata sandi wajib diisi.' });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Format alamat email tidak valid.' });
    }

    if (RESERVED_ADMIN_EMAILS.has(cleanEmail)) {
      return res.status(403).json({ success: false, message: 'Alamat email ini tidak tersedia untuk pendaftaran member.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter demi keamanan akun Anda.' });
    }

    // Pembuatan akun member baru saja (pemilihan paket & pembayaran dilakukan setelah login di Dashboard Member)
    const memberId = `TRISIS-M-2026-${Math.floor(100 + Math.random() * 900)}`;
    const userId = `usr_${crypto.randomUUID()}`;
    const passwordHash = await bcrypt.hash(String(password), 12);
    const createdAt = new Date();

    if (isDbConnected) {
      const [existing] = await pool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
      if (existing.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Alamat email ini sudah terdaftar. Silakan masuk (login) atau gunakan email lain.'
        });
      }

      const profileId = `prof_${crypto.randomUUID()}`;

      await withTransaction(async (conn) => {
        await conn.query(
          'INSERT INTO users (id, email, password_hash, full_name, phone, role, member_id, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [userId, cleanEmail, passwordHash, cleanName, phone ? String(phone).trim() : null, 'member', memberId, 1]
        );

        await conn.query(
          `INSERT INTO profiles (id, user_id, age, gender, height_cm, weight_kg, target_weight_kg, fitness_goal, experience_level, days_per_week, profile_completed)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            profileId,
            userId,
            Number(age) || 23,
            gender === 'female' ? 'female' : 'male',
            Number(height) || 172,
            Number(weight) || 68,
            Number(targetWeight) || 70,
            goal || 'muscle_building',
            experienceLevel || 'intermediate',
            Number(daysPerWeek) || 4,
            phone && String(phone).trim().length >= 8 ? 1 : 0
          ]
        );
      });
    } else {
      if (localStore.findUserByEmail(cleanEmail)) {
        return res.status(409).json({
          success: false,
          message: 'Alamat email ini sudah terdaftar. Silakan masuk (login) atau gunakan email lain.'
        });
      }

      localStore.addUser({
        id: userId,
        email: cleanEmail,
        password_hash: passwordHash,
        full_name: cleanName,
        phone: phone ? String(phone).trim() : null,
        role: 'member',
        member_id: memberId,
        is_active: 1,
        created_at: createdAt.toISOString()
      });

      localStore.setProfile(userId, {
        age: Number(age) || 23,
        gender: gender === 'female' ? 'female' : 'male',
        height_cm: Number(height) || 172,
        weight_kg: Number(weight) || 68,
        target_weight_kg: Number(targetWeight) || 70,
        fitness_goal: goal || 'muscle_building',
        experience_level: experienceLevel || 'intermediate',
        days_per_week: Number(daysPerWeek) || 4,
        profile_completed: phone && String(phone).trim().length >= 8 ? 1 : 0,
        medical_notes: null
      });
    }

    const createdUser = {
      id: userId,
      email: cleanEmail,
      full_name: cleanName,
      phone: phone ? String(phone).trim() : null,
      role: 'member',
      member_id: memberId,
      created_at: createdAt.toISOString()
    };

    const token = signSecureToken(createdUser);
    const userPayload = buildUserPayload(createdUser, null, {
      profile_completed: phone && String(phone).trim().length >= 8 ? 1 : 0
    });
    setSessionCookie(res, token, 'member');

    return res.status(201).json({
      success: true,
      message: 'Akun member berhasil dibuat! Silakan pilih paket keanggotaan di Dashboard Member.',
      token,
      user: userPayload
    });
  } catch (error) {
    console.error('Register error:', error.message);
    return res.status(500).json({ success: false, message: 'Gagal memproses pendaftaran member baru di server.' });
  }
}

export async function getMe(req, res) {
  try {
    let user = null;
    let membership = null;
    let profile = null;

    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT id, email, full_name, phone, avatar_url, emergency_contact, address, role, member_id, is_active, created_at FROM users WHERE id = ? LIMIT 1',
        [req.user.id]
      );
      user = rows[0];

      if (user) {
        const [mRows] = await pool.query(
          'SELECT plan_id, plan_name, status, start_date, end_date FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
          [user.id]
        );
        membership = mRows[0];

        const [pRows] = await pool.query(
          'SELECT profile_completed FROM profiles WHERE user_id = ? LIMIT 1',
          [user.id]
        );
        profile = pRows[0] || null;
      }
    } else {
      user = localStore.findUserById(req.user.id);
      if (user) {
        membership = localStore.getMembershipByUserId(user.id);
        profile = localStore.getProfileByUserId(user.id);
      }
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
    }

    return res.json({
      success: true,
      user: buildUserPayload(user, membership, profile)
    });
  } catch (error) {
    console.error('GetMe error:', error.message);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data sesi pengguna.' });
  }
}

export async function logout(req, res) {
  try {
    const portal = String(req.headers?.['x-portal-context'] || '').trim().toLowerCase();
    const scope = portal === 'admin' ? 'admin' : portal === 'member' ? 'member' : 'all';
    const token = extractRequestToken(req);
    if (token) {
      const decoded = jwt.decode(token);
      await revokeJwtToken(token, decoded?.jti);
    }
    clearSessionCookie(res, scope);
    return res.json({
      success: true,
      message: 'Sesi berhasil diakhiri dan token keamanan telah dicabut.'
    });
  } catch (error) {
    console.error('Logout error:', error.message);
    return res.status(500).json({ success: false, message: 'Gagal memproses logout.' });
  }
}

async function verifyGoogleIdToken(idToken) {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('GOOGLE_CLIENT_ID belum dikonfigurasi di server.');
  }

  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken: String(idToken),
    audience: clientId
  });
  const payload = ticket.getPayload();

  if (!payload) {
    throw new Error('Payload ID Token Google kosong.');
  }
  if (!VALID_GOOGLE_ISSUERS.has(payload.iss)) {
    throw new Error('Issuer ID Token Google tidak valid.');
  }
  if (payload.aud !== clientId) {
    throw new Error('Audience ID Token Google tidak cocok.');
  }
  if (!payload.exp || payload.exp * 1000 <= Date.now()) {
    throw new Error('ID Token Google sudah kedaluwarsa.');
  }
  if (payload.email_verified !== true || !payload.email) {
    throw new Error('Email akun Google belum terverifikasi.');
  }

  return {
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || payload.email.split('@')[0]).trim(),
    picture: payload.picture ? String(payload.picture) : null,
    googleId: String(payload.sub || '')
  };
}

export async function googleLogin(req, res) {
  try {
    const { credential, intent } = req.body || {};
    const authIntent = String(intent || 'login').trim().toLowerCase() === 'register' ? 'register' : 'login';

    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({
        success: false,
        code: 'GOOGLE_CREDENTIAL_REQUIRED',
        message: 'ID Token Google (credential) dari Google Identity Services wajib disertakan.'
      });
    }

    // Wajib verifikasi kriptografis ID Token Google melalui google-auth-library (aud, iss, exp, email_verified)
    let verifiedEmail = null;
    let verifiedName = null;
    let verifiedPicture = null;
    try {
      const verified = await verifyGoogleIdToken(credential);
      verifiedEmail = verified.email;
      verifiedName = verified.name;
      verifiedPicture = verified.picture || null;
    } catch {
      return res.status(401).json({
        success: false,
        code: 'INVALID_GOOGLE_TOKEN',
        message: 'Verifikasi ID Token Google gagal, kedaluwarsa, atau tidak cocok dengan Client ID aplikasi.'
      });
    }

    const cleanEmail = verifiedEmail.trim().toLowerCase();

    // Proteksi Ketat: Jalur Google / Demo Google TIDAK PERNAH boleh mengakses/menimpa akun admin
    if (RESERVED_ADMIN_EMAILS.has(cleanEmail)) {
      return res.status(403).json({
        success: false,
        code: 'ADMIN_GOOGLE_BLOCKED',
        message: 'Akun Administrator tidak dapat masuk melalui jalur Google. Gunakan portal /admin dengan kata sandi.'
      });
    }

    let user = null;
    let membership = null;
    let profile = null;
    let isNewUser = false;

    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT id, email, full_name, phone, avatar_url, emergency_contact, address, role, member_id, is_active, created_at FROM users WHERE email = ?',
        [cleanEmail]
      );
      if (rows.length > 0) user = rows[0];

      if (user) {
        if (user.role === 'admin') {
          return res.status(403).json({
            success: false,
            code: 'ADMIN_GOOGLE_BLOCKED',
            message: 'Akun Administrator tidak dapat masuk melalui jalur Google. Gunakan portal /admin dengan kata sandi.'
          });
        }
        if (authIntent === 'register') {
          return res.status(409).json({
            success: false,
            code: 'ACCOUNT_ALREADY_EXISTS',
            message: 'Akun Google ini sudah terdaftar sebagai member Trisis Gym. Silakan masuk melalui menu Login.'
          });
        }
        if (!user.avatar_url && verifiedPicture) {
          await pool.query('UPDATE users SET avatar_url = ? WHERE id = ?', [verifiedPicture, user.id]).catch(() => {});
          user.avatar_url = verifiedPicture;
        }
        const [mRows] = await pool.query(
          'SELECT plan_id, plan_name, status, start_date, end_date FROM memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
          [user.id]
        );
        membership = mRows[0];

        const [pRows] = await pool.query(
          'SELECT profile_completed FROM profiles WHERE user_id = ? LIMIT 1',
          [user.id]
        );
        profile = pRows[0] || null;
      } else {
        // Jika user memilih LOGIN tetapi email Google belum ada di database -> WAJIB DITOLAK (harus daftar dulu)
        if (authIntent !== 'register') {
          return res.status(404).json({
            success: false,
            code: 'ACCOUNT_NOT_REGISTERED',
            message: 'Akun Google ini belum terdaftar di database Trisis Gym. Silakan daftar akun baru terlebih dahulu.'
          });
        }

        isNewUser = true;
        const userId = `usr_${crypto.randomUUID()}`;
        const randomNum = Math.floor(100 + Math.random() * 900);
        const memberId = `TRISIS-G-2026-${randomNum}`;
        const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        const profileId = `prof_${crypto.randomUUID()}`;

        await withTransaction(async (conn) => {
          await conn.query(
            'INSERT INTO users (id, email, password_hash, full_name, phone, avatar_url, role, member_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [userId, cleanEmail, randomHash, verifiedName, null, verifiedPicture, 'member', memberId]
          );

          await conn.query(
            'INSERT INTO profiles (id, user_id, fitness_goal, profile_completed) VALUES (?, ?, ?, ?)',
            [profileId, userId, 'general_fitness', 0]
          );
        });

        user = {
          id: userId,
          email: cleanEmail,
          full_name: verifiedName,
          phone: null,
          avatar_url: verifiedPicture,
          emergency_contact: '',
          address: '',
          role: 'member',
          member_id: memberId,
          is_active: 1,
          created_at: new Date().toISOString()
        };
        membership = null;
        profile = { profile_completed: 0 };
      }
    } else {
      user = localStore.findUserByEmail(cleanEmail);
      if (user) {
        if (user.role === 'admin') {
          return res.status(403).json({
            success: false,
            code: 'ADMIN_GOOGLE_BLOCKED',
            message: 'Akun Administrator tidak dapat masuk melalui jalur Google. Gunakan portal /admin dengan kata sandi.'
          });
        }
        if (authIntent === 'register') {
          return res.status(409).json({
            success: false,
            code: 'ACCOUNT_ALREADY_EXISTS',
            message: 'Akun Google ini sudah terdaftar sebagai member Trisis Gym. Silakan masuk melalui menu Login.'
          });
        }
        membership = localStore.getMembershipByUserId(user.id);
        profile = localStore.getProfileByUserId(user.id);
      } else {
        if (authIntent !== 'register') {
          return res.status(404).json({
            success: false,
            code: 'ACCOUNT_NOT_REGISTERED',
            message: 'Akun Google ini belum terdaftar di database Trisis Gym. Silakan daftar akun baru terlebih dahulu.'
          });
        }

        isNewUser = true;
        const userId = `usr_${crypto.randomUUID()}`;
        const randomNum = Math.floor(100 + Math.random() * 900);
        const memberId = `TRISIS-G-2026-${randomNum}`;
        const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

        const newUser = {
          id: userId,
          email: cleanEmail,
          password_hash: randomHash,
          full_name: verifiedName,
          phone: null,
          avatar_url: verifiedPicture,
          emergency_contact: '',
          address: '',
          role: 'member',
          member_id: memberId,
          is_active: 1,
          created_at: new Date().toISOString()
        };
        localStore.addUser(newUser);
        localStore.setProfile(userId, { fitness_goal: 'general_fitness', profile_completed: 0 });

        user = newUser;
        membership = null;
        profile = { profile_completed: 0 };
      }
    }

    if (user.is_active === 0 || user.is_active === false) {
      return res.status(403).json({ success: false, message: 'Akun Anda dinonaktifkan. Hubungi pengelola gym.' });
    }

    const token = signSecureToken(user);
    const userPayload = buildUserPayload(user, membership, profile);
    setSessionCookie(res, token, user.role === 'admin' ? 'admin' : 'member');

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: isNewUser
        ? 'Akun Google berhasil didaftarkan! Silakan lengkapi profil Anda terlebih dahulu.'
        : 'Login Google terverifikasi berhasil.',
      authMethod: 'GOOGLE_VERIFIED',
      isNewUser,
      token,
      user: userPayload
    });
  } catch (error) {
    console.error('Google login error:', error.message);
    return res.status(500).json({ success: false, message: 'Terjadi kesalahan saat memproses login Google.' });
  }
}
