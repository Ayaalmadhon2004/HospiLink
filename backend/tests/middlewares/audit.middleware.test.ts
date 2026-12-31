import { prismaMock } from '../mocks/prisma';
import { mockRequest, mockResponse as baseResponse, mockNext } from '../mocks/http';
import { EventEmitter } from 'events';
import { logActivity } from '../../src/middlewares/audit.middleware';

// The row is written when the response closes.
const mockResponse = (status = 200, finished = true) => {
  const emitter = new EventEmitter();
  const res = Object.assign(baseResponse(), { statusCode: status, writableFinished: finished });
  return Object.assign(res, {
    once: (event: string, cb: () => void) => emitter.once(event, cb),
    close: () => emitter.emit('close'),
  });
};
const run = async (action: string, req: Parameters<ReturnType<typeof logActivity>>[0], res = mockResponse(), next = mockNext()) => {
  logActivity(action)(req, res, next);
  res.close();
  await new Promise(setImmediate);
};

describe('audit.middleware - logActivity', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('يسجل نشاط بالـ audit log لما يكون في مستخدم مصادق عليه', async () => {
    const req = mockRequest({
      user: { id: 'user-1', email: 'a@a.com', role: 'DOCTOR' },
      params: { id: 'patient-123' },
      originalUrl: '/api/patients/patient-123',
    } as any);
    const res = mockResponse();
    const next = mockNext();

    prismaMock.auditLog.create.mockResolvedValue({} as any);

    await run('UPDATE_PATIENT', req, res, next);

    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'UPDATE_PATIENT',
        userId: 'user-1',
        entityId: 'patient-123',
      }),
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('ياخد entityId من الرابط: الـ body ما بقدر يزوّر السجل', async () => {
    const req = mockRequest({
      user: { id: 'user-1', email: 'a@a.com', role: 'DOCTOR' },
      body: { patientId: 'patient-from-body' },
      params: { id: 'patient-from-params' },
      originalUrl: '/api/patients',
    } as any);
    const res = mockResponse();
    const next = mockNext();

    prismaMock.auditLog.create.mockResolvedValue({} as any);

    await run('CREATE_PATIENT', req, res, next);

    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ entityId: 'patient-from-params' }),
    });
  });

  it('بدون id في الرابط يستخدم body.patientId', async () => {
    prismaMock.auditLog.create.mockResolvedValue({} as any);
    const req = mockRequest({
      user: { id: 'user-1', email: 'a@a.com', role: 'NURSE' },
      body: { patientId: 'patient-from-body' },
      originalUrl: '/api/vitals',
    } as any);

    await run('RECORD_VITALS', req);

    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ entityId: 'patient-from-body' }) });
  });

  it('ما بيسجل شي وبينده next لو ما في مستخدم بالطلب', async () => {
    const req = mockRequest({ user: undefined });
    const res = mockResponse();
    const next = mockNext();

    await run('SOME_ACTION', req, res, next);

    expect(prismaMock.auditLog.create).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('ما بيوقف الطلب حتى لو فشل تسجيل الـ audit log', async () => {
    const req = mockRequest({
      user: { id: 'user-1', email: 'a@a.com', role: 'DOCTOR' },
      params: {},
      originalUrl: '/api/patients',
    } as any);
    const res = mockResponse();
    const next = mockNext();

    prismaMock.auditLog.create.mockRejectedValue(new Error('DB is down'));

    await run('ACTION', req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});

describe('audit.middleware - outcome', () => {
  it.each([
    ['a success', 201, true, 'CREATE_WARD'],
    ['a refusal', 409, true, 'CREATE_WARD_FAILED'],
    ['a dropped connection', 200, false, 'CREATE_WARD_UNCONFIRMED'],
  ])('records %s as such', async (_name, status, finished, action) => {
    prismaMock.auditLog.create.mockResolvedValue({} as never);
    await run('CREATE_WARD', mockRequest({ originalUrl: '/api/wards' }), mockResponse(status, finished));
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action }) });
  });
});

describe('audit.middleware - client gone before the middleware ran', () => {
  it('still records the action', async () => {
    prismaMock.auditLog.create.mockResolvedValue({} as never);
    const res = Object.assign(mockResponse(200, false), { closed: true });
    logActivity('CREATE_WARD')(mockRequest({ originalUrl: '/api/wards' }), res, mockNext());
    await new Promise(setImmediate);
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ action: 'CREATE_WARD_UNCONFIRMED' }) });
  });
});

describe('audit.middleware - logActivity on read requests', () => {
  it('يسجل VIEW_PATIENT حتى لو req.body undefined (طلب GET)', async () => {
    const req = mockRequest({
      user: { id: 'user-1', email: 'a@a.com', role: 'NURSE' },
      params: { id: 'patient-9' },
      originalUrl: '/api/patients/patient-9',
    } as any);
    (req as any).body = undefined;

    prismaMock.auditLog.create.mockResolvedValue({} as any);
    const next = mockNext();

    await run('VIEW_PATIENT', req, mockResponse(), next);

    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'VIEW_PATIENT', entityId: 'patient-9' }),
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('stores the actor\'s hospital so the trail can be scoped per tenant', async () => {
    const req = mockRequest({ originalUrl: '/api/wards' } as any);
    prismaMock.auditLog.create.mockResolvedValue({} as any);
    await run('CREATE_WARD', req);
    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ hospitalId: 'hosp-1' }) });
  });
});
