import * as saleService from '../services/saleService.js';
import { storeToday } from '../utils/dates.js';
import useLoader from './useLoader.js';

const loadToday = () => saleService.listSales();

// Today's sales and their totals; reload() refetches.
export default function useSales() {
  return useLoader(loadToday, 0, `sales:${storeToday()}`);
}
