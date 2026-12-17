import AppError from '../utils/AppError.js';

// Validates req.body / req.params / req.query against zod schemas.
// Usage: router.post('/', validate({ body: createProductSchema }), controller)
export default function validate(schemas) {
  return (req, res, next) => {
    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const message = result.error.issues
          .map((issue) => `${issue.path.join('.') || part}: ${issue.message}`)
          .join('; ');
        return next(new AppError(message, 400, 'VALIDATION_ERROR'));
      }
      if (part === 'body') req.body = result.data;
      else req.validated = { ...req.validated, [part]: result.data };
    }
    return next();
  };
}
