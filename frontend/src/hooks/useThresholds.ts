import { useQueries } from '@tanstack/react-query';
import { getThresholds } from '../services/vitalsService';
import type { EffectiveThreshold } from '../types/vitals';

export const THRESHOLDS_KEY = ['vitals', 'thresholds'] as const;
// Another clinician can change the limits while a monitor stays open.
const REFRESH_MS = 60_000;

const fetchRules = async (department: string): Promise<EffectiveThreshold[]> => {
  const { data } = await getThresholds(department);
  if (!Array.isArray(data)) throw new Error('Unexpected thresholds response');
  return data;
};

/** Effective rules per department. A department that is loading or failed has no entry: its values are "not checked". */
export const useThresholds = (departments: readonly string[]) => {
  const names = [...new Set(departments.filter(Boolean))];
  const results = useQueries({
    queries: names.map((department) => ({
      queryKey: [...THRESHOLDS_KEY, department],
      queryFn: () => fetchRules(department),
      refetchInterval: REFRESH_MS,
    })),
  });
  const rules = new Map<string, EffectiveThreshold[]>();
  results.forEach((result, i) => {
    if (result.data) rules.set(names[i]!, result.data);
  });
  return {
    rules,
    loading: results.some((r) => r.isPending),
    failed: results.some((r) => r.isError && r.data === undefined),
    retry: () => results.forEach((r) => void r.refetch()),
  };
};
