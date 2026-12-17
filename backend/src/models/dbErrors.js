import AppError from '../utils/AppError.js';

// Turns a Postgres / PostgREST error from supabase-js into an AppError with a
// message the admin can act on. Unknown errors become a generic 500.
export function mapDbError(error) {
  const text = `${error.message ?? ''} ${error.details ?? ''}`;

  switch (error.code) {
    case '23505':
      if (text.includes('products_active_name_key')) {
        return new AppError('A product with this name already exists.', 409, 'DUPLICATE_PRODUCT');
      }
      if (text.includes('product_variants_name_key')) {
        return new AppError('Each size needs a different name.', 400, 'DUPLICATE_VARIANT');
      }
      if (text.includes('suppliers_name_key')) {
        return new AppError('A supplier with this name already exists.', 409, 'DUPLICATE_SUPPLIER');
      }
      if (text.includes('customers_name_key')) {
        return new AppError('A customer with this name already exists.', 409, 'DUPLICATE_CUSTOMER');
      }
      return new AppError('That value is already in use.', 409, 'DUPLICATE');
    case '23503':
      return new AppError(
        "You can't remove a size that already has stock history. Keep it, or archive the product instead.",
        409,
        'VARIANT_HAS_HISTORY',
      );
    case '23514':
      return new AppError('Some values are out of the allowed range.', 400, 'VALUE_OUT_OF_RANGE');
    case '22023':
      return new AppError(error.message, 400, 'INVALID_REQUEST');
    case 'P0002':
      return new AppError(error.message, 404, 'NOT_FOUND');
    case 'P0003':
      return new AppError(error.message, 409, 'CONFLICT');
    case 'P0004':
      return new AppError(error.message, 409, 'INSUFFICIENT_STOCK');
    case '22P02':
      return new AppError('Some values have the wrong format.', 400, 'INVALID_FORMAT');
    default:
      if (!error.code) {
        return new AppError(
          "Can't reach the database right now. Try again.",
          503,
          'DB_UNAVAILABLE',
        );
      }
      console.error('Unexpected database error', error.code, error.message);
      return new AppError('Something went wrong with the database. Try again.', 500, 'DB_ERROR');
  }
}
