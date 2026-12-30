// The session cookie is SameSite=None: these rules are what keeps another website from using it.
import type { NextFunction, Request, Response } from 'express';
import { csrfGuard } from '../../src/middlewares/csrf.middleware';
import { isTrustedOrigin } from '../../src/config/origins';

const APP = 'https://app.example.com';
const EVIL = 'https://evil.example';
const HOST = 'api.example.com';

const run = (method: string, headers: Record<string, string>, cookies: Record<string, string> = { token: 't' }) => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response;
  const next: NextFunction = jest.fn();
  csrfGuard([APP])({ method, headers: { host: HOST, ...headers }, cookies } as unknown as Request, res, next);
  return { res, next };
};

describe('isTrustedOrigin', () => {
  it.each([
    [undefined, true],
    [APP, true],
    [`https://${HOST}`, true],
    [EVIL, false],
    ['null', false],
  ])('origin %s -> %s', (origin, expected) => {
    expect(isTrustedOrigin({ origin, host: HOST }, [APP])).toBe(expected);
  });
});

describe('csrfGuard', () => {
  it('refuses a cross-site state change made with the cookie', () => {
    const { res, next } = run('POST', { origin: EVIL });
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ['a safe method', 'GET', { origin: EVIL }, { token: 't' }],
    ['the allowed frontend', 'POST', { origin: APP }, { token: 't' }],
    ['a request without a cookie', 'POST', { origin: EVIL }, {}],
    ['a Bearer client', 'DELETE', { origin: EVIL, authorization: 'Bearer x' }, { token: 't' }],
  ] as const)('lets %s through', (_name, method, headers, cookies) => {
    expect(run(method, headers, cookies).next).toHaveBeenCalled();
  });
});

describe('csrfGuard with a non-Bearer Authorization header', () => {
  it('still refuses: protect would authenticate that request with the cookie', () => {
    const { res, next } = run('POST', { origin: EVIL, authorization: 'Basic eDp5' });
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
