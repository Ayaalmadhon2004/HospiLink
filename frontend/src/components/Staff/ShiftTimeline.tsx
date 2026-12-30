// frontend/src/components/Staff/ShiftTimeline.tsx
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Shift } from '../../types/staff';
import { enumLabel } from '../../utils/enumLabel';
import { layoutShifts } from '../../utils/shiftLayout';

const LANE_HEIGHT = 28;
const HEADER_HEIGHT = 16;

interface ShiftTimelineProps {
  timeline: Record<string, Shift[]> | null;
}

const SHIFT_COLORS: Record<string, string> = {
  DAY: 'bg-blue-100 text-blue-600 border-blue-200',
  NIGHT: 'bg-indigo-100 text-indigo-600 border-indigo-200',
  EVENING: 'bg-orange-100 text-orange-800 border-orange-200',
  ON_CALL: 'bg-purple-100 text-purple-600 border-purple-200',
};

export const ShiftTimeline = ({ timeline }: ShiftTimelineProps) => {
  const { t } = useTranslation();
  if (!timeline || Object.keys(timeline).length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-hospital-navy mb-2">{t('staff.timeline.title')}</h3>
        <p className="text-clinic-text/70 text-sm">{t('staff.timeline.empty')}</p>
      </div>
    );
  }

  const departments = Object.keys(timeline);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold text-hospital-navy">{t('staff.timeline.title')}</h3>
        <span className="text-xs text-clinic-text/70">{t('staff.timeline.coverage')}</span>
      </div>

      <div className="space-y-4">
        {departments.map((dept) => {
          const blocks = layoutShifts(timeline[dept]);
          const lanes = Math.max(1, ...blocks.map((b) => b.lane + 1));
          return (
            <div key={dept} className="relative">
              <h4 className="text-sm font-medium text-clinic-text/70 mb-2">{t(`departments.${dept}`, { defaultValue: dept })}</h4>
              {/* The 24h axis is a fixed left-to-right time scale in every language */}
              <div dir="ltr" className="relative bg-slate-50 rounded-lg overflow-hidden" style={{ height: HEADER_HEIGHT + lanes * LANE_HEIGHT }}>
                {/* Time markers */}
                <div className="absolute inset-0 flex">
                  {[0, 4, 8, 12, 16, 20].map((hour) => (
                    <div key={hour} className="flex-1 border-r border-slate-200 last:border-r-0 relative">
                      <span className="absolute top-0 left-1 text-[10px] text-clinic-text/70">
                        {hour.toString().padStart(2, '0')}:00
                      </span>
                    </div>
                  ))}
                </div>

                {/* Shift blocks */}
                {blocks.map(({ shift, left, width, lane }) => (
                  <div
                    key={shift.id}
                    className={`absolute h-6 rounded-md border text-xs flex items-center px-2 truncate ${SHIFT_COLORS[shift.type] || 'bg-slate-100 text-slate-600'}`}
                    style={{ left: `${left}%`, width: `${width}%`, top: HEADER_HEIGHT + lane * LANE_HEIGHT }}
                    title={`${shift.staffName} - ${enumLabel(t, 'shiftType', shift.type)}`}
                  >
                    <Users size={10} className="me-1 shrink-0" />
                    <span className="truncate">{shift.staffName}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};