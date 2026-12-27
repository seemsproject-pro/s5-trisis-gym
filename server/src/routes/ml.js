import { Router } from 'express';
import { getMlHealth, getMlMetrics, postMlPredict } from '../controllers/mlController.js';
import { recommendationRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

router.get('/', getMlHealth);
router.get('/health', getMlHealth);
router.get('/metrics', getMlMetrics);
router.post('/predict', recommendationRateLimiter, postMlPredict);

export default router;
