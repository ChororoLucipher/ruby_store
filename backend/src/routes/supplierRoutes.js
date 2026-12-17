import { Router } from 'express';
import * as inventoryController from '../controllers/inventoryController.js';
import requireAuth from '../middleware/requireAuth.js';

const router = Router();

router.get('/', requireAuth, inventoryController.listSuppliers);

export default router;
