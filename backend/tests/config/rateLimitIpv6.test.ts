import express from 'express';
import request from 'supertest';
import { rateLimit } from 'express-rate-limit';
import { createSignInLimiters, createAuthLimiter } from '../../src/config/authRateLimit';

const app = (...limiters: ReturnType<typeof createSignInLimiters>) => {
  const server = express();
  server.set('trust proxy', 1);
  server.use(express.json());
  server.use(limiters);
  server.post('/login', (_req, res) => void res.status(401).end());
  server.post('/signup', (_req, res) => void res.status(201).end());
  return server;
};

// A different address of the same /64 on every request.
const rotate = (i: number) => `2001:db8:1:2::${(i + 1).toString(16)}`;

describe('rate limits and IPv6', () => {
  it('rotating addresses inside one /64 does not reset the failed sign-in count of an account', async () => {
    const server = app(...createSignInLimiters());
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      const res = await request(server).post('/login').set('X-Forwarded-For', rotate(i)).send({ email: 'a@h.com' });
      statuses.push(res.status);
    }
    expect(statuses.filter((s) => s === 429)).toHaveLength(2);
  });

  it('nor the per-address budget of the other auth endpoints', async () => {
    const server = app(createAuthLimiter() as unknown as ReturnType<typeof rateLimit>);
    let last = 0;
    for (let i = 0; i < 21; i++) last = (await request(server).post('/signup').set('X-Forwarded-For', rotate(i))).status;
    expect(last).toBe(429);
  });
});
