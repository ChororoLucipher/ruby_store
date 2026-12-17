import { Router } from 'express';
import * as inventoryController from '../controllers/inventoryController.js';
import requireAuth from '../middleware/requireAuth.js';
import validate from '../middleware/validate.js';
import { createDeliverySchema, deliveriesQuery } from './inventorySchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: deliveriesQuery }), inventoryController.listDeliveries);
router.post('/', validate({ body: createDeliverySchema }), inventoryController.createDelivery);

export default router;
