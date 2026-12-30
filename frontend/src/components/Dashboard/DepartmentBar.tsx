interface DepartmentBarProps {
  title: string;
  current: number;
  max: number;
  color?: string;
}

export const DepartmentBar = ({ title, current, max }: DepartmentBarProps) => (
  <div className="mb-4">
    <div className="flex justify-between text-sm mb-1 font-medium text-gray-700">
      <span>{title}</span>
      <span dir="ltr">{current}</span>
    </div>
    <div className="w-full bg-blue-100 h-2">
      <div 
        className="bg-blue-600 h-2 motion-grow transition-all duration-500" 
        style={{ width: `${max > 0 ? (current / max) * 100 : 0}%` }}
      />
    </div>
  </div>
);