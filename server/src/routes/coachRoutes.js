import { Router } from 'express';
import { getCoachStatus, handleCoachRequest } from '../controllers/coachController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { coachRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/status', authenticateToken, getCoachStatus);
router.post('/', authenticateToken, coachRateLimiter, handleCoachRequest);

export default router;
