import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../../api/dashboard.api';
import { StatCard } from '../../components/common/StatCard';

export function CashierDashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'cashier'],
    queryFn: dashboardApi.getStats,
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading dashboard...</div>;
  if (isError) return <div className="p-6 text-sm text-red-600">Failed to load dashboard.</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Cashier Dashboard</h1>
        <p className="text-sm text-slate-500">Invoices and today&apos;s collections</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Unpaid Invoices" value={data.unpaidInvoices} />
        <StatCard label="Partially Paid Invoices" value={data.partiallyPaidInvoices} />
        <StatCard label="Today's Payments" value={data.todaysPaymentsCount} />
        <StatCard
          label="Today's Revenue"
          value={`${(data.todaysRevenue / 100).toFixed(2)} ETB`}
        />
      </div>
    </div>
  );
}
