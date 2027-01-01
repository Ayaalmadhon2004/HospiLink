import { prismaMock } from '../mocks/prisma';
import { mockRequest, mockResponse as baseResponse, mockNext } from '../mocks/http';
import { EventEmitter } from 'events';
import { logRead, READ_WINDOW_MS } from '../../src/middlewares/readAudit.middleware';

const read = async (query: Record<string, string>, { status = 200, patientId }: { status?: number; patientId?: string } = {}) => {
  const emitter = new EventEmitter();
  const res = Object.assign(baseResponse(), {
    statusCode: status,
    writableFinished: true,
    once: (event: string, cb: () => void) => emitter.once(event, cb),
  });
  if (patientId) res.locals.auditEntityId = patientId;
  const next = mockNext();
  logRead('VIEW_VITALS')(mockRequest({ query, originalUrl: '/api/vitals' }), res, next);
  emitter.emit('close');
  await new Promise(setImmediate);
  expect(next).toHaveBeenCalled();
};

const rows = (): Array<{ action: string; entityId: string }> =>
  prismaMock.auditLog.create.mock.calls.map((call: unknown[]) => (call[0] as { data: { action: string; entityId: string } }).data);

describe('logRead', () => {
  afterEach(() => jest.restoreAllMocks());

  it('records a patient read once, however often the screen refetches, and again after the window', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await read({ patientId: 'p1' });
    await read({ patientId: 'p1' });
    await read({ patientId: 'p2' });
    expect(rows().map((r) => r.entityId)).toEqual(['p1', 'p2']);
    expect(rows()[0]).toMatchObject({ action: 'VIEW_VITALS', userId: 'user-1', hospitalId: 'hosp-1' });

    now.mockReturnValue(1_000_000 + READ_WINDOW_MS);
    await read({ patientId: 'p1' });
    expect(rows()).toHaveLength(3);
  });

  it('a refused read is its own row and does not hide a later successful one', async () => {
    await read({ patientId: 'p3' }, { status: 404 });
    await read({ patientId: 'p3' });
    expect(rows().map((r) => r.action)).toEqual(['VIEW_VITALS_FAILED', 'VIEW_VITALS']);
  });

  it('names the patient a single record belongs to', async () => {
    await read({}, { patientId: 'p4' });
    expect(rows()[0].entityId).toBe('p4');
  });

  it('tries again when the row could not be stored', async () => {
    prismaMock.auditLog.create.mockRejectedValueOnce(new Error('db down'));
    await read({ patientId: 'p5' });
    await read({ patientId: 'p5' });
    expect(rows()).toHaveLength(2);
  });
});
