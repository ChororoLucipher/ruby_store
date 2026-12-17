import { rateLimit } from 'express-rate-limit';
import AppError from '../utils/AppError.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

function limiter(limit) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new AppError('Too many attempts. Wait a few minutes and try again.', 429, 'RATE_LIMITED'),
      ),
  });
}

export const loginLimiter = limiter(10);
export const passwordResetLimiter = limiter(5);
