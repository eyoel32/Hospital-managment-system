import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/dashboard.api';
import { StatCard } from '../../components/common/StatCard';
import { DataTable } from '../../components/common/DataTable';

export function PharmacyDashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'pharmacy'],
    queryFn: dashboardApi.getStats,
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading dashboard...</div>;
  if (isError) return <div className="p-6 text-sm text-red-600">Failed to load dashboard.</div>;

  const columns = [
    {
      key: 'dispensedAt',
      label: 'Date',
      render: (row) => new Date(row.dispensedAt).toLocaleString(),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})` : '-',
    },
    {
      key: 'items',
      label: 'Items',
      render: (row) => `${row.items?.length || 0} batch line(s)`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pharmacy Dashboard</h1>
        <p className="text-sm text-slate-500">Prescriptions, inventory, and recent dispensings</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Pending Prescriptions" value={data.pendingPrescriptions} />
        <StatCard label="Available Medicines" value={data.availableMedicines} />
        <StatCard label="Low-Stock Medicines" value={data.lowStockMedicines} />
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">Recent Dispensing Records</h2>
        <DataTable columns={columns} data={data.recentDispensings} emptyMessage="No recent dispensings." />
      </div>
    </div>
  );
}
