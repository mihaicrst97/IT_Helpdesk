import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../types/errors';

export function requireInternalApiKey(req: Request, _res: Response, next: NextFunction): void {
  const providedKey = req.header('x-internal-api-key');
  if (!providedKey) {
    next(new AppError('Invalid internal API key', 401));
    return;
  }

  const providedBuf = Buffer.from(providedKey, 'utf8');
  const expectedBuf = Buffer.from(env.INTERNAL_API_KEY, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    next(new AppError('Invalid internal API key', 401));
    return;
  }

  next();
}
