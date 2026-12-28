import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';
import { STALE_TIME } from '../../utils/queryPolicies';

function formatETB(minorUnits = 0) {
  const major = Number(minorUnits || 0) / 100;
  return `ETB ${major.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminReports() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'reports'],
    queryFn: adminApi.getReports,
    staleTime: STALE_TIME.FINANCIAL,
  });

  if (isLoading) {
    return <div className="p-8 text-sm text-[#64748B]">Loading reports & analytics...</div>;
  }

  if (isError || !data) {
    return <div className="p-8 text-sm text-[#EF4444]">Failed to load reports.</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Reports & Analytics</h1>
        <p className="text-sm text-[#64748B]">Aggregated patient, appointment, doctor, financial, and lab metrics</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
          <h2 className="text-base font-bold text-[#142B55]">Patient Reports</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-[#64748B]">Total Registered</dt><dd className="text-xl font-bold text-[#142B55]">{data.patients.total}</dd></div>
            <div><dt className="text-[#64748B]">New This Month</dt><dd className="text-xl font-bold text-[#1677F2]">{data.patients.newThisMonth}</dd></div>
            <div><dt className="text-[#64748B]">Daily Visits</dt><dd className="text-xl font-bold text-[#142B55]">{data.patients.dailyVisits}</dd></div>
            <div><dt className="text-[#64748B]">Monthly Visits</dt><dd className="text-xl font-bold text-[#142B55]">{data.patients.monthlyVisits}</dd></div>
          </dl>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
          <h2 className="text-base font-bold text-[#142B55]">Appointment Reports</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-[#64748B]">Total</dt><dd className="text-xl font-bold text-[#142B55]">{data.appointments.total}</dd></div>
            <div><dt className="text-[#64748B]">Completed</dt><dd className="text-xl font-bold text-[#10B981]">{data.appointments.completed}</dd></div>
            <div><dt className="text-[#64748B]">Waiting</dt><dd className="text-xl font-bold text-[#F59E0B]">{data.appointments.waiting}</dd></div>
            <div><dt className="text-[#64748B]">Cancelled</dt><dd className="text-xl font-bold text-[#EF4444]">{data.appointments.cancelled}</dd></div>
          </dl>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
          <h2 className="text-base font-bold text-[#142B55]">Financial Reports (ETB)</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-[#64748B]">Daily Revenue</dt><dd className="text-xl font-bold text-[#10B981]">{formatETB(data.financial.dailyRevenue)}</dd></div>
            <div><dt className="text-[#64748B]">Weekly Revenue</dt><dd className="text-xl font-bold text-[#142B55]">{formatETB(data.financial.weeklyRevenue)}</dd></div>
            <div><dt className="text-[#64748B]">Monthly Revenue</dt><dd className="text-xl font-bold text-[#1677F2]">{formatETB(data.financial.monthlyRevenue)}</dd></div>
            <div><dt className="text-[#64748B]">Outstanding</dt><dd className="text-xl font-bold text-[#EF4444]">{formatETB(data.financial.outstandingBalance)}</dd></div>
          </dl>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
          <h2 className="text-base font-bold text-[#142B55]">Laboratory & Doctors</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-[#64748B]">Total Lab Requests</dt><dd className="text-xl font-bold text-[#142B55]">{data.laboratory.total}</dd></div>
            <div><dt className="text-[#64748B]">Pending Tests</dt><dd className="text-xl font-bold text-[#F59E0B]">{data.laboratory.pending}</dd></div>
            <div><dt className="text-[#64748B]">Completed Tests</dt><dd className="text-xl font-bold text-[#10B981]">{data.laboratory.completed}</dd></div>
            <div><dt className="text-[#64748B]">Active Doctors</dt><dd className="text-xl font-bold text-[#1677F2]">{data.doctors.active} / {data.doctors.total}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}
