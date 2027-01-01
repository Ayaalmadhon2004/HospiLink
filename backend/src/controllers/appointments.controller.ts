// backend/src/controllers/appointments.controller.ts
import { Request, Response } from 'express';
import prisma from '../config/db';
import { getIO } from '../utils/socket';
import logger from '../config/logger';
import { hospitalIdOf, clinicalRoom } from '../utils/tenant';
import { pageParams, pageInfo } from '../utils/pagination';
import { dayRange, hospitalTimezone } from '../utils/time';
import { buildAppointmentWhere, groupByHour, notifyAppointmentDoctor } from '../services/appointmentService';
import { findDoctorConflict, isOverlapViolation } from '../services/appointmentConflicts';

const CONFLICT_MESSAGE = 'Doctor has a conflicting appointment at this time';
const DEFAULT_DURATION = 30;
const COMPLETED_MESSAGE = 'A completed appointment cannot be cancelled';
const completed = (res: Response) => res.status(409).json({ success: false, code: 'APPOINTMENT_COMPLETED', message: COMPLETED_MESSAGE });
// The update matched no row: the appointment was completed (or removed) after it was read.
const isRecordGone = (error: unknown): boolean => (error as { code?: unknown })?.code === 'P2025';
const INACTIVE_MESSAGE = 'This staff member is inactive and cannot be booked';
// One day of one hospital; a ceiling against runaway data, not a page size.
const MAX_DAY_SCHEDULE = 500;

const handleError = (res: Response, error: unknown, message: string) => {
  logger.error({ err: error }, message);
  res.status(500).json({ success: false, message });
};

// ─── GET /api/appointments ─────────────────────────────────────────────
export const getAppointments = async (req: Request, res: Response) => {
  try {
    const where = await buildAppointmentWhere(hospitalIdOf(req), req.query);

    const page = pageParams(req.query);
    const [appointments, totalCount] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          patient: { select: { id: true, name: true, patientCode: true, gender: true, age: true } },
          doctor: { select: { id: true, name: true, role: true, department: true } },
        },
        orderBy: [{ scheduledAt: 'asc' }, { id: 'asc' }],
        skip: page.skip,
        take: page.take,
      }),
      prisma.appointment.count({ where }),
    ]);

    res.status(200).json({ success: true, count: appointments.length, data: appointments, pagination: pageInfo(page, totalCount) });
  } catch (error: unknown) {
    handleError(res, error, 'Failed to fetch appointments');
  }
};

