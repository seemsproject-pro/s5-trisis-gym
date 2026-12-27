import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { pool, isDbConnected } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import {
  getJwtSecret,
  parseCookies,
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  MEMBER_SESSION_COOKIE_NAME
} from '../config/security.js';

dotenv.config();

const revokedTokensMemory = new Set();

export async function revokeJwtToken(token, jti) {
  if (token) {
    revokedTokensMemory.add(token);
    localStore.revokeToken(token);
  }
  if (jti) {
    revokedTokensMemory.add(jti);
    localStore.revokeToken(jti);
    if (isDbConnected) {
      try {
        await pool.query('INSERT IGNORE INTO revoked_tokens (token_key) VALUES (?)', [String(jti)]);
      } catch {
        // Fallback ke memory & localStore bila tabel belum terinisialisasi
      }
    }
  }
}

export function isJwtTokenRevoked(token, jti) {
  if (token && (revokedTokensMemory.has(token) || localStore.isTokenRevoked(token))) {
    return true;
  }
  if (jti && (revokedTokensMemory.has(jti) || localStore.isTokenRevoked(jti))) {
    return true;
  }
  return false;
}

export function extractRequestToken(req) {
  const cookies = parseCookies(req.headers?.cookie);
  const portal = String(req.headers?.['x-portal-context'] || '').trim().toLowerCase();

  // Isolasi cookie portal Admin (/admin) dan Member (/ & /login) agar bisa dibuka bersamaan
  // tanpa saling menimpa sesi; caller tanpa header (curl/test) tetap memakai trisis_session.
  if (portal === 'admin') {
    if (cookies[ADMIN_SESSION_COOKIE_NAME]) {
      return cookies[ADMIN_SESSION_COOKIE_NAME];
    }
    return null;
  }

  if (portal === 'member') {
    if (cookies[MEMBER_SESSION_COOKIE_NAME]) {
      return cookies[MEMBER_SESSION_COOKIE_NAME];
    }
    return null;
  }

  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  if (cookies[ADMIN_SESSION_COOKIE_NAME]) {
    return cookies[ADMIN_SESSION_COOKIE_NAME];
  }
  if (cookies[MEMBER_SESSION_COOKIE_NAME]) {
    return cookies[MEMBER_SESSION_COOKIE_NAME];
  }

  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

export async function authenticateToken(req, res, next) {
  const token = extractRequestToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      code: 'TOKEN_MISSING',
      message: 'Akses ditolak: Token autentikasi tidak ditemukan.'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());

    if (isJwtTokenRevoked(token, decoded.jti)) {
      return res.status(401).json({
        success: false,
        code: 'TOKEN_REVOKED',
        message: 'Sesi Anda telah berakhir (sudah keluar/logout). Silakan login kembali.'
      });
    }

    if (isDbConnected && decoded.jti) {
      try {
        const [revRows] = await pool.query(
          'SELECT token_key FROM revoked_tokens WHERE token_key = ? LIMIT 1',
          [String(decoded.jti)]
        );
        if (revRows.length > 0) {
          revokedTokensMemory.add(String(decoded.jti));
          return res.status(401).json({
            success: false,
            code: 'TOKEN_REVOKED',
            message: 'Sesi Anda telah berakhir (sudah keluar/logout). Silakan login kembali.'
          });
        }
      } catch {
        // Lanjut bila tabel revoked_tokens belum dimigrasi
      }
    }

    // Verifikasi status aktif dan role otoritatif langsung dari database
    let dbUser = null;
    if (isDbConnected) {
      const [rows] = await pool.query(
        'SELECT id, email, role, member_id, is_active FROM users WHERE id = ? LIMIT 1',
        [decoded.id]
      );
      if (rows.length > 0) dbUser = rows[0];
    } else {
      dbUser = localStore.findUserById(decoded.id);
    }

    if (!dbUser) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'Akun pengguna tidak lagi ditemukan di database.'
      });
    }

    if (dbUser.is_active === 0 || dbUser.is_active === false) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_DISABLED',
        message: 'Akun Anda telah dinonaktifkan oleh pengelola gym.'
      });
    }

    req.token = token;
    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      memberId: dbUser.member_id,
      jti: decoded.jti
    };
    next();
  } catch {
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Sesi kedaluwarsa atau token keamanan tidak valid. Silakan login kembali.'
    });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      success: false,
      code: 'FORBIDDEN_ADMIN_ONLY',
      message: 'Akses ditolak: Diperlukan hak akses Administrator Gym.'
    });
  }
  next();
}

export const adminOnly = requireAdmin;
