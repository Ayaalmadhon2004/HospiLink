import { useTranslation } from 'react-i18next';
import { FormModal } from '../Form';
import { createUnit, updateUnit } from '../../services/dispatchService';
import type { DispatchUnit } from '../../utils/dispatchUnits';
import { unitBody, unitFields, unitFormValues, type UnitFormValues } from './unitForm';
import { CrewPicker } from './CrewPicker';

interface UnitModalProps {
  unit: DispatchUnit | null;
  units: readonly DispatchUnit[];
  /** The staff directory is closed to dispatchers, so only a role that can read it picks a crew. */
  canPickCrew: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const UnitModal = ({ unit, units, canPickCrew, onClose, onSaved }: UnitModalProps) => {
  const { t } = useTranslation();

  const handleSubmit = async (values: UnitFormValues) => {
    const body = unitBody(values, unit, canPickCrew);
    if (unit) await updateUnit(unit.id, body);
    else await createUnit(body);
    onSaved();
  };

  const picker = canPickCrew
    ? (value: string[], onChange: (ids: string[]) => void) => (
        <CrewPicker value={value} onChange={onChange} units={units} unitId={unit?.id} />
      )
    : null;

  return (
    <FormModal<UnitFormValues>
      isOpen
      onClose={onClose}
      title={unit ? t('dispatch.fleet.editTitle', { unit: unit.unitCode }) : t('dispatch.fleet.addTitle')}
      titleIsComplete
      fields={unitFields(unit, picker)}
      initialValues={unit ? unitFormValues(unit) : { department: 'Emergency', crewIds: [] }}
      onSubmit={handleSubmit}
      submitLabel={unit ? t('dispatch.fleet.save') : t('dispatch.fleet.add')}
      submittingLabel={t('common.saving')}
      mode={unit ? 'edit' : 'create'}
    />
  );
};
