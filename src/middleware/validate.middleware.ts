import type { RequestHandler } from 'express';
import type { ZodError, ZodType } from 'zod';
import { BadRequestError } from '../utils/errors';

function issuesOf(error: ZodError) {
  return error.issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message }));
}

/** Validates req.body against a Zod schema and replaces it with the parsed (typed) value. */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new BadRequestError('Validation failed', issuesOf(result.error)));
      return;
    }
    req.body = result.data;
    next();
  };
}

/**
 * Validates req.query against a Zod schema. The parsed value is stashed on res.locals.query
 * rather than reassigned to req.query, since Express 5 no longer allows overwriting it.
 */
export function validateQuery<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(new BadRequestError('Validation failed', issuesOf(result.error)));
      return;
    }
    res.locals.query = result.data;
    next();
  };
}
