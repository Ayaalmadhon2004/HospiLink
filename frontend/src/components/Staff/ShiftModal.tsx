import { useTranslation } from 'react-i18next';
import { FormModal } from '../Form';
import { createShift, updateShift } from '../../services/staffService';
import { ApiError } from '../../services/apiError';
import type { Shift } from '../../types/staff';
import { shiftFields, shiftFormValues, shiftTimes, type ShiftFormValues } from './shiftForm';
import type { StaffMember } from './staffMember';

interface ShiftModalProps {
  shift: Shift | null;
  staff: readonly StaffMember[];
  /** Day the rota is showing: a new shift starts on it. */
  day: string;
  timeZone: string;
  onClose: () => void;
  onSaved: () => void;
}

export const ShiftModal = ({ shift, staff, day, timeZone, onClose, onSaved }: ShiftModalProps) => {
  const { t } = useTranslation();

  const handleSubmit = async (values: ShiftFormValues) => {
    const { startTime, endTime, endsAfterStart } = shiftTimes(values, shift, timeZone);
    if (!endsAfterStart) throw new ApiError(t('forms.shift.endBeforeStart'));
    const body = { type: values.type, department: values.department, notes: values.notes?.trim() || null, startTime, endTime };
    if (shift) await updateShift(shift.id, body);
    else await createShift({ ...body, staffId: values.staffId });
    onSaved();
  };

  return (
    <FormModal<ShiftFormValues>
      isOpen
      onClose={onClose}
      title={shift ? t('staff.rota.editTitle') : t('staff.rota.addTitle')}
      titleIsComplete
      subtitle={shift?.staff?.name}
      fields={shiftFields(staff, shift, t('forms.shift.zoneHint', { zone: timeZone }))}
      initialValues={shift ? shiftFormValues(shift, timeZone) : { start: `${day}T08:00`, end: `${day}T16:00` }}
      onSubmit={handleSubmit}
      submitLabel={shift ? t('staff.rota.save') : t('staff.rota.add')}
      submittingLabel={t('common.saving')}
      mode={shift ? 'edit' : 'create'}
    />
  );
};
