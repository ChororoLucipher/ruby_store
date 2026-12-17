import { Router } from 'express';
import * as saleController from '../controllers/saleController.js';
import requireAuth from '../middleware/requireAuth.js';

const router = Router();

router.get('/', requireAuth, saleController.listCustomers);

export default router;
