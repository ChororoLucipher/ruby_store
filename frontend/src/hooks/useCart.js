import { useReducer } from 'react';
import { addItem, changeQuantity, refreshLines, removeLine } from '../utils/cart.js';

function reducer(lines, action) {
  switch (action.type) {
    case 'add':
      return addItem(lines, action.item);
    case 'change':
      return changeQuantity(lines, action.variantId, action.delta);
    case 'remove':
      return removeLine(lines, action.variantId);
    case 'refresh':
      return refreshLines(lines, action.products);
    case 'clear':
      return [];
    default:
      return lines;
  }
}

export default function useCart() {
  const [lines, dispatch] = useReducer(reducer, []);
  return {
    lines,
    add: (item) => dispatch({ type: 'add', item }),
    change: (variantId, delta) => dispatch({ type: 'change', variantId, delta }),
    remove: (variantId) => dispatch({ type: 'remove', variantId }),
    refresh: (products) => dispatch({ type: 'refresh', products }),
    clear: () => dispatch({ type: 'clear' }),
  };
}
