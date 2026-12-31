import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../types/api';
import { billingKeys, getInvoice } from '../services/billingService';

/**
 * One invoice plus `run(action)`: every change goes to the server, then the invoice is reloaded (nothing is optimistic:
 * totals are server-side). `run` answers whether the change was made and never rejects (the error is toasted). While one
 * change is in flight the next is ignored, so a double click cannot add a line or take a payment twice.
 */
export const useInvoice = (id: string) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const invoice = useQuery({ queryKey: billingKeys.one(id), queryFn: () => getInvoice(id) });

  const mutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onError: (err: unknown) => {
      // ApiError already carries the translated text of known codes (see normalizeApiError).
      toast.error(getErrorMessage(err, t('billing.actionFailed')));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.one(id) });
      queryClient.invalidateQueries({ queryKey: billingKeys.list });
    },
  });

  // `isPending` reaches the buttons a tick late; the ref closes that gap.
  const inFlight = useRef(false);
  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    try {
      await mutation.mutateAsync(action);
      return true;
    } catch {
      return false;
    } finally {
      inFlight.current = false;
    }
  };

  return { invoice, run, busy: mutation.isPending };
};
