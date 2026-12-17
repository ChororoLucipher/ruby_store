import { Router } from 'express';
import * as saleController from '../controllers/saleController.js';
import requireAuth from '../middleware/requireAuth.js';
import validate from '../middleware/validate.js';
import {
  createSaleSchema,
  listSalesQuery,
  saleIdParams,
  salesHistoryQuery,
  salesReportQuery,
  voidSaleSchema,
} from './saleSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listSalesQuery }), saleController.list);
router.get('/history', validate({ query: salesHistoryQuery }), saleController.history);
router.get('/report', validate({ query: salesReportQuery }), saleController.report);
router.post('/', validate({ body: createSaleSchema }), saleController.create);
router.post(
  '/:id/void',
  validate({ params: saleIdParams, body: voidSaleSchema }),
  saleController.voidSale,
);

export default router;
