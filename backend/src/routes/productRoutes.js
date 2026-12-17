import { Router } from 'express';
import * as productController from '../controllers/productController.js';
import requireAuth from '../middleware/requireAuth.js';
import validate from '../middleware/validate.js';
import { listProductsQuery, productIdParams, productInputSchema } from './productSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listProductsQuery }), productController.list);
router.post('/', validate({ body: productInputSchema }), productController.create);
router.get('/:id', validate({ params: productIdParams }), productController.get);
router.put(
  '/:id',
  validate({ params: productIdParams, body: productInputSchema }),
  productController.update,
);
router.post('/:id/archive', validate({ params: productIdParams }), productController.archive);
router.post('/:id/restore', validate({ params: productIdParams }), productController.restore);

export default router;
