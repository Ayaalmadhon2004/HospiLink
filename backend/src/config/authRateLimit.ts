import type { Request } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

// Production limits are the defaults below. The real-backend E2E suite raises them through env
// because one browser session hits /api/auth/me on every page load; nothing else sets these.
export const limitFromEnv = (name: string, fallback: number): number => {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

// The SPA calls GET /api/auth/me on every page load; many staff behind one hospital NAT share an IP,
// so it must not consume the strict brute-force budget of login/register/reset/2fa.
// `path` is relative to the /api/auth mount.
export const isSessionProbe = (req: { method: string; path: string }): boolean =>
  req.method === 'GET' && req.path.replace(/\/+$/, '') === '/me';

const trimmed = (path: string): string => path.replace(/\/+$/, '').toLowerCase();
const isSignIn = (req: { method: string; path: string }): boolean =>
  req.method === 'POST' && ['/login', '/2fa/login'].includes(trimmed(req.path));
const isLogout = (req: { path: string }): boolean => trimmed(req.path) === '/logout';

const TOO_MANY = { success: false, message: 'Too many authentication attempts. Please try again later.' };

// Sign-in: only FAILED attempts count, so a whole shift signing in behind one hospital address is not locked out.
// Guessing one account stays tight (10), guessing many accounts from one address is capped too (50).
const failedSignIns = (max: number, keyGenerator?: (req: Request) => string) =>
  rateLimit({
    skip: (req) => !isSignIn(req) || (keyGenerator !== undefined && typeof req.body?.email !== 'string'),
    skipSuccessfulRequests: true,
    windowMs: 15 * 60 * 1000,
    max: limitFromEnv('AUTH_RATE_LIMIT_MAX', max),
    keyGenerator,
    message: TOO_MANY,
    standardHeaders: true,
    legacyHeaders: false,
  });

const accountKey = (req: Request): string => {
  const email: unknown = req.body?.email;
  const account = typeof email === 'string' ? email.trim().toLowerCase() : '';
  // An IPv6 client owns a whole block: count the block, not the single address (every other limiter does by default).
  return `${ipKeyGenerator(req.ip ?? '')}|${account}`;
};

export const createSignInLimiters = () => [
  // 2FA codes have their own per-account lock, and the request carries no email.
  failedSignIns(10, accountKey),
  failedSignIns(50),
];

// The other auth endpoints (signup, password reset, verification, 2FA setup): every request counts.
// Logout is never refused here; the general API limiter still applies to it.
export const createAuthLimiter = () =>
  rateLimit({
    skip: (req) => isSessionProbe(req) || isSignIn(req) || isLogout(req),
    windowMs: 15 * 60 * 1000,
    max: limitFromEnv('AUTH_RATE_LIMIT_MAX', 20), // 20 requests per 15 min per IP
    message: TOO_MANY,
    standardHeaders: true,
    legacyHeaders: false,
  });

// GET /api/auth/me has its own, more generous per-IP limit (never unlimited).
export const createMeLimiter = () =>
  rateLimit({
    skip: (req) => !isSessionProbe(req),
    windowMs: 60 * 1000,
    max: limitFromEnv('ME_RATE_LIMIT_MAX', 120), // 120 requests per minute per IP
    message: { success: false, message: 'Too many requests. Please slow down.' },
    standardHeaders: true,
    legacyHeaders: false,
  });
