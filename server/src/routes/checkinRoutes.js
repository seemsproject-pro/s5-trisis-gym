import { Router } from 'express';
import {
  getMemberCheckInToken,
  getBoothCheckInToken,
  performCheckIn,
  getMyCheckIns,
  getMyCheckInToday,
  getAllCheckIns,
  adminDeleteCheckIn,
  adminPerformCheckIn,
  adminScanQrCheckIn
} from '../controllers/checkinController.js';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware.js';
import { adminRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/token', authenticateToken, getMemberCheckInToken);
router.get('/booth-token', authenticateToken, requireAdmin, adminRateLimiter, getBoothCheckInToken);
router.post('/', authenticateToken, performCheckIn);
router.get('/my', authenticateToken, getMyCheckIns);
router.get('/today', authenticateToken, getMyCheckInToday);
router.get('/all', authenticateToken, requireAdmin, adminRateLimiter, getAllCheckIns);
router.post('/admin', authenticateToken, requireAdmin, adminRateLimiter, adminPerformCheckIn);
router.post('/admin-scan', authenticateToken, requireAdmin, adminRateLimiter, adminScanQrCheckIn);
router.delete('/admin/:id', authenticateToken, requireAdmin, adminRateLimiter, adminDeleteCheckIn);

export default router;
