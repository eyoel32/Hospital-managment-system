import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { laboratoryApi } from '../../api/laboratory.api';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

export function LabRequests() {
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [resultsState, setResultsState] = useState({});
  const [actionError, setActionError] = useState('');

  const { data: requests, isLoading } = useQuery({
    queryKey: ['lab-requests'],
    queryFn: () => laboratoryApi.listRequests(),
  });

  const enterMutation = useMutation({
    mutationFn: laboratoryApi.enterResults,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
      setSelectedRequest(null);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: laboratoryApi.verifyResults,
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => {
      setActionError(err?.response?.data?.message || 'Failed to verify results.');
    },
  });

  const releaseMutation = useMutation({
    mutationFn: laboratoryApi.releaseResults,
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['lab-requests'] });
    },
    onError: (err) => {
      setActionError(err?.response?.data?.message || 'Failed to release results.');
    },
  });

  const openResultsModal = (req) => {
    const initial = {};
    req.tests.forEach((t) => {
      initial[t.labTest] = {
        result: t.result || '',
        unit: t.unit || '',
        referenceRange: t.referenceRange || '',
      };
    });
    setResultsState(initial);
    setSelectedRequest(req);
  };

  const columns = [
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})` : '-',
    },
    {
      key: 'tests',
      label: 'Tests',
      render: (row) => row.tests.map((t) => t.testName).join(', '),
    },
    {
      key: 'paymentStatus',
      label: 'Payment',
      render: (row) => <StatusBadge status={row.paymentStatus} />,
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
          {['paid', 'processing', 'result_entered'].includes(row.status) && (
            <button
              onClick={() => openResultsModal(row)}
              className="text-xs font-medium text-teal-600 hover:text-teal-800"
            >
              Enter Results
            </button>
          )}
          {row.status === 'result_entered' && (
            <button
              onClick={() => verifyMutation.mutate(row._id)}
              className="text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              Verify
            </button>
          )}
          {row.status === 'verified' && (
            <button
              onClick={() => releaseMutation.mutate(row._id)}
              className="text-xs font-medium text-emerald-600 hover:text-emerald-800"
            >
              Release
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laboratory Requests</h1>
        <p className="text-sm text-slate-500">Process paid lab requests, verify, and release results</p>
      </div>

      {actionError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="ml-4 text-xs font-semibold underline hover:text-red-900"
          >
            Dismiss
          </button>
        </div>
      )}

      <DataTable columns={columns} data={requests} isLoading={isLoading} />

      <Modal
        isOpen={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title="Enter Laboratory Results"
      >
        <div className="space-y-4">
          {selectedRequest?.tests.map((t) => (
            <div key={t.labTest} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <p className="text-sm font-semibold text-slate-800">{t.testName}</p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  placeholder="Result"
                  value={resultsState[t.labTest]?.result || ''}
                  onChange={(e) =>
                    setResultsState((prev) => ({
                      ...prev,
                      [t.labTest]: { ...prev[t.labTest], result: e.target.value },
                    }))
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-sm"
                />
                <input
                  placeholder="Unit"
                  value={resultsState[t.labTest]?.unit || ''}
                  onChange={(e) =>
                    setResultsState((prev) => ({
                      ...prev,
                      [t.labTest]: { ...prev[t.labTest], unit: e.target.value },
                    }))
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-sm"
                />
                <input
                  placeholder="Ref. Range"
                  value={resultsState[t.labTest]?.referenceRange || ''}
                  onChange={(e) =>
                    setResultsState((prev) => ({
                      ...prev,
                      [t.labTest]: { ...prev[t.labTest], referenceRange: e.target.value },
                    }))
                  }
                  className="rounded border border-slate-300 px-2 py-1 text-sm"
                />
              </div>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSelectedRequest(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const results = Object.entries(resultsState).map(([labTestId, vals]) => ({
                  labTestId,
                  ...vals,
                }));
                enterMutation.mutate({ id: selectedRequest._id, results });
              }}
              disabled={enterMutation.isPending}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              Submit Results
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
