import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { doctorsApi } from '../../api/doctors.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { usersApi } from '../../api/users.api';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

const createDoctorSchema = z.object({
  userId: z.string().min(1, 'Select a doctor user'),
  specialization: z.string().min(2, 'Specialization is required'),
  department: z.string().min(2, 'Department is required'),
  consultationFeeMajor: z.coerce.number().min(0, 'Fee must be 0 or greater'),
});

export function DoctorManagement() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [serverError, setServerError] = useState('');

  const { data: doctorsData, isLoading } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => doctorsApi.list(),
    staleTime: STALE_TIME.DOCTORS,
  });

  const { data: doctorUsersData } = useQuery({
    queryKey: ['users', 'doctor-role'],
    queryFn: () => usersApi.list({ role: 'doctor', isActive: true, limit: 100 }),
    enabled: isModalOpen,
    staleTime: STALE_TIME.DOCTORS,
  });

  const createMutation = useMutation({
    mutationFn: (vals) =>
      doctorsApi.create({
        userId: vals.userId,
        specialization: vals.specialization,
        department: vals.department,
        consultationFee: Math.round(vals.consultationFeeMajor * 100),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      setIsModalOpen(false);
      reset();
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Failed to create doctor profile');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }) => doctorsApi.update({ id, isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createDoctorSchema),
  });

  const columns = [
    {
      key: 'name',
      label: 'Doctor Name',
      render: (row) => row.user?.fullName || '-',
    },
    { key: 'specialization', label: 'Specialization' },
    { key: 'department', label: 'Department' },
    {
      key: 'consultationFee',
      label: 'Consultation Fee',
      render: (row) => `${(row.consultationFee / 100).toFixed(2)}`,
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <button
          onClick={() => toggleActiveMutation.mutate({ id: row._id, isActive: !row.isActive })}
          className="text-xs font-medium text-teal-600 hover:text-teal-800"
        >
          {row.isActive ? 'Deactivate' : 'Activate'}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Doctor Profiles</h1>
          <p className="text-sm text-slate-500">Manage doctor specializations and consultation fees</p>
        </div>
        <button
          onClick={() => {
            setServerError('');
            setIsModalOpen(true);
          }}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          Add Doctor Profile
        </button>
      </div>

      <DataTable columns={columns} data={doctorsData?.items} isLoading={isLoading} />

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create Doctor Profile">
        <form
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
        >
          {serverError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700">Doctor User Account</label>
            <select
              {...register('userId')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select a user...</option>
              {doctorUsersData?.items?.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.fullName} ({u.email})
                </option>
              ))}
            </select>
            {errors.userId && <p className="mt-1 text-xs text-red-600">{errors.userId.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Specialization</label>
            <input
              {...register('specialization')}
              placeholder="e.g. General Medicine"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.specialization && (
              <p className="mt-1 text-xs text-red-600">{errors.specialization.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Department</label>
            <input
              {...register('department')}
              placeholder="e.g. Outpatient"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.department && (
              <p className="mt-1 text-xs text-red-600">{errors.department.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Consultation Fee</label>
            <input
              type="number"
              step="0.01"
              {...register('consultationFeeMajor')}
              placeholder="e.g. 300.00"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.consultationFeeMajor && (
              <p className="mt-1 text-xs text-red-600">{errors.consultationFeeMajor.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
