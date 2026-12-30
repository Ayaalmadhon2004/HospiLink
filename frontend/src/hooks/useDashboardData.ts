import { useQuery } from '@tanstack/react-query';
import { useAuthPermissions } from './useAuthPermissions';
import { getDepartmentLoad } from '../services/patientService';
import { getTodaySchedule, type Appointment } from '../services/appointmentsService';
import { getStaff } from '../services/staffService';
import { getBeds } from '../services/bedService';
import { bedOccupancy, buildDepartmentLoads, type DepartmentLoad } from '../utils/dashboardStats';

const POLLING_INTERVAL = 30_000;

export interface DashboardOverview {
  patientCount: number;
  todaySchedule: Appointment[];
  staffCount: number;
  bedOccupancy: number;
  totalBeds: number;
  occupiedBeds: number;
  departmentLoads: DepartmentLoad[];
}

const EMPTY_OVERVIEW: DashboardOverview = {
  patientCount: 0,
  todaySchedule: [],
  staffCount: 0,
  bedOccupancy: 0,
  totalBeds: 0,
  occupiedBeds: 0,
  departmentLoads: [],
};

// Patients, appointments and staff are clinical-role endpoints: a dispatcher gets the bed numbers only.
const fetchOverview = async (clinical: boolean): Promise<DashboardOverview> => {
  const [loadRes, scheduleRes, staffRes, bedsRes] = await Promise.all([
    clinical ? getDepartmentLoad() : { data: { total: 0, departments: [] } },
    clinical ? getTodaySchedule() : { data: { appointments: [] } },
    clinical ? getStaff() : { data: [] },
    getBeds(),
  ]);

  const beds = bedsRes.data ?? [];
  const occupiedBeds = beds.filter((bed) => bed.status === 'OCCUPIED').length;

  return {
    patientCount: loadRes.data?.total ?? 0,
    todaySchedule: scheduleRes.data?.appointments ?? [],
    staffCount: (staffRes.data ?? []).length,
    bedOccupancy: bedOccupancy(occupiedBeds, beds.length),
    totalBeds: beds.length,
    occupiedBeds,
    departmentLoads: buildDepartmentLoads(loadRes.data?.departments ?? []),
  };
};

/** Numbers of the overview page, refreshed every 30 s while the page is open. */
export const useDashboardData = () => {
  const { can } = useAuthPermissions();
  const clinical = can('clinical:read');
  const query = useQuery({
    queryKey: ['dashboard', 'overview', clinical],
    queryFn: () => fetchOverview(clinical),
    refetchInterval: POLLING_INTERVAL,
  });

  return {
    ...(query.data ?? EMPTY_OVERVIEW),
    clinical,
    loading: query.isPending,
    error: query.isError ? 'dashboard.loadError' : null,
    refetch: query.refetch,
  };
};
