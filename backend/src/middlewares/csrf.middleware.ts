import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { isTrustedOrigin } from '../config/origins';
import { fail } from '../utils/apiResponse';

const SAFE_METHODS: readonly string[] = ['GET', 'HEAD', 'OPTIONS'];

/** Refuses state changes that another website triggers with the user's session cookie. Mount after cookieParser. */
export const csrfGuard =
  (allowedOrigins: readonly string[]): RequestHandler =>
  (req: Request, res: Response, next: NextFunction): void => {
    // Same test as `protect`: only a Bearer header replaces the cookie, any other scheme still authenticates with it.
    const usesCookie = Boolean(req.cookies?.token) && !req.headers.authorization?.startsWith('Bearer ');
    if (SAFE_METHODS.includes(req.method) || !usesCookie || isTrustedOrigin(req.headers, allowedOrigins)) {
      next();
      return;
    }
    fail(res, 403, 'FORBIDDEN', 'Cross-site request refused');
  };
