import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, List, Search } from 'lucide-react';
import { appointmentsApi } from '../../api/appointments.api';
import { consultationsApi } from '../../api/consultations.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorQueue() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table');

  const { data: queue, isLoading } = useQuery({
    queryKey: ['doctor', 'queue'],
    queryFn: () => appointmentsApi.getQueue(),
    staleTime: STALE_TIME.QUEUE,
  });

  const { data: awaitingReview, isLoading: isLoadingReview } = useQuery({
    queryKey: ['doctor', 'awaiting-review'],
    queryFn: consultationsApi.getAwaitingReview,
    staleTime: STALE_TIME.QUEUE,
  });

  const startMutation = useMutation({
    mutationFn: consultationsApi.start,
    onSuccess: (consultation) => {
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'doctor'] });
      navigate(`/doctor/consultations/${consultation._id}`);
    },
  });

  const filteredQueue = useMemo(() => {
    const list = Array.isArray(queue) ? queue : [];
    const q = search.trim().toLowerCase();
    return list.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (q) {
        const name = row.patient
          ? `${row.patient.firstName || ''} ${row.patient.lastName || ''}`.toLowerCase()
          : '';
        const mrn = (row.patient?.patientNumber || '').toLowerCase();
        const phone = (row.patient?.phone || '').toLowerCase();
        if (!name.includes(q) && !mrn.includes(q) && !phone.includes(q)) return false;
      }
      return true;
    });
  }, [queue, statusFilter, search]);

  const columns = [
    {
      key: 'bookedAt',
      label: 'Booked At',
      render: (row) => new Date(row.bookedAt).toLocaleString(),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient
          ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})`
          : '-',
    },
    { key: 'reason', label: 'Reason' },
    {
      key: 'time',
      label: 'Slot',
      render: (row) => `${row.startTime} - ${row.endTime}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) =>
        row.status === 'waiting' ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              startMutation.mutate(row._id);
            }}
            disabled={startMutation.isPending}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
          >
            Start Consultation
          </button>
        ) : row.status === 'in_consultation' ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              startMutation.mutate(row._id);
            }}
            className="text-xs font-medium text-teal-600 hover:text-teal-800"
          >
            Resume
          </button>
        ) : (
          <span className="text-xs text-slate-400">Awaiting Check-in</span>
        ),
    },
  ];

  const reviewColumns = [
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient
          ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})`
          : '-',
    },
    {
      key: 'appointment',
      label: 'Appointment',
      render: (row) =>
        row.appointment
          ? `${new Date(row.appointment.appointmentDate).toLocaleDateString()} ${row.appointment.startTime}`
          : '-',
    },
    {
      key: 'status',
      label: 'Consultation Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'labResultStatus',
      label: 'Lab Result Status',
      render: (row) => <StatusBadge status={row.labResultStatus || 'released'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/doctor/consultations/${row._id}`);
          }}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
        >
          Resume Consultation
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Normal Waiting Queue</h1>
          <p className="text-sm text-slate-500">
            Confirmed and checked-in patients ordered by original booking time
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'All' },
              { id: 'waiting', label: 'Waiting' },
              { id: 'in_consultation', label: 'In Consultation' },
              { id: 'completed', label: 'Completed' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[#1677F2] text-white'
                    : 'bg-white text-[#64748B] ring-1 ring-slate-200 hover:text-[#142B55]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, MRN, or phone..."
              className="w-60 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
            />
          </div>
          <div className="flex overflow-hidden rounded-xl ring-1 ring-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-2 ${viewMode === 'table' ? 'bg-[#1677F2] text-white' : 'bg-white text-slate-500'}`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-2 ${viewMode === 'cards' ? 'bg-[#1677F2] text-white' : 'bg-white text-slate-500'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
        {viewMode === 'cards' ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading queue...</p>
            ) : filteredQueue.length === 0 ? (
              <p className="text-sm text-slate-500">No patients in your waiting queue.</p>
            ) : (
              filteredQueue.map((row) => (
                <div key={row._id} className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/70">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#142B55]">
                        {row.patient
                          ? `${row.patient.firstName} ${row.patient.lastName}`
                          : '-'}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {row.patient?.patientNumber} • {row.startTime} - {row.endTime}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                  <p className="mt-2 text-xs text-[#64748B]">{row.reason || 'No reason listed'}</p>
                  <div className="mt-3">{columns.find((c) => c.key === 'actions')?.render(row)}</div>
                </div>
              ))
            )}
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={filteredQueue}
            isLoading={isLoading}
            emptyMessage="No patients in your waiting queue."
          />
        )}
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Awaiting Doctor Review</h2>
          <p className="text-sm text-slate-500">
            Existing consultations with released laboratory results ready for final diagnosis
          </p>
        </div>
        <DataTable
          columns={reviewColumns}
          data={awaitingReview}
          isLoading={isLoadingReview}
          emptyMessage="No consultations awaiting lab result review."
        />
      </div>
    </div>
  );
}
