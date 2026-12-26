import express from 'express';
import request from 'supertest';
import { createAuthLimiter, createMeLimiter, createSignInLimiters } from '../../src/config/authRateLimit';

// The fake login succeeds only with the password "right", like the real one.
const buildApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', createMeLimiter());
  app.use('/api/auth', createAuthLimiter());
  app.use('/api/auth', createSignInLimiters());
  app.get('/api/auth/me', (_req, res) => res.json({ ok: true }));
  app.post('/api/auth/login', (req, res) => res.status(req.body.password === 'right' ? 200 : 401).json({}));
  app.post('/api/auth/logout', (_req, res) => res.json({ ok: true }));
  app.post('/api/auth/forgot-password', (_req, res) => res.json({ ok: true }));
  return app;
};

const signIn = (app: express.Express, email: string, password: string) =>
  request(app).post('/api/auth/login').send({ email, password });
const post = (app: express.Express, path: string) => request(app).post(`/api/auth/${path}`);
const repeat = async (times: number, run: (i: number) => PromiseLike<{ status: number }>, status: number) => {
  for (let i = 0; i < times; i++) expect((await run(i)).status).toBe(status);
};

describe('auth rate limiters', () => {
  it('does not count GET /me against the strict auth limit (20 / 15 min)', async () => {
    const app = buildApp();
    for (let i = 0; i < 30; i++) {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(200);
    }
    // the strict budget is untouched, login still works
    expect((await signIn(app, 'a@x.io', 'right')).status).toBe(200);
  });

  it('never locks out a shift signing in from one address', async () => {
    const app = buildApp();
    await repeat(60, (i) => signIn(app, `u${i}@x.io`, 'right'), 200);
  });

  it('stops guessing one account after 10 failures, without locking its neighbours', async () => {
    const app = buildApp();
    await repeat(10, () => signIn(app, 'a@x.io', 'wrong'), 401);
    expect((await signIn(app, 'A@x.io ', 'right')).status).toBe(429);
    expect((await signIn(app, 'b@x.io', 'right')).status).toBe(200);
  });

  it('stops one address from guessing across many accounts after 50 failures', async () => {
    const app = buildApp();
    await repeat(50, (i) => signIn(app, `u${i}@x.io`, 'wrong'), 401);
    expect((await signIn(app, 'fresh@x.io', 'right')).status).toBe(429);
  });

  it('counts every password-reset request (20), and never refuses logout', async () => {
    const app = buildApp();
    await repeat(20, () => post(app, 'forgot-password'), 200);
    expect((await post(app, 'forgot-password')).status).toBe(429);
    expect((await post(app, 'logout')).status).toBe(200);
  });

  it('limits /me on its own (120 / min), never unlimited', async () => {
    const app = buildApp();
    for (let i = 0; i < 120; i++) {
      await request(app).get('/api/auth/me');
    }
    expect((await request(app).get('/api/auth/me')).status).toBe(429);
  });
});
