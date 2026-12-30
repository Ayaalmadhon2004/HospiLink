import { prismaMock } from '../mocks/prisma';
import { mockRequest, mockResponse } from '../mocks/http';
import { createLabTest, updateLabTest, listLabTests } from '../../src/controllers/labTests.controller';
import { createLabTestSchema } from '../../src/validators/clinical.validator';

const user = { id: 'u1', email: 'u@x.test', role: 'DOCTOR', hospitalId: 'h1' };

describe('lab test catalogue', () => {
  it('rejects swapped limits', () => {
    expect(createLabTestSchema.safeParse({ name: 'K', refLow: 5, refHigh: 3 }).success).toBe(false);
    expect(createLabTestSchema.safeParse({ name: 'K', refLow: '3', refHigh: '5' }).success).toBe(true);
  });

  it('lists only the caller hospital', async () => {
    prismaMock.labTest.findMany.mockResolvedValue([]);
    prismaMock.labTest.count.mockResolvedValue(0);
    const res = mockResponse();
    await listLabTests(mockRequest({ user, query: {} }), res);
    expect(prismaMock.labTest.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { hospitalId: 'h1' } }));
  });

  it('creates in the caller hospital', async () => {
    prismaMock.labTest.create.mockResolvedValue({ id: 't1' });
    const res = mockResponse();
    await createLabTest(mockRequest({ user, body: { name: 'K' } }), res);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(prismaMock.labTest.create).toHaveBeenCalledWith({ data: expect.objectContaining({ hospitalId: 'h1', refLow: null }) });
  });

  it('404s for another hospital and never updates', async () => {
    prismaMock.labTest.findFirst.mockResolvedValue(null);
    const res = mockResponse();
    await updateLabTest(mockRequest({ user, params: { id: 't1' }, body: { active: false } }), res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(prismaMock.labTest.update).not.toHaveBeenCalled();
  });

  it('checks the limit order against the stored values', async () => {
    prismaMock.labTest.findFirst.mockResolvedValue({ id: 't1', refLow: 3, refHigh: 5, criticalLow: null, criticalHigh: null });
    const res = mockResponse();
    await updateLabTest(mockRequest({ user, params: { id: 't1' }, body: { refLow: 9 } }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(prismaMock.labTest.update).not.toHaveBeenCalled();
  });
});
