import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Middleware to validate request body against a Zod schema
 */
export function validateBody(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.body);

      if (!result.success) {
        const errors = result.error.errors.map(e => ({
          field: e.path.join('.') || 'body',
          message: e.message,
        }));

        return res.status(400).json({
          error: 'Validation failed',
          details: errors,
        });
      }

      // Replace req.body with validated data
      req.body = result.data;
      next();
    } catch (error) {
      res.status(400).json({ error: 'Request validation failed' });
    }
  };
}

/**
 * Middleware to validate query params against a Zod schema
 */
export function validateQuery(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.query);

      if (!result.success) {
        const errors = result.error.errors.map(e => ({
          param: e.path.join('.') || 'query',
          message: e.message,
        }));

        return res.status(400).json({
          error: 'Query validation failed',
          details: errors,
        });
      }

      // Attach validated query to request
      req.query = result.data as any;
      next();
    } catch (error) {
      res.status(400).json({ error: 'Query validation failed' });
    }
  };
}

/**
 * Middleware to catch and format errors
 */
export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error('[ERROR]', {
    path: req.path,
    method: req.method,
    error: err.message,
    stack: err.stack,
  });

  // Zod validation error
  if (err instanceof z.ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors,
    });
  }

  // Known error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation failed',
      message: err.message,
    });
  }

  // Rate limit error
  if (err.status === 429 || err.message?.includes('rate limit')) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      retryAfter: err.retryAfter || 3600,
    });
  }

  // CORS error
  if (err.message?.includes('CORS')) {
    return res.status(403).json({
      error: 'CORS policy violation',
    });
  }

  // Database error
  if (err.code === 'PGRST116' || err.message?.includes('constraint')) {
    return res.status(409).json({
      error: 'Resource conflict',
      message: 'A resource with this value already exists',
    });
  }

  // Auth error
  if (err.message?.includes('auth') || err.message?.includes('unauthorized')) {
    return res.status(401).json({
      error: 'Authentication failed',
    });
  }

  // Generic error
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
}
