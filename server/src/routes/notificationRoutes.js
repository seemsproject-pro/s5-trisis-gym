import { Router } from 'express';
import {
  broadcastPromo,
  getMyPreferences,
  getPromoAudience,
  registerDevice,
  unregisterDevice,
  updateMyPreferences
} from '../controllers/notificationController.js';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware.js';
import { adminRateLimiter, notificationRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/device', authenticateToken, notificationRateLimiter, registerDevice);
router.post('/device/remove', authenticateToken, notificationRateLimiter, unregisterDevice);
router.get('/preferences', authenticateToken, getMyPreferences);
router.put('/preferences', authenticateToken, notificationRateLimiter, updateMyPreferences);

router.get('/promo/audience', authenticateToken, requireAdmin, adminRateLimiter, getPromoAudience);
router.post('/promo', authenticateToken, requireAdmin, adminRateLimiter, broadcastPromo);

export default router;
