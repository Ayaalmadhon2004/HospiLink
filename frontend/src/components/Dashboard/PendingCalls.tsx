import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { apiGet, apiPost } from '../../services/api';
import type { ApiResponse } from '../../types/api';
import { FormModal } from '../Form';
import { dispatchCallFields, type DispatchCallFormValues } from '../../configs/entityConfigs';
import type { DispatchCallInfo } from '../../utils/dispatchUnits';
import { enumLabel } from '../../utils/enumLabel';

const CALLS_KEY = ['dispatch-calls', 'PENDING'] as const;
const POLL_INTERVAL_MS = 10_000;

/** Calls waiting for a unit, plus the form that opens a new one (ADMIN / DISPATCHER). */
const PendingCalls = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);

  const { data: calls = [], isError } = useQuery({
    queryKey: CALLS_KEY,
    queryFn: async () => (await apiGet<ApiResponse<DispatchCallInfo[]>>('/dispatch/calls', { status: 'PENDING' }))?.data ?? [],
    refetchInterval: POLL_INTERVAL_MS,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['dispatch-calls'] });

  const cancel = useMutation({
    mutationFn: (id: string) => apiPost(`/dispatch/calls/${id}/cancel`),
    onSuccess: () => toast.success(t('dispatch.calls.cancelled')),
    onError: (err: Error) => toast.error(err.message),
    onSettled: refresh,
  });

  return (
    <section aria-labelledby="pending-calls-title" className="bg-white rounded-xl shadow-sm p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 id="pending-calls-title" className="text-lg font-semibold text-gray-800">{t('dispatch.calls.waiting')}</h2>
          <p className="text-sm text-gray-500">{t('dispatch.calls.hint')}</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center gap-2 bg-hospital-navy text-white px-4 py-2 rounded-lg hover:bg-hospital-navy/90 transition"
        >
          <Plus size={16} aria-hidden="true" />
          {t('dispatch.calls.new')}
        </button>
      </div>

      {isError && <p role="alert" className="text-sm text-red-700">{t('dispatch.calls.loadError')}</p>}
      {!isError && calls.length === 0 && <p className="text-sm text-gray-500">{t('dispatch.calls.none')}</p>}
      <ul className="divide-y">
        {calls.map((call) => (
          <li key={call.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium text-gray-800 break-words">{call.type}</p>
              <p className="text-sm text-gray-500 break-words">{call.location}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className={`text-xs font-semibold ${call.priority === 'CRITICAL' ? 'text-red-700' : 'text-gray-600'}`}>
                {enumLabel(t, 'priority', call.priority)}
              </span>
              <button
                type="button"
                onClick={() => cancel.mutate(call.id)}
                disabled={cancel.isPending}
                className="text-sm px-3 py-1 rounded-md border text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {t('dispatch.calls.cancel')}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <FormModal<DispatchCallFormValues>
        isOpen={creating}
        onClose={() => setCreating(false)}
        title={t('dispatch.calls.modalTitle')}
        fields={dispatchCallFields}
        initialValues={{ priority: 'MEDIUM' }}
        onSubmit={async (values) => {
          await apiPost('/dispatch/calls', values);
          void refresh();
        }}
        submitLabel={t('dispatch.calls.create')}
        submittingLabel={t('dispatch.calls.creating')}
      />
    </section>
  );
};

export default PendingCalls;
