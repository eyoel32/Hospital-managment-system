import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { patientsApi } from '../../api/patients.api';
import { useDebounce } from '../../hooks/useDebounce';
import { STALE_TIME } from '../../utils/queryPolicies';
import { DataTable } from '../../components/common/DataTable';

export function PatientList() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300).trim();

  const { data, isLoading } = useQuery({
    queryKey: ['patients', debouncedSearch],
    queryFn: () => patientsApi.list({ search: debouncedSearch || undefined }),
    staleTime: STALE_TIME.PATIENTS,
  });

  const columns = [
    { key: 'patientNumber', label: 'Patient #' },
    {
      key: 'name',
      label: 'Full Name',
      render: (row) => `${row.firstName} ${row.lastName}`,
    },
    {
      key: 'gender',
      label: 'Gender',
      render: (row) => <span className="capitalize">{row.gender}</span>,
    },
    {
      key: 'dateOfBirth',
      label: 'DOB',
      render: (row) => new Date(row.dateOfBirth).toLocaleDateString(),
    },
    { key: 'phone', label: 'Phone' },
    { key: 'address', label: 'Address' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patients</h1>
          <p className="text-sm text-slate-500">Search and view registered patients</p>
        </div>
        <Link
          to="/reception/register"
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          Register Patient
        </Link>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by patient #, name, or phone..."
        className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
      />

      <DataTable columns={columns} data={data?.items} isLoading={isLoading} />
    </div>
  );
}
