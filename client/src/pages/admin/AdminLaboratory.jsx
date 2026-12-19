import { useQuery } from '@tanstack/react-query';
import { FlaskConical } from 'lucide-react';
import { laboratoryApi } from '../../api/laboratory.api';

export function AdminLaboratory() {
  const { data: requests = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'lab-requests'],
    queryFn: () => laboratoryApi.listRequests(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Laboratory Monitoring</h1>
        <p className="text-sm text-[#64748B]">Supervise laboratory requests and processing statuses</p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading laboratory requests...</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">Failed to load laboratory requests.</div>
        ) : requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <FlaskConical className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">No laboratory requests found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Request ID</th>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Requested</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1677F2]">
                      {r.requestNumber || r._id.slice(-6)}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#142B55]">
                      {r.patient ? `${r.patient.firstName} ${r.patient.lastName}` : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#8B5CF6]">
                        {r.status?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B]">
                      {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—'}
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
