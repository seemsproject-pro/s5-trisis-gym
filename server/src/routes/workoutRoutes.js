import { Router } from 'express';
import { deleteMyWorkout, getMyWorkouts, saveMyWorkout } from '../controllers/workoutController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { workoutRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', authenticateToken, getMyWorkouts);
router.put('/', authenticateToken, workoutRateLimiter, saveMyWorkout);
router.delete('/:id', authenticateToken, workoutRateLimiter, deleteMyWorkout);

export default router;
