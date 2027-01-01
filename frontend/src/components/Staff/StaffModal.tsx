// components/Staff/StaffModal.tsx
import { useTranslation } from 'react-i18next';
import { FormModal } from '../Form/FormModal';
import { createStaff, updateStaff } from '../../services/staffService';
import {
  staffFields,
  type StaffFormValues,
} from '../../configs/entityConfigs';

interface StaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: Partial<StaffFormValues> & { id?: string };
}

/** A role or department outside the preset lists stays selected instead of showing as empty. */
const withCurrentValues = (fields: typeof staffFields, values: StaffModalProps['initialData']) =>
  fields.map((field) => {
    const current = values?.[field.name];
    if (field.type !== 'select' || !current || field.options?.some((o) => o.value === current)) return field;
    return { ...field, options: [...(field.options ?? []), { value: current, label: current }] };
  });

export const StaffModal = ({ isOpen, onClose, onSuccess, initialData }: StaffModalProps) => {
  const { t } = useTranslation();
  const mode = initialData?.id ? 'edit' : 'create';

  const handleSubmit = async (values: StaffFormValues) => {
    const payload = {
      ...values,
      loginRole: mode === 'create' ? values.loginRole || undefined : undefined,
      phone: values.phone || undefined,
    };

    if (mode === 'edit' && initialData?.id) {
      await updateStaff(initialData.id, payload);
    } else {
      await createStaff(payload);
    }
    onSuccess();
  };

  return (
    <FormModal<StaffFormValues>
      isOpen={isOpen}
      onClose={onClose}
      title={t('staff.modal.title')}
      subtitle={mode === 'edit' ? t('staff.modal.editSubtitle') : t('staff.modal.createSubtitle')}
      // Creating a login only makes sense when adding a staff member; the link is managed by the server afterwards.
      fields={mode === 'create' ? staffFields : withCurrentValues(staffFields.filter((f) => f.name !== 'loginRole'), initialData)}
      initialValues={initialData}
      onSubmit={handleSubmit}
      submitLabel={mode === 'edit' ? t('staff.modal.save') : t('staff.modal.add')}
      submittingLabel={mode === 'edit' ? t('common.saving') : t('staff.modal.adding')}
      mode={mode}
    />
  );
};