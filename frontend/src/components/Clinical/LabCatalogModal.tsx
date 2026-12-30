import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { FormModal } from '../Form';
import { labTestFields, type LabTestFormValues } from '../../configs/entityConfigs';
import { clinicalKeys, getLabTests, createLabTest, updateLabTest } from '../../services/clinicalService';
import { getErrorMessage } from '../../types/api';
import type { LabTest } from '../../types/clinical';
import { useDialogFocus } from '../../hooks/useDialogFocus';

const toForm = (test: LabTest): LabTestFormValues => ({
  name: test.name,
  code: test.code ?? '',
  unit: test.unit ?? '',
  refLow: test.refLow?.toString() ?? '',
  refHigh: test.refHigh?.toString() ?? '',
  criticalLow: test.criticalLow?.toString() ?? '',
  criticalHigh: test.criticalHigh?.toString() ?? '',
});

// An emptied limit must reach the API as null (clear), not as a missing key (keep).
const toUpdate = (v: LabTestFormValues) => Object.fromEntries(Object.entries(v).map(([k, value]) => [k, value === '' || value === undefined ? null : value]));

/** Hospital lab test catalogue: add, edit and retire. Its values pre-fill result entry. */
export const LabCatalogModal = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation();
  const dialogRef = useDialogFocus(onClose);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<LabTest | 'new' | null>(null);
  const { data: tests = [] } = useQuery({ queryKey: [...clinicalKeys.labTests, 'all'], queryFn: () => getLabTests(false) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: clinicalKeys.labTests });

  const toggle = async (test: LabTest) => {
    try {
      await updateLabTest(test.id, { active: !test.active });
      await refresh();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t('clinical.labs.catalog.updateFailed')));
    }
  };

  const save = async (values: LabTestFormValues) => {
    if (editing && editing !== 'new') await updateLabTest(editing.id, toUpdate(values));
    else await createLabTest(Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '')) as unknown as LabTestFormValues);
    await refresh();
  };

  const formTitle = t(editing === 'new' ? 'clinical.labs.catalog.add' : 'clinical.labs.catalog.edit');

  return (
    <div className="fixed inset-0 bg-hospital-navy/50 flex items-center justify-center z-50 p-4" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="lab-catalog-title">
      <div className="bg-white rounded-xl p-6 w-full max-w-xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-2">
          <h3 id="lab-catalog-title" className="text-lg font-bold">{t('clinical.labs.catalog.title')}</h3>
          <button onClick={onClose} aria-label={t('common.close')}><X className="w-5 h-5" aria-hidden="true" /></button>
        </div>
        <p className="text-xs text-gray-500 mb-3">{t('clinical.labs.catalog.hint')}</p>
        <button onClick={() => setEditing('new')} className="mb-3 bg-blue-600 text-white px-3 py-2 rounded-lg text-sm font-medium">{t('clinical.labs.catalog.add')}</button>
        <ul className="divide-y divide-slate-100">
          {tests.map((test) => (
            <li key={test.id} className="py-2 flex items-center justify-between gap-3 text-sm">
              <span className={test.active ? '' : 'text-gray-500 line-through'}>
                {test.name}{test.unit ? ` · ${test.unit}` : ''}{test.refLow !== null || test.refHigh !== null ? ` · ${test.refLow ?? '…'} – ${test.refHigh ?? '…'}` : ''}
              </span>
              <span className="flex gap-3 shrink-0">
                <button className="text-blue-700 underline" onClick={() => setEditing(test)}>{t('clinical.labs.catalog.edit')}</button>
                <button className="text-blue-700 underline" onClick={() => toggle(test)}>{test.active ? t('clinical.medications.retire') : t('clinical.medications.restore')}</button>
              </span>
            </li>
          ))}
        </ul>
        {editing && (
          <FormModal<LabTestFormValues>
            isOpen
            onClose={() => setEditing(null)}
            title={formTitle}
          titleIsComplete
            fields={labTestFields}
            initialValues={editing === 'new' ? undefined : toForm(editing)}
            onSubmit={save}
            submitLabel={t('common.save')}
            submittingLabel={t('common.saving')}
          />
        )}
      </div>
    </div>
  );
};
