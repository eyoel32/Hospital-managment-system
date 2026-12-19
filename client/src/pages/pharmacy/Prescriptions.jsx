import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { pharmacyApi } from '../../api/pharmacy.api';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

export function Prescriptions() {
  const queryClient = useQueryClient();
  const [selectedRx, setSelectedRx] = useState(null);

  const { data: prescriptions, isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => pharmacyApi.listPrescriptions(),
  });

  const acceptMutation = useMutation({
    mutationFn: pharmacyApi.acceptPrescription,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    },
  });

  const dispenseMutation = useMutation({
    mutationFn: pharmacyApi.dispense,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      queryClient.invalidateQueries({ queryKey: ['medicines'] });
      queryClient.invalidateQueries({ queryKey: ['dispensings'] });
    },
  });

  const columns = [
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})` : '-',
    },
    {
      key: 'items',
      label: 'Medicines',
      render: (row) => row.items.map((i) => `${i.medicineName} x${i.quantity}`).join(', '),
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
          <button
            onClick={() => setSelectedRx(row)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            View
          </button>
          {row.status === 'sent_to_pharmacy' && (
            <button
              onClick={() => acceptMutation.mutate(row._id)}
              disabled={acceptMutation.isPending}
              className="text-xs font-medium text-teal-600 hover:text-teal-800"
            >
              Accept & Bill
            </button>
          )}
          {row.status === 'paid' && (
            <button
              onClick={() => dispenseMutation.mutate(row._id)}
              disabled={dispenseMutation.isPending}
              className="text-xs font-medium text-emerald-600 hover:text-emerald-800"
            >
              Dispense
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Prescriptions</h1>
        <p className="text-sm text-slate-500">Accept prescriptions, generate bills, and dispense paid orders</p>
      </div>
      <DataTable columns={columns} data={prescriptions} isLoading={isLoading} />

      <Modal
        isOpen={Boolean(selectedRx)}
        onClose={() => setSelectedRx(null)}
        title="Prescription Details"
      >
        {selectedRx && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3">
              <div>
                <span className="text-slate-500">Patient:</span>{' '}
                <span className="font-medium">
                  {selectedRx.patient?.firstName} {selectedRx.patient?.lastName} (
                  {selectedRx.patient?.patientNumber})
                </span>
              </div>
              <div>
                <span className="text-slate-500">Doctor:</span>{' '}
                <span className="font-medium">Dr. {selectedRx.doctor?.user?.fullName || '-'}</span>
              </div>
            </div>
            <div className="space-y-2">
              {selectedRx.items.map((item, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 p-3">
                  <p className="font-semibold text-slate-900">
                    {item.medicineName} — Qty: {item.quantity}
                  </p>
                  <p className="text-xs text-slate-600">
                    Dosage: {item.dosage} | Frequency: {item.frequency} | Duration: {item.duration}
                  </p>
                  {item.instructions && (
                    <p className="mt-1 text-xs text-slate-500">Instructions: {item.instructions}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
