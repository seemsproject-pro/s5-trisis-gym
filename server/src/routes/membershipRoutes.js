import { Router } from 'express';
import { getMyMembership, getAllMembers, createMember, updateMember, deleteMember, activateMembership } from '../controllers/membershipController.js';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware.js';
import { adminRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

// Member gets their own membership
router.get('/my', authenticateToken, getMyMembership);
router.post('/activate', authenticateToken, activateMembership);

// Admin member management (CRUD) — dilindungi JWT + adminOnly + rate limiter
router.get('/all', authenticateToken, requireAdmin, adminRateLimiter, getAllMembers);
router.post('/', authenticateToken, requireAdmin, adminRateLimiter, createMember);
router.put('/:id', authenticateToken, requireAdmin, adminRateLimiter, updateMember);
router.delete('/:id', authenticateToken, requireAdmin, adminRateLimiter, deleteMember);

export default router;