// ─── GET /api/appointments/today ───────────────────────────────────────
export const getTodaySchedule = async (req: Request, res: Response) => {
  try {
    const tz = await hospitalTimezone(hospitalIdOf(req));
    const { start, end } = dayRange(tz);

    const appointments = await prisma.appointment.findMany({
      where: {
        patient: { hospitalId: hospitalIdOf(req), deletedAt: null },
        scheduledAt: { gte: start, lt: end },
        status: { not: 'CANCELLED' },
      },
      include: {
        patient: { select: { id: true, name: true, patientCode: true } },
        doctor: { select: { id: true, name: true, role: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: MAX_DAY_SCHEDULE,
    });

    const schedule = groupByHour(appointments, tz);

    res.status(200).json({ success: true, data: { appointments, schedule } });
  } catch (error: unknown) {
    handleError(res, error, 'Failed to fetch today schedule');
  }
};

// ─── GET /api/appointments/upcoming ────────────────────────────────────
export const getUpcomingAppointments = async (req: Request, res: Response) => {
  try {
    const now = new Date();

    const appointments = await prisma.appointment.findMany({
      where: {
        patient: { hospitalId: hospitalIdOf(req), deletedAt: null },
        scheduledAt: { gte: now },
        status: { not: 'CANCELLED' },
      },
      include: {
        patient: { select: { id: true, name: true, patientCode: true } },
        doctor: { select: { id: true, name: true, role: true } },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 20,
    });

    res.status(200).json({ success: true, count: appointments.length, data: appointments });
  } catch (error: unknown) {
    handleError(res, error, 'Failed to fetch upcoming appointments');
  }
};

// ─── GET /api/appointments/:id ───────────────────────────────────────
export const getAppointmentById = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;

    const appointment = await prisma.appointment.findFirst({
      where: { id, patient: { hospitalId: hospitalIdOf(req), deletedAt: null } },
      include: {
        patient: true,
        doctor: { select: { id: true, name: true, role: true, department: true, phone: true } },
      },
    });

    if (!appointment) {
      return res.status(404).json({ success: false, code: 'APPOINTMENT_NOT_FOUND', message: 'Appointment not found' });
    }

    res.status(200).json({ success: true, data: appointment });
  } catch (error: unknown) {
    handleError(res, error, 'Failed to fetch appointment');
  }
};

// ─── POST /api/appointments ────────────────────────────────────────────
export const createAppointment = async (req: Request, res: Response) => {
  try {
    const {
      patientId,
      patientCode,
      doctorId,
      scheduledAt,
      type,
      status,
      department,
      room,
      notes,
      duration,
    } = req.body;

    // The hospital is the caller's, never picked arbitrarily or taken from the body.
    const hospitalId = hospitalIdOf(req);

    // The doctor (Staff) must belong to the same hospital.
    const doctor = await prisma.staff.findFirst({ where: { id: doctorId, hospitalId }, select: { id: true, department: true, isActive: true } });
    if (!doctor) {
      return res.status(404).json({ success: false, code: 'DOCTOR_NOT_FOUND', message: 'Doctor not found' });
    }
    if (doctor.isActive === false) {
      return res.status(409).json({ success: false, code: 'STAFF_INACTIVE', message: INACTIVE_MESSAGE });
    }

    // The patient must already exist in this hospital (found by id first, then by code).
    // Appointments never create patients: that needs real medical data, see POST /api/patients.
    // Defence in depth (the validator already requires one): an undefined filter would match ANY patient.
    if (!patientId && !patientCode) {
      return res.status(400).json({ success: false, message: 'patientId or patientCode is required' });
    }
    const patient = patientId
      ? await prisma.patient.findFirst({ where: { id: patientId, hospitalId, deletedAt: null } })
      : await prisma.patient.findFirst({ where: { patientCode, hospitalId, deletedAt: null } });
    if (!patient) {
      return res.status(404).json({ success: false, code: 'PATIENT_NOT_FOUND', message: 'Patient not found' });
    }

    // Overlap with the doctor's other appointments, each with its own duration.
    const appointmentStart = new Date(scheduledAt);
    const conflict = await findDoctorConflict({
      doctorId,
      start: appointmentStart,
      durationMin: duration || DEFAULT_DURATION,
    });
    if (conflict) {
      return res.status(409).json({ success: false, code: 'APPOINTMENT_CONFLICT', message: CONFLICT_MESSAGE });
    }

    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId,
        scheduledAt: appointmentStart,
        type,
        status: status || 'SCHEDULED',
        // The column is required; an appointment without one belongs to the doctor's department.
        department: department || doctor.department,
        room,
        notes,
        duration: duration || DEFAULT_DURATION,
      },
      include: {
        patient: { select: { id: true, name: true, patientCode: true } },
        doctor: { select: { id: true, name: true, role: true } },
      },
    });

    getIO().to(clinicalRoom(hospitalIdOf(req))).emit('appointment-created', appointment);

    await notifyAppointmentDoctor(appointment, 'New appointment', hospitalIdOf(req), req.user?.id);

    res.status(201).json({ success: true, data: appointment });
  } catch (error: unknown) {
    // Lost a race against a concurrent booking: the database exclusion constraint caught it.
    if (isOverlapViolation(error)) return res.status(409).json({ success: false, code: 'APPOINTMENT_CONFLICT', message: CONFLICT_MESSAGE });
    handleError(res, error, 'Failed to create appointment');
  }
};

