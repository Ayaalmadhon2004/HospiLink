import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { getErrorMessage } from '../types/api';
import type { PatientDetail } from '../types/patient';
import { getPatientById, dischargePatient, getPatientReports } from '../services/patientService';

/** Patient record + discharge + reports list for the patient detail page. */
export const usePatientDetail = (id: string | undefined) => {
  const { t } = useTranslation();
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [discharging, setDischarging] = useState(false);
  const [dischargeError, setDischargeError] = useState('');

  // A failed load is reported as such: an empty list would claim the patient has no reports.
  const reports = useQuery({
    queryKey: ['patient', id, 'reports'],
    queryFn: async () => (await getPatientReports(id ?? '')).data ?? [],
    enabled: !!id,
  });

  useEffect(() => {
    const fetchPatient = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const res = await getPatientById(id);
        setPatient(res.data);
      } catch (err: unknown) {
        setError(getErrorMessage(err, t('patientDetail.loadError')));
      } finally {
        setLoading(false);
      }
    };
    void fetchPatient();
  }, [id, t]);

  const handleDischarge = async (onDone: () => void) => {
    if (!id) return;
    setDischarging(true);
    setDischargeError('');
    try {
      await dischargePatient(id);
      onDone();
      const res = await getPatientById(id);
      setPatient(res.data);
    } catch (err: unknown) {
      setDischargeError(getErrorMessage(err, t('patientDetail.dischargeError')));
    } finally {
      setDischarging(false);
    }
  };

  return {
    patient, loading, error, discharging, dischargeError, clearDischargeError: () => setDischargeError(''), handleDischarge,
    reports: reports.data ?? [], reportsLoading: reports.isLoading, reportsFailed: reports.isError,
  };
};
