import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { billingApi } from '../../api/billing.api';
import { laboratoryApi } from '../../api/laboratory.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

const paymentSchema = z.object({
  amountMajor: z.coerce.number().positive('Amount must be greater than 0'),
  method: z.enum(['cash', 'bank_transfer', 'mobile_money']),
  transactionReference: z.string().optional(),
});

export function Invoices() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [highlightedInvoice, setHighlightedInvoice] = useState(null);
  const [selectedLabReq, setSelectedLabReq] = useState(null);
  const [labPrices, setLabPrices] = useState({});
  const [serverError, setServerError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => billingApi.listInvoices(),
    staleTime: STALE_TIME.FINANCIAL,
  });

  const { data: awaitingLabRequests } = useQuery({
    queryKey: ['lab-requests', 'unpriced'],
    queryFn: () => laboratoryApi.listRequests({ status: 'awaiting_payment' }),
    staleTime: STALE_TIME.LAB,
  });

  const unpricedLabRequests = (awaitingLabRequests || []).filter((r) => !r.invoice);

  const priceLabMutation = useMutation({
    mutationFn: laboratoryApi.priceRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lab-requests', 'unpriced'] });
      queryClient.invalidateQueries({ queryKey: ['cashier', 'lab-requests'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['cashier', 'invoices'] });
      setSelectedLabReq(null);
      setLabPrices({});
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Failed to submit lab prices');
    },
  });

  const payMutation = useMutation({
    mutationFn: billingApi.recordPayment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['cashier', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['cashier', 'payments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'financial-performance'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      setSelectedInvoice(null);
      reset();
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Payment failed');
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: 'cash' },
  });

  const openPayModal = (invoice) => {
    setServerError('');
    setSelectedInvoice(invoice);
    setValue('amountMajor', (invoice.totalAmount / 100).toFixed(2));
  };

  useEffect(() => {
    const invoiceId = searchParams.get('invoiceId');
    const items = data?.items || [];
    if (!invoiceId || isLoading || items.length === 0) return;

    const target = items.find((inv) => String(inv._id) === String(invoiceId));
    if (!target) return;

    setHighlightedInvoice(target);
    if (['unpaid', 'partially_paid'].includes(target.status)) {
      openPayModal(target);
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('invoiceId');
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, isLoading, data, setSearchParams]);

  const columns = [
    { key: 'invoiceNumber', label: 'Invoice #' },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientNumber})` : '-',
    },
    {
      key: 'sourceType',
      label: 'Source',
      render: (row) => <span className="capitalize">{row.sourceType.replace('_', ' ')}</span>,
    },
    {
      key: 'totalAmount',
      label: 'Total',
      render: (row) => (row.totalAmount / 100).toFixed(2),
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
        ['unpaid', 'partially_paid'].includes(row.status) ? (
          <button
            onClick={() => openPayModal(row)}
            className="text-xs font-medium text-teal-600 hover:text-teal-800"
          >
            Collect Payment
          </button>
        ) : null,
    },
  ];

  const openLabPricingModal = (req) => {
    setServerError('');
    const initial = {};
    req.tests.forEach((t) => {
      initial[t.labTest] = '';
    });
    setLabPrices(initial);
    setSelectedLabReq(req);
  };

  const labTotalMajor = selectedLabReq
    ? selectedLabReq.tests.reduce((sum, t) => sum + (Number(labPrices[t.labTest]) || 0), 0)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Invoices & Lab Pricing</h1>
        <p className="text-sm text-slate-500">
          Price pending laboratory requests and collect payments for appointments, lab tests, and pharmacy
        </p>
      </div>

      {unpricedLabRequests.length > 0 && (
        <div className="space-y-3 rounded-xl bg-amber-50/60 p-4 ring-1 ring-amber-200">
          <h2 className="text-sm font-semibold text-amber-900">
            Pending Lab Requests Awaiting Pricing ({unpricedLabRequests.length})
          </h2>
          <div className="space-y-2">
            {unpricedLabRequests.map((req) => (
              <div
                key={req._id}
                className="flex items-center justify-between rounded-lg bg-white px-4 py-3 text-sm ring-1 ring-amber-200"
              >
                <div>
                  <span className="font-medium text-slate-900">
                    {req.patient?.firstName} {req.patient?.lastName} ({req.patient?.patientNumber})
                  </span>
                  <span className="ml-2 text-slate-500">
                    — {req.tests.map((t) => t.testName).join(', ')}
                  </span>
                </div>
                <button
                  onClick={() => openLabPricingModal(req)}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
                >
                  Enter Prices
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {highlightedInvoice && (
        <div className="flex items-center justify-between rounded-xl bg-blue-50 px-4 py-3 text-sm text-[#142B55] ring-1 ring-blue-200">
          <span>
            Opened from notification: <strong className="font-mono">{highlightedInvoice.invoiceNumber}</strong>{' '}
            — {highlightedInvoice.patient ? `${highlightedInvoice.patient.firstName} ${highlightedInvoice.patient.lastName}` : 'Patient'}{' '}
            ({(highlightedInvoice.totalAmount / 100).toFixed(2)} ETB, {highlightedInvoice.status})
          </span>
          <button
            type="button"
            onClick={() => setHighlightedInvoice(null)}
            className="text-xs font-semibold text-[#1677F2] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <DataTable columns={columns} data={data?.items} isLoading={isLoading} />

      <Modal
        isOpen={Boolean(selectedLabReq)}
        onClose={() => setSelectedLabReq(null)}
        title="Enter Laboratory Test Prices (ETB)"
      >
        {selectedLabReq && (
          <div className="space-y-4">
            {serverError && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
            )}
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <span className="text-slate-500">Patient:</span>{' '}
              <span className="font-medium text-slate-900">
                {selectedLabReq.patient?.firstName} {selectedLabReq.patient?.lastName} (
                {selectedLabReq.patient?.patientNumber})
              </span>
            </div>
            <div className="space-y-2">
              {selectedLabReq.tests.map((t) => (
                <div key={t.labTest} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-800">{t.testName}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Price (ETB)"
                    value={labPrices[t.labTest] ?? ''}
                    onChange={(e) =>
                      setLabPrices((prev) => ({ ...prev, [t.labTest]: e.target.value }))
                    }
                    className="w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-sm font-semibold">
              <span>Total</span>
              <span className="text-teal-700">{labTotalMajor.toFixed(2)} ETB</span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedLabReq(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  priceLabMutation.isPending ||
                  selectedLabReq.tests.some(
                    (t) => labPrices[t.labTest] === '' || Number(labPrices[t.labTest]) < 0
                  )
                }
                onClick={() => {
                  const prices = selectedLabReq.tests.map((t) => ({
                    labTestId: t.labTest,
                    unitPrice: Math.round(Number(labPrices[t.labTest]) * 100),
                  }));
                  priceLabMutation.mutate({ id: selectedLabReq._id, prices });
                }}
                className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {priceLabMutation.isPending ? 'Generating Invoice...' : 'Submit Prices'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={`Collect Payment — ${selectedInvoice?.invoiceNumber || ''}`}
      >
        <form
          onSubmit={handleSubmit((vals) =>
            payMutation.mutate({
              invoiceId: selectedInvoice._id,
              amount: Math.round(vals.amountMajor * 100),
              method: vals.method,
              transactionReference: vals.transactionReference || undefined,
            })
          )}
          className="space-y-4"
        >
          {serverError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700">Amount</label>
            <input
              type="number"
              step="0.01"
              {...register('amountMajor')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.amountMajor && (
              <p className="mt-1 text-xs text-red-600">{errors.amountMajor.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Payment Method</label>
            <select
              {...register('method')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="mobile_money">Mobile Money</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Transaction Reference (optional)
            </label>
            <input
              {...register('transactionReference')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSelectedInvoice(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={payMutation.isPending}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {payMutation.isPending ? 'Processing...' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
