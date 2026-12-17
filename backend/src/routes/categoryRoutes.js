import { Router } from 'express';
import * as productController from '../controllers/productController.js';
import requireAuth from '../middleware/requireAuth.js';

const router = Router();

router.get('/', requireAuth, productController.listCategories);

export default router;
