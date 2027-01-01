import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getStaff } from '../../services/staffService';
import { extractList } from '../../types/api';
import type { DispatchUnit } from '../../utils/dispatchUnits';
import type { StaffMember } from '../../types/staff';

interface CrewPickerProps {
  value: readonly string[];
  onChange: (ids: string[]) => void;
  /** The whole fleet, to say who is on another unit already. */
  units: readonly DispatchUnit[];
  unitId?: string;
}

const MAX_CREW = 20;

export const CrewPicker = ({ value, onChange, units, unitId }: CrewPickerProps) => {
  const { t } = useTranslation();
  const { data: staff = [], isPending, isError } = useQuery({
    queryKey: ['staff', 'crew-options'],
    queryFn: async () => extractList<StaffMember>(await getStaff()),
  });
  const elsewhere = new Map(
    units.filter((u) => u.id !== unitId).flatMap((u) => u.crew.map((member) => [member.id, u.unitCode] as const)),
  );
  const options = staff.filter((s) => s.isActive !== false || value.includes(s.id));

  if (isError) return <p role="alert" className="text-sm text-red-700">{t('dispatch.fleet.crewLoadError')}</p>;
  if (isPending) return <p className="text-sm text-gray-500">{t('common.loading')}</p>;

  return (
    <div role="group" aria-label={t('forms.unit.crew')} className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2">
      {options.length === 0 && <p className="text-sm text-gray-500 px-2">{t('dispatch.fleet.noStaff')}</p>}
      {options.map((member) => {
        const checked = value.includes(member.id);
        const other = elsewhere.get(member.id);
        return (
          <label key={member.id} className="flex items-center gap-2 px-2 py-1.5 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={checked}
              disabled={!checked && value.length >= MAX_CREW}
              onChange={() => onChange(checked ? value.filter((id) => id !== member.id) : [...value, member.id])}
            />
            <span>
              {member.name}
              {other && <span className="text-xs text-gray-500"> · {t('dispatch.fleet.onUnit', { unit: other })}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
};
