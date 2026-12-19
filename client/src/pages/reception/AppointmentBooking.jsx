import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { appointmentsApi } from '../../api/appointments.api';
import { patientsApi } from '../../api/patients.api';
import { doctorsApi } from '../../api/doctors.api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';

const bookSchema = z.object({
  patientId: z.string().min(1, 'Select a patient'),
  doctorId: z.string().min(1, 'Select a doctor'),
  appointmentDate: z.string().min(1, 'Select a date'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  reason: z.string().min(2, 'Reason is required'),
  consultationPriceMajor: z.coerce.number().positive('Consultation price must be greater than 0'),
});

export function AppointmentBooking() {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');

  const { data: patientsData } = useQuery({
    queryKey: ['patients', 'all'],
    queryFn: () => patientsApi.list({ limit: 100 }),
  });

  const { data: doctorsData } = useQuery({
    queryKey: ['doctors', 'active'],
    queryFn: () => doctorsApi.list({ isActive: true, limit: 100 }),
  });

  const { data: appointmentsData, isLoading } = useQuery({
    queryKey: ['appointments'],
    queryFn: () => appointmentsApi.list(),
  });

  const bookMutation = useMutation({
    mutationFn: appointmentsApi.book,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      reset();
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Booking failed');
    },
  });

  const checkInMutation = useMutation({
    mutationFn: appointmentsApi.checkIn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['appointments'] }),
  });

  const cancelMutation = useMutation({
    mutationFn: appointmentsApi.cancel,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['appointments'] }),
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bookSchema),
    defaultValues: {
      appointmentDate: new Date().toISOString().slice(0, 10),
      startTime: '09:00',
      endTime: '09:30',
    },
  });

  const selectedDoctorId = watch('doctorId');
  const selectedDoctor = doctorsData?.items?.find((d) => d._id === selectedDoctorId);

  const columns = [
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})` : '-',
    },
    {
      key: 'doctor',
      label: 'Doctor',
      render: (row) => row.doctor?.user?.fullName || '-',
    },
    {
      key: 'date',
      label: 'Date & Time',
      render: (row) =>
        `${new Date(row.appointmentDate).toLocaleDateString()} ${row.startTime}-${row.endTime}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          {row.status === 'confirmed' && (
            <button
              onClick={() => checkInMutation.mutate(row._id)}
              className="text-xs font-medium text-teal-600 hover:text-teal-800"
            >
              Check In
            </button>
          )}
          {['pending_payment', 'confirmed'].includes(row.status) && (
            <button
              onClick={() => cancelMutation.mutate(row._id)}
              className="text-xs font-medium text-red-600 hover:text-red-800"
            >
              Cancel
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Appointment Booking</h1>
        <p className="text-sm text-slate-500">Schedule appointments and check in confirmed patients</p>
      </div>


      <DataTable columns={columns} data={appointmentsData?.items} isLoading={isLoading} />
    </div>
  );
}
