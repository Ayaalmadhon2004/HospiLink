import { useState, useEffect } from 'react';
import { isPhysician } from '../utils/staffRoles';
import { fromZonedInput, toZonedInput } from '../utils/datetime';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { createAppointment, updateAppointment } from '../services/appointmentsService';
import type { Appointment } from '../services/appointmentsService';
import { apiGet } from '../services/api';
import { extractList, getErrorMessage } from '../types/api';

export interface AppointmentPatient {
  id: string;
  name: string;
  patientCode: string;
  phone?: string;
  gender?: string;
  age?: number;
}

export interface AppointmentDoctor {
  id: string;
  name: string;
  role: string;
  department?: string;
  isActive?: boolean;
}

export interface AppointmentFormOptions {
  onClose: () => void;
  onSuccess: () => void;
  editingAppointment?: (Appointment & { doctorId?: string }) | null;
}

interface CreateAppointmentData {
  doctorId: string;
  scheduledAt: string;
  type: string;
  department: string;
  room?: string;
  notes?: string;
  duration?: number;
  patientId?: string;
}

const DEFAULT_LEAD_MINUTES = 30;

/** A new appointment starts half an hour from now unless the user picks another time. */
const defaultSlot = (): string => toZonedInput(new Date(Date.now() + DEFAULT_LEAD_MINUTES * 60_000));

/** State, lookups and submit handler of the new/edit appointment form. */
export const useAppointmentForm = ({ onClose, onSuccess, editingAppointment }: AppointmentFormOptions) => {
  const { t } = useTranslation();
  const [patients, setPatients] = useState<AppointmentPatient[]>([]);
  const [doctors, setDoctors] = useState<AppointmentDoctor[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingPatients, setFetchingPatients] = useState(false);

  // Form state
  // Starts from the appointment being edited (the form is mounted per opening, so there is nothing to reset)
  const [selectedPatient, setSelectedPatient] = useState<AppointmentPatient | null>(editingAppointment?.patient ?? null);
  const [patientSearch, setPatientSearch] = useState(editingAppointment?.patient?.name ?? '');

  const [doctorId, setDoctorId] = useState(editingAppointment?.doctorId ?? '');
  const [scheduledAt, setScheduledAt] = useState(() =>
    editingAppointment?.scheduledAt ? toZonedInput(new Date(editingAppointment.scheduledAt)) : defaultSlot(),
  );
  const [type, setType] = useState(editingAppointment?.type || 'CONSULTATION');
  const [department, setDepartment] = useState(editingAppointment?.department || 'General');
  const [room, setRoom] = useState(editingAppointment?.room ?? '');
  const [notes, setNotes] = useState(editingAppointment?.notes ?? '');
  const [duration, setDuration] = useState(editingAppointment?.duration || 30);
  const isEditing = !!editingAppointment;

  // ─── Fetch Patients for Search ─────────────────────
  const fetchPatients = async (search: string) => {
    if (!search || search.length < 2) {
      setPatients([]);
      return;
    }
    setFetchingPatients(true);
    try {
      const res = await apiGet('/patients', { search, limit: '10' });
      setPatients(extractList<AppointmentPatient>(res));
    } catch {
      setPatients([]);
    } finally {
      setFetchingPatients(false);
    }
  };

  // Debounce patient search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (patientSearch && !selectedPatient) {
        void fetchPatients(patientSearch);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [patientSearch, selectedPatient]);

  // ─── Fetch Doctors ─────────────────────────────────
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const res = await apiGet('/staff', { limit: '200' });
        // An inactive doctor cannot be booked; the one already on the edited appointment stays listed.
        setDoctors(
          extractList<AppointmentDoctor>(res).filter(
            (doctor) => isPhysician(doctor.role) && (doctor.isActive !== false || doctor.id === editingAppointment?.doctorId),
          ),
        );
      } catch {
        // Doctor list stays empty on failure
      }
    };
    void fetchDoctors();
  }, [editingAppointment?.doctorId]);

  // ─── Handle Patient Selection ──────────────────────
  const handleSelectPatient = (patient: AppointmentPatient) => {
    setSelectedPatient(patient);
    setPatientSearch(patient.name);
    setPatients([]);
  };

  // ─── Handle New Patient Input ──────────────────────
  const handlePatientInputChange = (value: string) => {
    setPatientSearch(value);
    if (selectedPatient && selectedPatient.name !== value) {
      setSelectedPatient(null);
    }
  };

  const clearPatient = () => {
    setSelectedPatient(null);
    setPatientSearch('');
  };

  // ─── Submit ────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!doctorId) {
        toast.error(t('appointments.modal.selectDoctorError'));
        setLoading(false);
        return;
      }
      if (!scheduledAt) {
        toast.error(t('appointments.modal.selectDateError'));
        setLoading(false);
        return;
      }
      if (!selectedPatient?.id) {
        toast.error(t('appointments.modal.selectPatientError'));
        setLoading(false);
        return;
      }


      const data: CreateAppointmentData = {
        doctorId,
        scheduledAt: fromZonedInput(scheduledAt),
        type,
        department,
        room: room || undefined,
        notes: notes || undefined,
        duration: Number(duration) || 30,
      };

      // Appointments only attach to an existing patient (admit new patients from the Patients page).
      data.patientId = selectedPatient.id;


      if (isEditing) {
        await updateAppointment(editingAppointment.id, data);
        toast.success(t('appointments.modal.updated'));
      } else {
        await createAppointment(data);
        toast.success(t('appointments.modal.created'));
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t('appointments.modal.saveFailed')));
    } finally {
      setLoading(false);
    }
  };

  return {
    patients, doctors, loading, fetchingPatients, selectedPatient, patientSearch,
    doctorId, setDoctorId, scheduledAt, setScheduledAt, type, setType,
    department, setDepartment, room, setRoom, notes, setNotes, duration, setDuration,
    isEditing, handleSelectPatient, handlePatientInputChange, clearPatient, handleSubmit,
  };
};
