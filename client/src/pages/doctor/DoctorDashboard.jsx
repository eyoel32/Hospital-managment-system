import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/dashboard.api';
import { StatCard } from '../../components/common/StatCard';

export function DoctorDashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'doctor'],
    queryFn: dashboardApi.getStats,
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading dashboard...</div>;
  if (isError) return <div className="p-6 text-sm text-red-600">Failed to load dashboard.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Doctor Dashboard</h1>
        <p className="text-sm text-slate-500">Your queue and active consultations</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Today's Queue" value={data.todaysQueue} />
        <StatCard label="Waiting Patients" value={data.waitingPatients} />
        <StatCard label="In Consultation" value={data.inConsultationPatients} />
        <StatCard label="Pending Lab Results" value={data.pendingLabResults} />
      </div>
    </div>
  );
}
