import AppError from '../utils/AppError.js';
import { config } from '../config/index.js';

// Central error handler: every error becomes { error: { message, code } }.
// eslint-disable-next-line no-unused-vars
export default function errorHandler(err, req, res, next) {
  const isKnown = err instanceof AppError;
  const status = isKnown ? err.status : (err.status ?? 500);

  if (status >= 500) console.error(err);

  const hideDetails = !isKnown && status >= 500 && config.isProduction;

  res.status(status).json({
    error: {
      message: hideDetails ? 'Internal server error' : err.message,
      code: isKnown ? err.code : status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
    },
  });
}
