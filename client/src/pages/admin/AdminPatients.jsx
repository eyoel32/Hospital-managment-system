
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { patientsApi } from '../../api/patients.api';
import { useDebounce } from '../../hooks/useDebounce';
import { STALE_TIME } from '../../utils/queryPolicies';

export function AdminPatients() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300).trim();

  const { data: patients = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'patients', debouncedSearch],
    staleTime: STALE_TIME.PATIENTS,
    queryFn: async () => {
      const response = await patientsApi.list(debouncedSearch ? { search: debouncedSearch } : {});

      // Extract the actual patients array from the API response.
      const items = response?.data?.data?.items;

      return Array.isArray(items) ? items : [];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#142B55]">
            Patient Management
          </h1>
          <p className="text-sm text-[#64748B]">
            View registered patients, contact details, and records
          </p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, or ID..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-[#142B55] focus:border-[#1677F2] focus:outline-none sm:w-72"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            Loading patients...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">
            Failed to load patients.
          </div>
        ) : patients.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">
              No patients found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Patient ID</th>
                  <th className="px-5 py-3">Full Name</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Gender</th>
                  <th className="px-5 py-3">Registered</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1677F2]">
                      {p.patientNumber || p._id.slice(-6)}
                    </td>

                    <td className="px-5 py-3.5 font-medium text-[#142B55]">
                      {p.firstName} {p.lastName}
                    </td>

                    <td className="px-5 py-3.5 text-[#64748B]">
                      {p.phone || '—'}
                    </td>

                    <td className="px-5 py-3.5 capitalize text-[#64748B]">
                      {p.gender || '—'}
                    </td>

                    <td className="px-5 py-3.5 text-[#64748B]">
                      {p.createdAt
                        ? new Date(p.createdAt).toLocaleDateString()
                        : '—'}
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
