
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar } from 'lucide-react';
import { appointmentsApi } from '../../api/appointments.api';

export function AdminAppointments() {
  const [status, setStatus] = useState('');

  const { data: appointments = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'appointments', status],
    queryFn: async () => {
      const response = await appointmentsApi.list(
        status ? { status } : {}
      );

      const items = response?.data?.data?.items;

      return Array.isArray(items) ? items : [];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#142B55]">
            Appointment Management
          </h1>
          <p className="text-sm text-[#64748B]">
            Monitor clinic appointments, statuses, and schedules
          </p>
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-[#142B55] focus:border-[#1677F2] focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="pending_payment">Pending Payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="waiting">Waiting</option>
          <option value="in_consultation">In Consultation</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            Loading appointments...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">
            Failed to load appointments.
          </div>
        ) : appointments.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Calendar className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">
              No appointments found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Doctor</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {appointments.map((a) => (
                  <tr key={a._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 font-medium text-[#142B55]">
                      {a.patient
                        ? `${a.patient.firstName} ${a.patient.lastName}`
                        : '—'}
                    </td>

                    <td className="px-5 py-3.5 text-[#64748B]">
                      {a.doctor?.fullName || '—'}
                    </td>

                    <td className="px-5 py-3.5 text-[#64748B]">
                      {a.appointmentDate
                        ? new Date(a.appointmentDate).toLocaleDateString()
                        : '—'}
                    </td>

                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#1677F2]">
                        {a.status?.replace('_', ' ')}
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
