import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { pharmacyApi } from '../../api/pharmacy.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';

export function MedicineInventory() {
  const queryClient = useQueryClient();
  const [medModal, setMedModal] = useState(false);
  const [batchMed, setBatchMed] = useState(null);

  const { data: medicines, isLoading } = useQuery({
    queryKey: ['medicines'],
    queryFn: pharmacyApi.listMedicines,
    staleTime: STALE_TIME.DOCTORS,
  });

  const medForm = useForm();
  const batchForm = useForm();

  const createMedMutation = useMutation({
    mutationFn: (vals) =>
      pharmacyApi.createMedicine({
        ...vals,
        unitPrice: Math.round(Number(vals.unitPriceMajor) * 100),
        reorderLevel: Number(vals.reorderLevel || 10),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicines'] });
      setMedModal(false);
      medForm.reset();
    },
  });

  const addBatchMutation = useMutation({
    mutationFn: (vals) =>
      pharmacyApi.addBatch({
        medicineId: batchMed._id,
        batchNumber: vals.batchNumber,
        quantity: Number(vals.quantity),
        purchasePrice: Math.round(Number(vals.purchasePriceMajor) * 100),
        sellingPrice: Math.round(Number(vals.sellingPriceMajor) * 100),
        expiryDate: vals.expiryDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medicines'] });
      setBatchMed(null);
      batchForm.reset();
    },
  });

  const columns = [
    { key: 'name', label: 'Medicine' },
    { key: 'genericName', label: 'Generic' },
    { key: 'strength', label: 'Strength' },
    { key: 'dosageForm', label: 'Form' },
    {
      key: 'unitPrice',
      label: 'Unit Price',
      render: (row) => (row.unitPrice / 100).toFixed(2),
    },
    { key: 'availableStock', label: 'Available Stock' },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <button
          onClick={() => setBatchMed(row)}
          className="text-xs font-medium text-teal-600 hover:text-teal-800"
        >
          Add Batch
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Medicine Inventory</h1>
          <p className="text-sm text-slate-500">Manage medicines and non-expired stock batches</p>
        </div>
        <button
          onClick={() => setMedModal(true)}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          Add Medicine
        </button>
      </div>

      <DataTable columns={columns} data={medicines} isLoading={isLoading} />

      <Modal isOpen={medModal} onClose={() => setMedModal(false)} title="Add Medicine">
        <form
          onSubmit={medForm.handleSubmit((vals) => createMedMutation.mutate(vals))}
          className="space-y-3"
        >
          <input
            {...medForm.register('name', { required: true })}
            placeholder="Brand Name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            {...medForm.register('genericName', { required: true })}
            placeholder="Generic Name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              {...medForm.register('strength', { required: true })}
              placeholder="Strength (e.g. 500mg)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              {...medForm.register('dosageForm', { required: true })}
              placeholder="Form (e.g. Tablet)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="number"
            step="0.01"
            {...medForm.register('unitPriceMajor', { required: true })}
            placeholder="Unit Price"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMedModal(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(batchMed)}
        onClose={() => setBatchMed(null)}
        title={`Add Stock Batch — ${batchMed?.name || ''}`}
      >
        <form
          onSubmit={batchForm.handleSubmit((vals) => addBatchMutation.mutate(vals))}
          className="space-y-3"
        >
          <input
            {...batchForm.register('batchNumber', { required: true })}
            placeholder="Batch Number"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            {...batchForm.register('quantity', { required: true })}
            placeholder="Quantity"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              {...batchForm.register('purchasePriceMajor', { required: true })}
              placeholder="Purchase Price"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              step="0.01"
              {...batchForm.register('sellingPriceMajor', { required: true })}
              placeholder="Selling Price"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="date"
            {...batchForm.register('expiryDate', { required: true })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBatchMed(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white"
            >
              Add Batch
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
