import { useQuery } from '@tanstack/react-query';
import { FileClock } from 'lucide-react';
import { adminApi } from '../../api/admin.api';

export function AdminAuditLogs() {
  const { data: logs = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => adminApi.getAuditLogs({ limit: 50 }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Audit Logs</h1>
        <p className="text-sm text-[#64748B]">Immutable record of administrative and system actions</p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading audit logs...</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">Failed to load audit logs.</div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <FileClock className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">No audit logs recorded yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 text-xs text-[#64748B]">
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#142B55]">
                      {log.actor?.fullName || 'System'}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1677F2]">
                      {log.action}
                    </td>
                    <td className="px-5 py-3.5 text-[#64748B]">{log.resource}</td>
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
