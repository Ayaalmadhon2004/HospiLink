// backend/tests/mocks/http.ts
//
// هيلبرز لبناء req/res وهميين (fake) بدل ما نشغل سيرفر Express حقيقي.
// هيك التيست بيصير أسرع وبيركز بس على منطق الـ controller.

import { Request, Response } from 'express';

export const TEST_HOSPITAL_ID = 'hosp-1';

export function mockRequest(overrides: Partial<Request> = {}): Request {
  return {
    body: {},
    params: {},
    query: {},
    headers: {},
    cookies: {},
    // Authenticated by default; hospitalId is the tenant every controller scopes by.
    user: { id: 'user-1', email: 'user@test.com', role: 'ADMIN', hospitalId: TEST_HOSPITAL_ID },
    ...overrides,
  } as unknown as Request;
}

export function mockResponse(): Response {
  const res: Partial<Response> = { locals: {} };
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.cookie = jest.fn().mockReturnValue(res);
  res.clearCookie = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  return res as Response;
}

export const mockNext = () => jest.fn();
