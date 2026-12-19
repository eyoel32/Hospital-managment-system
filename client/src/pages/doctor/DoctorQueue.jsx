import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { appointmentsApi } from '../../api/appointments.api';
import { consultationsApi } from '../../api/consultations.api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorQueue() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: queue, isLoading } = useQuery({
    queryKey: ['doctor', 'queue'],
    queryFn: () => appointmentsApi.getQueue(),
  });

  const { data: awaitingReview, isLoading: isLoadingReview } = useQuery({
    queryKey: ['doctor', 'awaiting-review'],
    queryFn: consultationsApi.getAwaitingReview,
  });

  const startMutation = useMutation({
    mutationFn: consultationsApi.start,
    onSuccess: (consultation) => {
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
      navigate(`/doctor/consultations/${consultation._id}`);
    },
  });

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
            onClick={() => startMutation.mutate(row._id)}
            disabled={startMutation.isPending}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
          >
            Start Consultation
          </button>
        ) : row.status === 'in_consultation' ? (
          <button
            onClick={() => startMutation.mutate(row._id)}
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
          onClick={() => navigate(`/doctor/consultations/${row._id}`)}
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
        <DataTable
          columns={columns}
          data={queue}
          isLoading={isLoading}
          emptyMessage="No patients in your waiting queue."
        />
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
