import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';

export function DepartmentPerformance({ selectedDate }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'department-overview', selectedDate],
    queryFn: () => adminApi.getDepartmentOverview(selectedDate),
    staleTime: 30 * 1000,
  });

  const receptionCount = data?.reception?.registeredToday ?? 0;
  const doctorCount =
    (data?.doctor?.waiting ?? 0) +
    (data?.doctor?.inConsultation ?? 0) +
    (data?.doctor?.completedToday ?? 0);
  const labCount =
    (data?.laboratory?.awaitingPayment ?? 0) +
    (data?.laboratory?.paidAwaitingProcessing ?? 0) +
    (data?.laboratory?.processing ?? 0) +
    (data?.laboratory?.resultEntered ?? 0) +
    (data?.laboratory?.verified ?? 0) +
    (data?.laboratory?.released ?? 0);
  const pharmacyCount =
    (data?.pharmacy?.incoming ?? 0) +
    (data?.pharmacy?.awaitingPayment ?? 0) +
    (data?.pharmacy?.paidAwaitingDispensing ?? 0) +
    (data?.pharmacy?.completedDispensings ?? 0);

  const departments = [
    { name: 'Reception', count: receptionCount, color: 'bg-[#1677F2]' },
    { name: 'Doctors', count: doctorCount, color: 'bg-[#10B981]' },
    { name: 'Laboratory', count: labCount, color: 'bg-[#8B5CF6]' },
    { name: 'Pharmacy', count: pharmacyCount, color: 'bg-[#F59E0B]' },
  ];

  const totalActivity = departments.reduce((sum, d) => sum + d.count, 0);

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <h2 className="text-base font-bold text-[#142B55]">Top Departments</h2>
      <p className="text-xs text-[#64748B]">Activity distribution across clinic units</p>

      {isLoading ? (
        <div className="mt-5 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <p className="mt-5 text-xs text-[#EF4444]">Unable to load department activity.</p>
      ) : (
        <div className="mt-5 space-y-4">
          {departments.map((dept) => {
            const percentage =
              totalActivity > 0 ? Math.round((dept.count / totalActivity) * 100) : 0;
            return (
              <div key={dept.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#142B55]">{dept.name}</span>
                  <span className="text-[#64748B]">
                    {dept.count} ({percentage}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F4F7FD]">
                  <div
                    className={`h-full rounded-full ${dept.color}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
