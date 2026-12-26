import { Bone } from '../Skeleton';

interface StatCardProps {
  title: string;
  value: string;
  hint?: string;
  trend?: string;
  trendUp?: boolean;
  icon?: string;
}

const StatCard = ({ title, value, hint, trend, trendUp, icon }: StatCardProps) => {
  return (
    <div className="bg-white p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-500">{title}</h3>
        {icon && <span>{icon}</span>}
      </div>
      <p className="text-3xl font-semibold text-gray-900">{value === '...' ? <Bone className="h-9 w-16" /> : value}</p>
      {hint && <p className="text-sm text-gray-500 mt-1">{hint}</p>}
      {trend && (
        <p className={`text-sm mt-1 ${trendUp ? 'text-green-500' : 'text-red-600'}`}>
          {trend}
        </p>
      )}
    </div>
  );
};

export default StatCard;
