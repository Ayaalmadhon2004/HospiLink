import { describe, it, expect } from 'vitest';
import { returnPath } from './returnPath';

describe('returnPath', () => {
  it('returns to the page that asked for the sign-in, with its filters', () => {
    expect(returnPath({ pathname: '/patients', search: '?status=CRITICAL' })).toBe('/patients?status=CRITICAL');
    expect(returnPath(undefined)).toBe('/dashboard');
  });

  it.each(['//evil.example/login', '///evil.example/login', '/\\evil.example/login'])('never leaves this site (%s)', (pathname) => {
    const target = new URL(returnPath({ pathname, search: '' }), 'https://app.example');
    expect(target.origin).toBe('https://app.example');
  });
});
