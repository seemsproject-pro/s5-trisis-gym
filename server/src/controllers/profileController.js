import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { pool, isDbConnected, withTransaction } from '../config/db.js';
import { localStore } from '../config/localStore.js';
import { getJwtSecret, setSessionCookie } from '../config/security.js';

const RESERVED_ADMIN_EMAILS = new Set(['admin@trisisgym.com', 'admin@trisisgym.id']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_AVATAR_DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const SAFE_HTTPS_URL_REGEX = /^https:\/\/[^\s"'<>]+$/i;
const MAX_AVATAR_LENGTH = 260000;

function validateAvatarUrl(raw) {
  if (raw === undefined) return { provided: false, value: undefined };
  if (raw === null || raw === '') return { provided: true, value: null };
  const str = String(raw).trim();
  if (!str) return { provided: true, value: null };
  if (str.length > MAX_AVATAR_LENGTH) {
    return { error: 'Ukuran foto profil terlalu besar (maksimal ~180 KB setelah kompresi).' };
  }
  if (!SAFE_AVATAR_DATA_URL_REGEX.test(str) && !SAFE_HTTPS_URL_REGEX.test(str)) {
    return { error: 'Format foto profil harus berupa gambar JPG, PNG, WebP, atau URL HTTPS yang valid.' };
  }
  return { provided: true, value: str };
}

function buildProfileResponse(u, p) {
  const explicitIncomplete = p && (p.profile_completed === 0 || p.profile_completed === false);
  return {
    // Kategori 1: Profil Umum
    name: u?.full_name || '',
    email: u?.email || '',
    phone: u?.phone || '',
    avatarUrl: u?.avatar_url || null,
    emergencyContact: u?.emergency_contact || '',
    address: u?.address || '',
    // Kategori 2: Profil Kebugaran
    age: p ? Number(p.age) : 23,
    gender: p?.gender || 'male',
    height: p ? Number(p.height_cm) : 172,
    weight: p ? Number(p.weight_kg) : 68,
    targetWeight: p?.target_weight_kg != null ? Number(p.target_weight_kg) : 64.8,
    fitnessGoal: p?.fitness_goal || 'muscle_building',
    experienceLevel: p?.experience_level || 'intermediate',
    daysPerWeek: p ? Number(p.days_per_week) : 4,
    fatPercentage: p?.fat_percentage != null ? Number(p.fat_percentage) : null,
    waterIntake: p?.water_intake != null ? Number(p.water_intake) : null,
    restingBpm: p?.resting_bpm != null ? Number(p.resting_bpm) : 64,
    workoutType: p?.workout_type || 'strength',
    medicalNotes: p?.medical_notes || '',
    profileCompleted: Boolean(u?.phone) && !explicitIncomplete,
    fitnessFilled: Boolean(p) && !explicitIncomplete,
    lastUpdated: p?.updated_at
      ? new Date(p.updated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'Hari ini'
  };
}

export async function getProfile(req, res) {
  try {
    const userId = req.user.id;
    let p = null;
    let u = null;

    if (isDbConnected) {
      const [uRows] = await pool.query(
        'SELECT id, full_name, email, phone, avatar_url, emergency_contact, address, role, member_id FROM users WHERE id = ? LIMIT 1',
        [userId]
      );
      if (uRows.length > 0) u = uRows[0];

      const [rows] = await pool.query(
        `SELECT age, gender, height_cm, weight_kg, target_weight_kg, fitness_goal, experience_level,
                days_per_week, fat_percentage, water_intake, resting_bpm, workout_type, profile_completed, medical_notes, updated_at
         FROM profiles WHERE user_id = ? LIMIT 1`,
        [userId]
      );
      if (rows.length > 0) p = rows[0];
    } else {
      u = localStore.findUserById(userId);
      p = localStore.getProfileByUserId(userId);
    }

    return res.json({
      success: true,
      data: buildProfileResponse(u, p)
    });
  } catch (error) {
    console.error('getProfile error:', error.message);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data profil.' });
  }
}

export async function updateProfile(req, res) {
  try {
    const userId = req.user.id;
    const body = req.body || {};
    const section = ['general', 'fitness', 'all'].includes(body.section) ? body.section : 'all';
    const updateGeneral = section === 'general' || section === 'all';
    const updateFitness = section === 'fitness' || section === 'all';

    // 1. Validasi Profil Umum (Nama, Email, WhatsApp, Foto, Kontak Darurat, Alamat)
    let cleanName = undefined;
    let cleanEmail = undefined;
    let cleanPhone = undefined;
    let cleanAvatar = { provided: false, value: undefined };
    let cleanEmergency = undefined;
    let cleanAddress = undefined;

    if (updateGeneral) {
      const rawName = body.name !== undefined ? body.name : body.fullName;
      if (rawName !== undefined) {
        cleanName = String(rawName).trim();
        if (cleanName.length < 2) {
          return res.status(400).json({ success: false, message: 'Nama lengkap minimal 2 karakter.' });
        }
      }

      if (body.email !== undefined) {
        cleanEmail = String(body.email).trim().toLowerCase();
        if (!EMAIL_REGEX.test(cleanEmail)) {
          return res.status(400).json({ success: false, message: 'Format alamat email tidak valid.' });
        }
        if (RESERVED_ADMIN_EMAILS.has(cleanEmail) && req.user.role !== 'admin') {
          return res.status(403).json({ success: false, message: 'Alamat email ini tidak tersedia untuk akun member.' });
        }
      }

      if (body.phone !== undefined) {
        cleanPhone = String(body.phone).trim();
        if (cleanPhone.length > 0 && cleanPhone.length < 8) {
          return res.status(400).json({ success: false, message: 'Nomor WhatsApp minimal 8 digit.' });
        }
      }

      cleanAvatar = validateAvatarUrl(body.avatarUrl);
      if (cleanAvatar.error) {
        return res.status(400).json({ success: false, message: cleanAvatar.error });
      }

      if (body.emergencyContact !== undefined) {
        cleanEmergency = String(body.emergencyContact).trim().slice(0, 150) || null;
      }

      if (body.address !== undefined) {
        cleanAddress = String(body.address).trim().slice(0, 255) || null;
      }
    }

    // 2. Validasi Profil Kebugaran (Biometrik & Preferensi Latihan)
    let fitnessPayload = null;
    if (updateFitness) {
      const numAge = Number(body.age);
      const numHeight = Number(body.height);
      const numWeight = Number(body.weight);
      const numDays = Number(body.daysPerWeek);

      if (!Number.isFinite(numAge) || numAge < 14 || numAge > 90) {
        return res.status(400).json({ success: false, message: 'Usia harus berada di antara 14 hingga 90 tahun.' });
      }
      if (!Number.isFinite(numHeight) || numHeight < 120 || numHeight > 230) {
        return res.status(400).json({ success: false, message: 'Tinggi badan harus berada di antara 120 hingga 230 cm.' });
      }
      if (!Number.isFinite(numWeight) || numWeight < 35 || numWeight > 250) {
        return res.status(400).json({ success: false, message: 'Berat badan harus berada di antara 35 hingga 250 kg.' });
      }
      if (!Number.isFinite(numDays) || numDays < 1 || numDays > 7) {
        return res.status(400).json({ success: false, message: 'Frekuensi latihan harus antara 1 hingga 7 hari per minggu.' });
      }

      const cleanGender = body.gender === 'female' ? 'female' : 'male';
      const allowedGoals = new Set(['fat_loss', 'muscle_building', 'general_fitness']);
      const cleanGoal = allowedGoals.has(body.fitnessGoal) ? body.fitnessGoal : 'muscle_building';
      const allowedExp = new Set(['beginner', 'intermediate', 'advanced']);
      const cleanExp = allowedExp.has(body.experienceLevel) ? body.experienceLevel : 'intermediate';
      const allowedTypes = new Set(['strength', 'hiit', 'cardio', 'yoga']);
      const cleanWorkoutType = allowedTypes.has(String(body.workoutType || '').toLowerCase())
        ? String(body.workoutType).toLowerCase()
        : 'strength';

      const cleanTargetWeight = Number.isFinite(Number(body.targetWeight)) ? Number(body.targetWeight) : null;
      const cleanFat = body.fatPercentage !== '' && body.fatPercentage != null && Number.isFinite(Number(body.fatPercentage))
        ? Math.max(5, Math.min(55, Number(body.fatPercentage)))
        : null;
      const cleanWater = body.waterIntake !== '' && body.waterIntake != null && Number.isFinite(Number(body.waterIntake))
        ? Math.max(1.0, Math.min(6.0, Number(body.waterIntake)))
        : null;
      const cleanBpm = body.restingBpm !== '' && body.restingBpm != null && Number.isFinite(Number(body.restingBpm))
        ? Math.max(40, Math.min(120, Math.round(Number(body.restingBpm))))
        : 64;
      const cleanNotes = body.medicalNotes ? String(body.medicalNotes).slice(0, 500) : null;

      fitnessPayload = {
        age: numAge,
        gender: cleanGender,
        height_cm: numHeight,
        weight_kg: numWeight,
        target_weight_kg: cleanTargetWeight,
        fitness_goal: cleanGoal,
        experience_level: cleanExp,
        days_per_week: numDays,
        fat_percentage: cleanFat,
        water_intake: cleanWater,
        resting_bpm: cleanBpm,
        workout_type: cleanWorkoutType,
        medical_notes: cleanNotes
      };
    }

    let updatedUser = null;
    let updatedProfile = null;
    let emailChanged = false;

    if (isDbConnected) {
      // Cek duplikasi email sebelum transaksi bila email diubah
      if (cleanEmail !== undefined) {
        const [dupRows] = await pool.query(
          'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
          [cleanEmail, userId]
        );
        if (dupRows.length > 0) {
          return res.status(409).json({
            success: false,
            message: 'Alamat email tersebut sudah digunakan oleh akun lain.'
          });
        }
      }

      await withTransaction(async (conn) => {
        const [beforeRows] = await conn.query(
          'SELECT email, phone FROM users WHERE id = ? LIMIT 1',
          [userId]
        );
        const prevEmail = beforeRows[0]?.email;

        if (updateGeneral) {
          const setClauses = [];
          const params = [];
          if (cleanName !== undefined) {
            setClauses.push('full_name = ?');
            params.push(cleanName);
          }
          if (cleanEmail !== undefined) {
            setClauses.push('email = ?');
            params.push(cleanEmail);
            if (prevEmail && cleanEmail !== String(prevEmail).toLowerCase()) {
              emailChanged = true;
            }
          }
          if (cleanPhone !== undefined) {
            setClauses.push('phone = ?');
            params.push(cleanPhone || null);
          }
          if (cleanAvatar.provided) {
            setClauses.push('avatar_url = ?');
            params.push(cleanAvatar.value);
          }
          if (cleanEmergency !== undefined) {
            setClauses.push('emergency_contact = ?');
            params.push(cleanEmergency);
          }
          if (cleanAddress !== undefined) {
            setClauses.push('address = ?');
            params.push(cleanAddress);
          }

          if (setClauses.length > 0) {
            setClauses.push('updated_at = CURRENT_TIMESTAMP');
            params.push(userId);
            await conn.query(`UPDATE users SET ${setClauses.join(', ')} WHERE id = ?`, params);
          }

          // Jika hanya memperbarui Profil Umum dan nomor WA sudah diisi, tandai profil lengkap bila record profiles sudah ada
          if (!updateFitness && cleanPhone && cleanPhone.length >= 8) {
            await conn.query(
              'UPDATE profiles SET profile_completed = 1, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
              [userId]
            );
          }
        }

        if (updateFitness && fitnessPayload) {
          const profileId = `prof_${userId}`;
          await conn.query(
            `INSERT INTO profiles (
               id, user_id, age, gender, height_cm, weight_kg, target_weight_kg,
               fitness_goal, experience_level, days_per_week,
               fat_percentage, water_intake, resting_bpm, workout_type, profile_completed, medical_notes
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
             ON DUPLICATE KEY UPDATE
               age = VALUES(age),
               gender = VALUES(gender),
               height_cm = VALUES(height_cm),
               weight_kg = VALUES(weight_kg),
               target_weight_kg = VALUES(target_weight_kg),
               fitness_goal = VALUES(fitness_goal),
               experience_level = VALUES(experience_level),
               days_per_week = VALUES(days_per_week),
               fat_percentage = VALUES(fat_percentage),
               water_intake = VALUES(water_intake),
               resting_bpm = VALUES(resting_bpm),
               workout_type = VALUES(workout_type),
               profile_completed = 1,
               medical_notes = VALUES(medical_notes),
               updated_at = CURRENT_TIMESTAMP`,
            [
              profileId,
              userId,
              fitnessPayload.age,
              fitnessPayload.gender,
              fitnessPayload.height_cm,
              fitnessPayload.weight_kg,
              fitnessPayload.target_weight_kg,
              fitnessPayload.fitness_goal,
              fitnessPayload.experience_level,
              fitnessPayload.days_per_week,
              fitnessPayload.fat_percentage,
              fitnessPayload.water_intake,
              fitnessPayload.resting_bpm,
              fitnessPayload.workout_type,
              fitnessPayload.medical_notes
            ]
          );
        }

        const [uRows] = await conn.query(
          'SELECT id, full_name, email, phone, avatar_url, emergency_contact, address, role, member_id FROM users WHERE id = ? LIMIT 1',
          [userId]
        );
        updatedUser = uRows[0] || null;

        const [pRows] = await conn.query(
          `SELECT age, gender, height_cm, weight_kg, target_weight_kg, fitness_goal, experience_level,
                  days_per_week, fat_percentage, water_intake, resting_bpm, workout_type, profile_completed, medical_notes, updated_at
           FROM profiles WHERE user_id = ? LIMIT 1`,
          [userId]
        );
        updatedProfile = pRows[0] || null;
      });
    } else {
      const storeData = localStore.get();
      const u = storeData.users.find((item) => item.id === userId);
      if (u && updateGeneral) {
        if (cleanEmail !== undefined) {
          const dup = storeData.users.find(
            (item) => item.id !== userId && item.email.toLowerCase() === cleanEmail
          );
          if (dup) {
            return res.status(409).json({
              success: false,
              message: 'Alamat email tersebut sudah digunakan oleh akun lain.'
            });
          }
          if (cleanEmail !== u.email.toLowerCase()) {
            emailChanged = true;
          }
          u.email = cleanEmail;
        }
        if (cleanName !== undefined) u.full_name = cleanName;
        if (cleanPhone !== undefined) u.phone = cleanPhone || null;
        if (cleanAvatar.provided) u.avatar_url = cleanAvatar.value;
        if (cleanEmergency !== undefined) u.emergency_contact = cleanEmergency;
        if (cleanAddress !== undefined) u.address = cleanAddress;
        localStore.save(storeData);

        if (!updateFitness && cleanPhone && cleanPhone.length >= 8) {
          const existingP = localStore.getProfileByUserId(userId);
          if (existingP) {
            localStore.setProfile(userId, { profile_completed: 1 });
          }
        }
      }

      if (updateFitness && fitnessPayload) {
        localStore.setProfile(userId, {
          ...fitnessPayload,
          profile_completed: 1
        });
      }

      updatedUser = localStore.findUserById(userId);
      updatedProfile = localStore.getProfileByUserId(userId);
    }

    // Jika email berubah, terbitkan cookie sesi baru agar klaim JWT email tetap sinkron
    if (emailChanged && updatedUser) {
      const refreshedToken = jwt.sign(
        {
          id: updatedUser.id,
          email: updatedUser.email,
          role: updatedUser.role,
          memberId: updatedUser.member_id,
          jti: crypto.randomUUID()
        },
        getJwtSecret(),
        { expiresIn: '24h' }
      );
      setSessionCookie(res, refreshedToken);
    }

    const msg =
      section === 'general'
        ? 'Profil umum akun berhasil diperbarui.'
        : section === 'fitness'
        ? 'Profil kebugaran berhasil diperbarui.'
        : 'Profil umum & kebugaran berhasil diperbarui.';

    return res.json({
      success: true,
      message: msg,
      data: buildProfileResponse(updatedUser, updatedProfile)
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Alamat email tersebut sudah digunakan oleh akun lain.'
      });
    }
    console.error('updateProfile error:', error.message);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui profil.' });
  }
}
