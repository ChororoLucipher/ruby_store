import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController.js';
import requireAuth from '../middleware/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/', dashboardController.show);

export default router;
