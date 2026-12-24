import { Router } from 'express';
import { getRecommendations, getModelMetrics, getPythonMlHealth } from '../controllers/recommendationController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { recommendationRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', authenticateToken, recommendationRateLimiter, getRecommendations);
router.post('/generate', authenticateToken, recommendationRateLimiter, getRecommendations);
router.get('/metrics', getModelMetrics);
router.get('/ml-health', getPythonMlHealth);

export default router;
