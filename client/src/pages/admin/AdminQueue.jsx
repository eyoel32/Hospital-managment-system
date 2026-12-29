import { useQuery } from '@tanstack/react-query';
import { ListOrdered } from 'lucide-react';
import { appointmentsApi } from '../../api/appointments.api';

export function AdminQueue() {
  const { data: queue = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'queue'],
    queryFn: () => appointmentsApi.getQueue(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Doctor Queue Monitoring</h1>
        <p className="text-sm text-[#64748B]">Supervise waiting patients and active consultations</p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading queue...</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">Failed to load queue.</div>
        ) : queue.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <ListOrdered className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">No patients currently in queue</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Queue #</th>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Assigned Doctor</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.map((q, idx) => (
                  <tr key={q._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1677F2]">
                      #{q.queueNumber || idx + 1}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#142B55]">
                      {q.patient ? `${q.patient.firstName} ${q.patient.lastName}` : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B]">
                      {q.doctor?.user?.fullName || q.doctor?.fullName || 'Not Assigned'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#F59E0B]">
                        {q.status?.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
