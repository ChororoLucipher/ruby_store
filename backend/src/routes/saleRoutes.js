import { Router } from 'express';
import * as saleController from '../controllers/saleController.js';
import requireAuth from '../middleware/requireAuth.js';
import validate from '../middleware/validate.js';
import { createSaleSchema, listSalesQuery, saleIdParams, voidSaleSchema } from './saleSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listSalesQuery }), saleController.list);
router.post('/', validate({ body: createSaleSchema }), saleController.create);
router.post(
  '/:id/void',
  validate({ params: saleIdParams, body: voidSaleSchema }),
  saleController.voidSale,
);

export default router;
