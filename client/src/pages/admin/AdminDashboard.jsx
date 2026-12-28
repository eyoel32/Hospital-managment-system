import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, CalendarCheck, Stethoscope, Banknote, AlertCircle } from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { getAddisToday } from '../../utils/date';
import { formatETB } from '../../utils/currency';
import { StatCard } from '../../components/common/StatCard';
import { DashboardHeader } from '../../components/admin/DashboardHeader';
import { ClinicOverviewChart } from '../../components/admin/ClinicOverviewChart';
import { PatientFlowChart } from '../../components/admin/PatientFlowChart';
import { RecentActivities } from '../../components/admin/RecentActivities';
import { DepartmentPerformance } from '../../components/admin/DepartmentPerformance';
import { QuickActions } from '../../components/admin/QuickActions';
import { FinancialPerformance } from '../../components/admin/FinancialPerformance';
import { DepartmentOverview } from '../../components/admin/DepartmentOverview';
import { AdministrativeAttention } from '../../components/admin/AdministrativeAttention';
import { RecentHospitalActivity } from '../../components/admin/RecentHospitalActivity';

export function AdminDashboard() {
  const [selectedDate, setSelectedDate] = useState(() => getAddisToday());

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard', 'admin', selectedDate],
    queryFn: () => dashboardApi.getStats(selectedDate),
    refetchInterval: 2 * 60 * 1000,
    staleTime: 30 * 1000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-14 w-72 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white p-5 shadow-xs" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl bg-white lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl bg-white p-10 text-center shadow-xs ring-1 ring-slate-200">
        <AlertCircle className="h-10 w-10 text-[#EF4444]" />
        <h2 className="mt-3 text-base font-bold text-[#142B55]">Failed to load dashboard</h2>
        <p className="mt-1 text-sm text-[#64748B]">
          {error?.response?.data?.message || 'Unable to fetch clinic statistics. Please try again.'}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 rounded-xl bg-[#1677F2] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  const patientsToday = data?.patientsToday ?? 0;
  const appointmentsToday = data?.appointmentsToday ?? 0;
  const totalDoctors = data?.totalDoctors ?? 0;
  const todaysRevenueMinor = data?.todaysRevenue ?? 0;

  return (
    <div className="space-y-6">
      <DashboardHeader selectedDate={selectedDate} onDateChange={setSelectedDate} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today's Patients"
          value={patientsToday}
          icon={Users}
          subtext={`registered on ${selectedDate}`}
          accent="blue"
        />
        <StatCard
          label="Appointments Today"
          value={appointmentsToday}
          icon={CalendarCheck}
          subtext={`scheduled on ${selectedDate}`}
          accent="purple"
        />
        <StatCard
          label="Total Doctors"
          value={totalDoctors}
          icon={Stethoscope}
          subtext="active physicians"
          accent="emerald"
        />
        <StatCard
          label="Today's Revenue"
          value={formatETB(todaysRevenueMinor)}
          icon={Banknote}
          subtext={`successful payments • ${selectedDate}`}
          accent="amber"
        />
      </div>

      <FinancialPerformance selectedDate={selectedDate} />

      <DepartmentOverview selectedDate={selectedDate} />

      <AdministrativeAttention />

      <RecentHospitalActivity />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ClinicOverviewChart selectedDate={selectedDate} />
        </div>
        <div>
          <PatientFlowChart selectedDate={selectedDate} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <RecentActivities />
        <DepartmentPerformance selectedDate={selectedDate} />
        <QuickActions />
      </div>
    </div>
  );
}
