import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/dashboard.api';
import { StatCard } from '../../components/common/StatCard';

export function LaboratoryDashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'laboratory'],
    queryFn: dashboardApi.getStats,
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading dashboard...</div>;
  if (isError) return <div className="p-6 text-sm text-red-600">Failed to load dashboard.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laboratory Dashboard</h1>
        <p className="text-sm text-slate-500">Paid lab requests and verification queue</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Paid Lab Requests" value={data.paidRequests} />
        <StatCard label="Tests Being Processed" value={data.processingRequests} />
        <StatCard label="Awaiting Verification" value={data.awaitingVerification} />
      </div>
    </div>
  );
}
