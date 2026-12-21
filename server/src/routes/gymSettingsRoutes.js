import { Router } from 'express';
import { getGymSettings, updateGymSettings } from '../controllers/gymSettingsController.js';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware.js';
import { adminRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

// Public / Member can read gym settings (status, occupancy, hours, announcement)
router.get('/', getGymSettings);

// Only admin can update settings (JWT + adminOnly + rate limiter)
router.put('/', authenticateToken, requireAdmin, adminRateLimiter, updateGymSettings);

export default router;
