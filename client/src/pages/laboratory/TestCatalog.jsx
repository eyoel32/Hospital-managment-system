import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { laboratoryApi } from '../../api/laboratory.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

const testSchema = z.object({
  name: z.string().min(2, 'Test name is required'),
  sampleType: z.string().min(2, 'Sample type is required'),
  description: z.string().optional(),
  priceMajor: z.coerce.number().min(0, 'Price must be 0 or greater'),
});

export function TestCatalog() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [serverError, setServerError] = useState('');

  const { data: tests, isLoading } = useQuery({
    queryKey: ['lab-tests'],
    queryFn: () => laboratoryApi.listTests(),
    staleTime: STALE_TIME.REFERENCE,
  });

  const createMutation = useMutation({
    mutationFn: (vals) =>
      laboratoryApi.createTest({
        name: vals.name,
        sampleType: vals.sampleType,
        description: vals.description,
        price: Math.round(vals.priceMajor * 100),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lab-tests'] });
      setIsModalOpen(false);
      reset();
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Failed to add test');
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(testSchema) });

  const columns = [
    { key: 'name', label: 'Test Name' },
    { key: 'sampleType', label: 'Sample Type' },
    { key: 'description', label: 'Description' },
    {
      key: 'price',
      label: 'Price',
      render: (row) => (row.price / 100).toFixed(2),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'active' : 'inactive'} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Laboratory Test Catalog</h1>
          <p className="text-sm text-slate-500">Available laboratory investigations and pricing</p>
        </div>
        <button
          onClick={() => {
            setServerError('');
            setIsModalOpen(true);
          }}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          Add Lab Test
        </button>
      </div>

      <DataTable columns={columns} data={tests} isLoading={isLoading} />

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Lab Test">
        <form onSubmit={handleSubmit((vals) => createMutation.mutate(vals))} className="space-y-4">
          {serverError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700">Test Name</label>
            <input
              {...register('name')}
              placeholder="e.g. CBC"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Sample Type</label>
            <input
              {...register('sampleType')}
              placeholder="e.g. Blood"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.sampleType && (
              <p className="mt-1 text-xs text-red-600">{errors.sampleType.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Description</label>
            <input
              {...register('description')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Price</label>
            <input
              type="number"
              step="0.01"
              {...register('priceMajor')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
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
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
