import type { NextFunction, Request, Response } from 'express';

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  keyGenerator?: (req: Request) => string;
}) {
  const buckets = new Map<string, RateBucket>();
  const { windowMs, maxRequests, keyPrefix, keyGenerator } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    // Periodically prune expired buckets to keep memory bounded
    if (buckets.size > 2000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }

    const clientIp =
      (typeof req.ip === 'string' && req.ip) ||
      (typeof req.socket?.remoteAddress === 'string' && req.socket.remoteAddress) ||
      'unknown';
    const key = keyGenerator ? keyGenerator(req) : `${keyPrefix}:${clientIp}`;

    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (current.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many authentication or setup attempts. Please wait a moment and try again.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    current.count += 1;
    next();
  };
}