// ─── PUT /api/appointments/:id ───────────────────────────────────────
export const updateAppointment = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const updateData = req.body;
    const hospitalId = hospitalIdOf(req);

    const existing = await prisma.appointment.findFirst({
      where: { id, patient: { hospitalId, deletedAt: null } },
      select: { id: true, doctorId: true, scheduledAt: true, duration: true, status: true },
    });
    if (!existing) {
      return res.status(404).json({ success: false, code: 'APPOINTMENT_NOT_FOUND', message: 'Appointment not found' });
    }
    // A visit that happened stays on record: it cannot be turned into a cancellation.
    const cancelling = updateData.status === 'CANCELLED';
    if (cancelling && existing.status === 'COMPLETED') return completed(res);
    if (updateData.patientId && !(await prisma.patient.findFirst({ where: { id: updateData.patientId, hospitalId, deletedAt: null }, select: { id: true } }))) {
      return res.status(404).json({ success: false, code: 'PATIENT_NOT_FOUND', message: 'Patient not found' });
    }
    if (updateData.doctorId && !(await prisma.staff.findFirst({ where: { id: updateData.doctorId, hospitalId }, select: { id: true } }))) {
      return res.status(404).json({ success: false, code: 'DOCTOR_NOT_FOUND', message: 'Doctor not found' });
    }

    if (updateData.scheduledAt) {
      updateData.scheduledAt = new Date(updateData.scheduledAt);
    }

    // Booking an inactive doctor again (new doctor, new time, revived) is refused. The edit form resends unchanged
    // values, so those are compared: closing, cancelling or annotating their old appointments still works.
    const doctorId: string = updateData.doctorId ?? existing.doctorId;
    const rebooked =
      doctorId !== existing.doctorId ||
      (updateData.scheduledAt && updateData.scheduledAt.getTime() !== existing.scheduledAt.getTime()) ||
      (existing.status === 'CANCELLED' && updateData.status && updateData.status !== 'CANCELLED');
    const target = rebooked ? await prisma.staff.findFirst({ where: { id: doctorId, hospitalId }, select: { isActive: true } }) : null;
    if (target?.isActive === false) {
      return res.status(409).json({ success: false, code: 'STAFF_INACTIVE', message: INACTIVE_MESSAGE });
    }

    // Re-check overlaps whenever the slot changes (time, doctor, length) or a cancelled appointment is revived.
    const effectiveStatus = updateData.status ?? existing.status;
    const slotChanged = ['scheduledAt', 'doctorId', 'duration', 'status'].some((k) => k in updateData);
    if (slotChanged && effectiveStatus !== 'CANCELLED') {
      const conflict = await findDoctorConflict({
        doctorId: updateData.doctorId ?? existing.doctorId,
        start: updateData.scheduledAt ?? existing.scheduledAt,
        durationMin: updateData.duration ?? existing.duration,
        excludeId: id,
      });
      if (conflict) {
        return res.status(409).json({ success: false, code: 'APPOINTMENT_CONFLICT', message: CONFLICT_MESSAGE });
      }
    }

    const appointment = await prisma.appointment.update({
      where: cancelling ? { id, status: { not: 'COMPLETED' } } : { id },
      data: updateData,
      include: {
        patient: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true } },
      },
    });

    getIO().to(clinicalRoom(hospitalIdOf(req))).emit('appointment-updated', appointment);

    // Only schedule-relevant changes are worth a notification.
    if (['scheduledAt', 'status', 'doctorId', 'room'].some((k) => k in updateData)) {
      await notifyAppointmentDoctor(appointment, 'Appointment changed', hospitalIdOf(req), req.user?.id);
    }

    res.status(200).json({ success: true, data: appointment });
  } catch (error: unknown) {
    if (isOverlapViolation(error)) return res.status(409).json({ success: false, code: 'APPOINTMENT_CONFLICT', message: CONFLICT_MESSAGE });
    if (isRecordGone(error) && req.body?.status === 'CANCELLED') return completed(res);
    handleError(res, error, 'Failed to update appointment');
  }
};

// ─── DELETE /api/appointments/:id ────────────────────────────────────
export const deleteAppointment = async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;

    const existing = await prisma.appointment.findFirst({
      where: { id, patient: { hospitalId: hospitalIdOf(req), deletedAt: null } },
      select: { id: true, status: true },
    });
    if (!existing) {
      return res.status(404).json({ success: false, code: 'APPOINTMENT_NOT_FOUND', message: 'Appointment not found' });
    }
    if (existing.status === 'COMPLETED') return completed(res);

    const appointment = await prisma.appointment.update({
      where: { id, status: { not: 'COMPLETED' } },
      data: { status: 'CANCELLED' },
    });

    getIO().to(clinicalRoom(hospitalIdOf(req))).emit('appointment-cancelled', { id });

    await notifyAppointmentDoctor(appointment, 'Appointment cancelled', hospitalIdOf(req), req.user?.id);

    res.status(200).json({ success: true, message: 'Appointment cancelled', data: appointment });
  } catch (error: unknown) {
    if (isRecordGone(error)) return completed(res);
    handleError(res, error, 'Failed to cancel appointment');
  }
};