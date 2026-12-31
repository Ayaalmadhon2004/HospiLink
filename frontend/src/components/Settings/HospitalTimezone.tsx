import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { apiPut } from '../../services/api';
import { getErrorMessage } from '../../types/api';
import { getTimezoneOptions } from '../../utils/datetime';
import { Field } from './SettingsParts';
import { INPUT_CLASS } from './settingsStyles';

/** The hospital-wide clock (ADMIN): "today" and the times written into notifications follow it. */
export const HospitalTimezone = ({ timezone, onSaved }: { timezone: string; onSaved: () => unknown }) => {
  const { t } = useTranslation();
  const zones = getTimezoneOptions();
  const save = useMutation({
    mutationFn: (value: string) => apiPut('/settings/hospital', { timezone: value }),
    onSuccess: async () => {
      await onSaved();
      toast.success(t('settings.saved'));
    },
    onError: (err: unknown) => toast.error(getErrorMessage(err, t('settings.saveError'))),
  });

  return (
    <div className="mt-6">
      <Field label={t('settings.hospital.timezone')} htmlFor="hospital-timezone">
        <select
          id="hospital-timezone"
          className={INPUT_CLASS}
          value={save.isPending ? save.variables : timezone}
          disabled={save.isPending}
          onChange={(e) => save.mutate(e.target.value)}
        >
          {(zones.includes(timezone) ? zones : [timezone, ...zones]).map((zone) => (
            <option key={zone} value={zone}>{zone}</option>
          ))}
        </select>
      </Field>
      <p className="text-sm text-gray-500 mt-2">{t('settings.hospital.timezoneHint')}</p>
    </div>
  );
};
