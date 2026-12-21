import { Router } from 'express';
import { login, register, getMe, googleLogin, logout } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.post('/login', authRateLimiter, login);
router.post('/register', authRateLimiter, register);
router.post('/google', authRateLimiter, googleLogin);
router.post('/logout', logout);
router.get('/me', authenticateToken, getMe);

export default router;
