import { Bone } from '../../Skeleton';
import { useTranslation } from 'react-i18next';

interface BedOccupancyCardProps {
  loading: boolean;
  /** The load failed: show that the figure is unknown, not 0%. */
  unknown?: boolean;
  percent: number;
  occupied: number;
  total: number;
}

/** Leading stat of the overview: how full the hospital is. */
export const BedOccupancyCard = ({ loading, unknown = false, percent, occupied, total }: BedOccupancyCardProps) => {
  const { t } = useTranslation();
  return (
    <div className="sm:col-span-3 lg:col-span-1 bg-white p-5">
      <h3 className="text-sm font-medium text-gray-500">{t('dashboard.bedOccupancy')}</h3>
      <p className="text-3xl font-semibold mt-3 text-gray-900">{loading ? <Bone className="h-9 w-24" /> : unknown ? '—' : `${percent}%`}</p>
      <p className="text-sm text-gray-500 mt-1">{loading || unknown ? '' : t('dashboard.bedsInUse', { occupied, total })}</p>
      <div className="mt-3 h-2 w-full bg-blue-100">
        <div className="h-2 bg-blue-600 motion-grow transition-all duration-500" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
};
