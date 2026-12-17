import { Router } from 'express';
import * as inventoryController from '../controllers/inventoryController.js';
import requireAuth from '../middleware/requireAuth.js';
import validate from '../middleware/validate.js';
import { inventoryQuery, movementsQuery } from './inventorySchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: inventoryQuery }), inventoryController.listInventory);
router.get('/movements', validate({ query: movementsQuery }), inventoryController.listMovements);

export default router;
