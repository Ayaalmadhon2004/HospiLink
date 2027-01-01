import { prismaMock } from '../mocks/prisma';
import '../mocks/io';
import { mockRequest, mockResponse } from '../mocks/http';
import { createAppointment, updateAppointment } from '../../src/controllers/appointments.controller';
import { createShift, updateShift } from '../../src/controllers/staff.controller';

const OLD = new Date('2026-09-01T10:00:00Z');
const existing = { id: 'apt-1', doctorId: 'doc-1', scheduledAt: OLD, duration: 30, status: 'SCHEDULED' };

const update = async (body: Record<string, unknown>) => {
  const res = mockResponse();
  await updateAppointment(mockRequest({ params: { id: 'apt-1' }, body }), res);
  return res;
};

describe('inactive staff cannot be booked', () => {
  beforeEach(() => {
    prismaMock.appointment.findFirst.mockResolvedValue(existing);
    prismaMock.appointment.findMany.mockResolvedValue([]);
    prismaMock.appointment.update.mockResolvedValue({ ...existing });
  });

  it('refuses a new appointment with an inactive doctor', async () => {
    prismaMock.staff.findFirst.mockResolvedValue({ id: 'doc-1', department: 'ER', isActive: false });
    const res = mockResponse();
    await createAppointment(mockRequest({ body: { doctorId: 'doc-1', patientId: 'p1', scheduledAt: OLD.toISOString(), type: 'CHECKUP' } }), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'STAFF_INACTIVE' }));
    expect(prismaMock.appointment.create).not.toHaveBeenCalled();
  });

  it.each([
    ['moving it to another time', { scheduledAt: '2026-09-02T10:00:00Z' }],
    ['handing it to an inactive doctor', { doctorId: 'doc-2' }],
  ])('refuses %s', async (_label, body) => {
    prismaMock.staff.findFirst.mockResolvedValue({ id: 'doc-2', isActive: false });
    const res = await update(body);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(prismaMock.appointment.update).not.toHaveBeenCalled();
  });

  it('still lets an old appointment be completed when the edit form resends the same doctor and time', async () => {
    prismaMock.staff.findFirst.mockResolvedValue({ id: 'doc-1', isActive: false });
    const res = await update({ doctorId: 'doc-1', scheduledAt: OLD.toISOString(), status: 'COMPLETED' });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('refuses a new shift', async () => {
    prismaMock.staff.findFirst.mockResolvedValue({ id: 's1', isActive: false });
    const res = mockResponse();
    await createShift(mockRequest({ body: { staffId: 's1', type: 'DAY', startTime: '2026-08-01T08:00:00Z', endTime: '2026-08-01T16:00:00Z', department: 'ER' } }), res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('refuses moving a shift but allows editing its notes', async () => {
    const shift = { id: 'sh1', staffId: 's1', department: 'ER', startTime: OLD, endTime: new Date('2026-09-01T18:00:00Z'), staff: { isActive: false } };
    prismaMock.shift.findFirst.mockResolvedValue(shift);
    prismaMock.shift.update.mockResolvedValue(shift);

    const moved = mockResponse();
    await updateShift(mockRequest({ params: { id: 'sh1' }, body: { endTime: '2026-09-01T20:00:00Z' } }), moved);
    expect(moved.status).toHaveBeenCalledWith(409);

    const noted = mockResponse();
    await updateShift(mockRequest({ params: { id: 'sh1' }, body: { notes: 'handover' } }), noted);
    expect(noted.status).toHaveBeenCalledWith(200);
  });
});
