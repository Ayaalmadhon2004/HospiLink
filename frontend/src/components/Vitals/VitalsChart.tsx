// frontend/src/components/Vitals/VitalsChart.tsx
import { useTranslation } from 'react-i18next';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { formatTime } from '../../utils/datetime';
import type { VitalRecord } from '../../types/vitals';

interface VitalsChartProps {
  history: VitalRecord[];
  vitalType: keyof Omit<VitalRecord, 'id' | 'recordedAt' | 'isCritical'>;
  color: string;
  label: string;
}

// ─── Helper: Safe array check ──────────────────────────────────────────
const ensureArray = <T,>(value: unknown): T[] => {
  if (Array.isArray(value)) return value as T[];
  return [];
};

// ─── Helper: Safe value extraction ─────────────────────────────────────
const getValue = (record: VitalRecord, key: string): number | null => {
  if (!record || typeof record !== 'object') return null;
  const val = (record as unknown as Record<string, unknown>)[key];
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return isNaN(num) ? null : num;
};

// ─── Helper: Format time ────────────────────────────────────────────────

export const VitalsChart = ({ history, vitalType, color, label }: VitalsChartProps) => {
  const { t } = useTranslation();
  // ✅ Defensive: ensure history is a valid array
  const safeHistory = ensureArray<VitalRecord>(history);

  // ✅ Build chart data safely
  const data = safeHistory
    .filter((v): v is VitalRecord & { recordedAt: string } => {
      if (!v || typeof v !== 'object') return false;
      const val = getValue(v, vitalType as string);
      return val !== null && v.recordedAt != null;
    })
    .map((v) => ({
      time: formatTime(v.recordedAt),
      value: getValue(v, vitalType as string) ?? 0,
    }))
    .reverse(); // oldest first for the chart

  // ✅ Empty state
  if (data.length === 0) {
    return (
      <figure
        className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6"
        aria-label={t('vitals.chartNoData', { label })}
      >
        <figcaption className="text-sm font-semibold text-clinic-text/70 mb-4">{label}</figcaption>
        <div className="h-48 flex items-center justify-center text-slate-500 text-sm">
          {t('vitals.noDataAvailable')}
        </div>
      </figure>
    );
  }

  return (
    <figure
      className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6"
      aria-label={t('vitals.chartPoints', { label, count: data.length })}
    >
      <figcaption className="text-sm font-semibold text-clinic-text/70 mb-4">{label}</figcaption>
      <div className="h-48" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
            <XAxis
              dataKey="time"
              tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
              tickLine={false}
              axisLine={{ stroke: 'var(--line)' }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
              tickLine={false}
              axisLine={{ stroke: 'var(--line)' }}
              domain={['auto', 'auto']}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: '4px',
                fontSize: '12px',
              }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={{ r: 3, fill: color, strokeWidth: 0 }}
              activeDot={{ r: 5, stroke: color, strokeWidth: 2, fill: '#fff' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
};