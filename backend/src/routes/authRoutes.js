import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/authController.js';
import { loginLimiter, passwordResetLimiter } from '../middleware/rateLimits.js';
import requireAuth from '../middleware/requireAuth.js';
import validate from '../middleware/validate.js';

const email = z
  .string({ error: 'Enter your email address' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address' }));

const loginSchema = z.object({
  email,
  password: z.string({ error: 'Enter your password' }).min(1, { error: 'Enter your password' }),
  remember: z.boolean().default(false),
});

const forgotPasswordSchema = z.object({ email });

const resetPasswordSchema = z.object({
  accessToken: z.string().min(1, { error: 'The reset link is missing its token' }),
  password: z
    .string()
    .min(8, { error: 'Use at least 8 characters' })
    .max(72, { error: 'Use at most 72 characters' }),
});

const router = Router();

router.post('/login', loginLimiter, validate({ body: loginSchema }), authController.login);
router.get('/me', requireAuth, authController.me);
router.post('/logout', authController.logout);
router.post(
  '/forgot-password',
  passwordResetLimiter,
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword,
);
router.post(
  '/reset-password',
  passwordResetLimiter,
  validate({ body: resetPasswordSchema }),
  authController.resetPassword,
);

export default router;
