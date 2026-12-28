import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Inbox,
  PackageCheck,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { pharmacyApi } from '../../api/pharmacy.api';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

const TABS = [
  { id: 'incoming', label: 'Incoming Prescriptions', icon: Inbox },
  { id: 'review', label: 'Prescription Review', icon: ClipboardCheck },
  { id: 'cashier', label: 'Sent to Cashier', icon: Send },
  { id: 'paid', label: 'Paid Orders', icon: Clock },
  { id: 'completed', label: 'Completed Sales', icon: PackageCheck },
  { id: 'unavailable', label: 'Unavailable Medicines Reports', icon: AlertTriangle },
];

export function Prescriptions() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('incoming');
  const [search, setSearch] = useState('');
  const [selectedRx, setSelectedRx] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [reviewNotes, setReviewNotes] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const [completingId, setCompletingId] = useState(null);

  const { data: prescriptions = [], isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => pharmacyApi.listPrescriptions(),
  });

  const { data: unavailableReports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ['pharmacy', 'unavailable-reports'],
    queryFn: pharmacyApi.listUnavailableReports,
  });

  const { data: reviewDetails, isFetching: reviewLoading } = useQuery({
    queryKey: ['pharmacy', 'review', reviewingId],
    queryFn: () => pharmacyApi.getReviewDetails(reviewingId),
    enabled: Boolean(reviewingId),
  });

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const rxIdParam = searchParams.get('prescriptionId');
    if (!tabParam && !rxIdParam) return;

    if (tabParam && TABS.some((t) => t.id === tabParam)) {
      setActiveTab(tabParam);
    }
    if (rxIdParam) {
      setHighlightedId(rxIdParam);
    }

    const next = new URLSearchParams(searchParams);
    next.delete('tab');
    next.delete('prescriptionId');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  // Initialize blank manual review decisions — pharmacist MUST manually decide each item
  useEffect(() => {
    if (!reviewDetails?.reviewItems) return;
    const nextDrafts = {};
    for (const item of reviewDetails.reviewItems) {
      nextDrafts[item.index] = {
        index: item.index,
        availability: '', // must be explicitly selected: 'available' | 'unavailable'
        confirmedQuantity: item.quantity,
        unitPriceMajor: '', // pharmacist enters actual selling price (ETB)
        unavailabilityReason: '',
      };
    }
    setDrafts(nextDrafts);
    setReviewNotes(reviewDetails.reviewNotes || '');
  }, [reviewDetails]);

  const startReviewMutation = useMutation({
    mutationFn: pharmacyApi.startReview,
    onSuccess: (_data, rxId) => {
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      setReviewingId(rxId);
      setActiveTab('review');
      setFeedback(null);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Unable to start prescription review.',
      });
    },
  });

  const submitReviewMutation = useMutation({
    mutationFn: pharmacyApi.submitReview,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      queryClient.invalidateQueries({ queryKey: ['pharmacy', 'unavailable-reports'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['cashier', 'invoices'] });
      setReviewingId(null);
      setDrafts({});
      setReviewNotes('');

      if (updated?.status === 'unavailable') {
        setActiveTab('unavailable');
        setFeedback({
          type: 'success',
          text: 'All medicines marked unavailable. No invoice created; report sent to Admin.',
        });
      } else {
        setActiveTab('cashier');
        setFeedback({
          type: 'success',
          text: `Sale confirmed and sent to cashier (${updated?.invoice?.invoiceNumber || 'Invoice created'}).${
            updated?.hasUnavailableItems ? ' Unavailable medicines report sent to Admin.' : ''
          }`,
        });
      }
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to submit prescription review.',
      });
    },
  });

  const completeSaleMutation = useMutation({
    mutationFn: pharmacyApi.dispense,
    onMutate: (rxId) => {
      setCompletingId(String(rxId));
      setFeedback(null);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
      queryClient.invalidateQueries({ queryKey: ['dispensings'] });
      setActiveTab('completed');
      setFeedback({
        type: 'success',
        text: 'Sale completed. Medicines handed to patient.',
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to complete pharmacy sale.',
      });
    },
    onSettled: () => {
      setCompletingId(null);
    },
  });

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesSearch = (rx) => {
      if (!q) return true;
      const pName = rx.patient
        ? `${rx.patient.firstName} ${rx.patient.lastName} ${rx.patient.patientNumber || ''}`.toLowerCase()
        : '';
      const dName = rx.doctor?.user?.fullName?.toLowerCase() || '';
      const meds = (rx.items || []).map((i) => i.medicineName).join(' ').toLowerCase();
      const inv = rx.invoice?.invoiceNumber?.toLowerCase() || '';
      return pName.includes(q) || dName.includes(q) || meds.includes(q) || inv.includes(q);
    };

    const filtered = prescriptions.filter(matchesSearch);
    return {
      incoming: filtered.filter((r) => r.status === 'sent_to_pharmacy'),
      review: filtered.filter((r) => r.status === 'under_review'),
      cashier: filtered.filter((r) =>
        ['awaiting_payment', 'ready_for_payment'].includes(r.status)
      ),
      paid: filtered.filter((r) => r.status === 'paid'),
      completed: filtered.filter((r) => r.status === 'dispensed'),
      unavailable: unavailableReports.filter(matchesSearch),
    };
  }, [prescriptions, unavailableReports, search]);

  const tabCounts = {
    incoming: grouped.incoming.length,
    review: grouped.review.length,
    cashier: grouped.cashier.length,
    paid: grouped.paid.length,
    completed: grouped.completed.length,
    unavailable: grouped.unavailable.length,
  };

  const allItemsReviewed = useMemo(() => {
    if (!reviewDetails?.reviewItems?.length) return false;
    return reviewDetails.reviewItems.every((item) => {
      const d = drafts[item.index];
      if (!d || !['available', 'unavailable'].includes(d.availability)) return false;
      if (d.availability === 'available') {
        const qty = Number(d.confirmedQuantity);
        const price = Number(d.unitPriceMajor);
        return (
          Number.isInteger(qty) &&
          qty >= 1 &&
          qty <= item.quantity &&
          d.unitPriceMajor !== '' &&
          Number.isFinite(price) &&
          price >= 0
        );
      }
      return true;
    });
  }, [reviewDetails, drafts]);

  const hasAnyAvailableItem = useMemo(
    () => Object.values(drafts).some((d) => d.availability === 'available'),
    [drafts]
  );

  const estimatedTotalMajor = useMemo(() => {
    if (!reviewDetails?.reviewItems) return 0;
    return reviewDetails.reviewItems.reduce((sum, item) => {
      const d = drafts[item.index];
      if (!d || d.availability !== 'available') return sum;
      return sum + (Number(d.confirmedQuantity) || 0) * (Number(d.unitPriceMajor) || 0);
    }, 0);
  }, [reviewDetails, drafts]);

  const updateDraft = (index, patch) => {
    setDrafts((prev) => ({
      ...prev,
      [index]: { ...prev[index], ...patch },
    }));
  };

  const handleConfirmReview = () => {
    if (!reviewDetails) return;
    if (!allItemsReviewed) {
      setFeedback({
        type: 'error',
        text: 'Please mark every medicine Available (with quantity & selling price) or Unavailable before submitting.',
      });
      return;
    }

    const payloadItems = reviewDetails.reviewItems.map((item) => {
      const d = drafts[item.index];
      return {
        index: item.index,
        availability: d.availability,
        confirmedQuantity: d.availability === 'available' ? Number(d.confirmedQuantity) : 0,
        unitPrice:
          d.availability === 'available' ? Math.round(Number(d.unitPriceMajor) * 100) : 0,
        unavailabilityReason: d.unavailabilityReason || '',
      };
    });

    submitReviewMutation.mutate({
      id: reviewDetails._id,
      items: payloadItems,
      reviewNotes,
    });
  };

  const renderPrescriptionTable = (rows, emptyText, mode) => (
    <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
            <tr>
              <th className="px-4 py-3">Patient &amp; MRN</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Medicines</th>
              {mode === 'cashier' || mode === 'paid' || mode === 'completed' ? (
                <th className="px-4 py-3">Invoice</th>
              ) : null}
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#64748B]">
                  Loading prescriptions...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-[#64748B]">
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((rx) => {
                const isHighlighted = highlightedId && String(rx._id) === String(highlightedId);
                return (
                  <tr
                    key={rx._id}
                    className={`transition-colors hover:bg-[#F4F7FD]/60 ${
                      isHighlighted ? 'bg-emerald-50/70 ring-2 ring-inset ring-emerald-400/60' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#142B55]">
                        {rx.patient ? `${rx.patient.firstName} ${rx.patient.lastName}` : '—'}
                      </p>
                      <p className="font-mono text-xs text-[#1677F2]">
                        {rx.patient?.patientNumber || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      Dr. {rx.doctor?.user?.fullName || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      <div className="max-w-xs space-y-0.5">
                        {(rx.items || []).map((item, i) => (
                          <p key={i} className="truncate">
                            <span className="font-medium text-[#142B55]">{item.medicineName}</span>{' '}
                            ×
                            {mode === 'incoming' || mode === 'review'
                              ? item.quantity
                              : item.availability === 'available'
                                ? item.confirmedQuantity || item.quantity
                                : item.quantity}
                            {item.availability === 'unavailable' && (
                              <span className="ml-1 text-[10px] font-semibold text-red-600">
                                (Unavailable)
                              </span>
                            )}
                          </p>
                        ))}
                      </div>
                    </td>
                    {mode === 'cashier' || mode === 'paid' || mode === 'completed' ? (
                      <td className="px-4 py-3 text-xs">
                        {rx.invoice ? (
                          <div>
                            <p className="font-mono font-semibold text-[#1677F2]">
                              {rx.invoice.invoiceNumber}
                            </p>
                            <p className="text-[#475569]">
                              {((rx.invoice.totalAmount || 0) / 100).toFixed(2)} ETB
                            </p>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={rx.status}
                        label={rx.status === 'dispensed' ? 'Completed' : undefined}
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {rx.dispensedAt && mode === 'completed'
                        ? new Date(rx.dispensedAt).toLocaleString()
                        : rx.createdAt
                          ? new Date(rx.createdAt).toLocaleString()
                          : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedRx(rx)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#142B55]"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        {mode === 'incoming' && (
                          <button
                            type="button"
                            disabled={startReviewMutation.isPending}
                            onClick={() => startReviewMutation.mutate(rx._id)}
                            className="rounded-lg bg-[#1677F2] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
                          >
                            Review Prescription
                          </button>
                        )}
                        {mode === 'review' && (
                          <button
                            type="button"
                            onClick={() => setReviewingId(rx._id)}
                            className="rounded-lg bg-[#1677F2] px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-600"
                          >
                            Continue Review
                          </button>
                        )}
                        {mode === 'paid' && (
                          <button
                            type="button"
                            disabled={completingId === String(rx._id)}
                            onClick={() => completeSaleMutation.mutate(rx._id)}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {completingId === String(rx._id) ? 'Completing...' : 'Complete Sale'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#142B55]">Pharmacy Prescriptions &amp; Sales</h1>
          <p className="text-sm text-[#64748B]">
            Manually verify medicine availability in the shop, send available items to cashier, and report unavailable items to Admin
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, MRN, medicine..."
            className="w-64 rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-4 text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#1677F2] text-white shadow-xs'
                  : 'bg-white text-[#64748B] ring-1 ring-slate-200 hover:text-[#142B55]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              <span
                className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#142B55]'
                }`}
              >
                {tabCounts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === 'incoming' &&
        renderPrescriptionTable(
          grouped.incoming,
          'No incoming prescriptions awaiting review.',
          'incoming'
        )}

      {activeTab === 'review' && (
        <div className="space-y-4">
          {reviewingId ? (
            <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
              {reviewLoading || !reviewDetails ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  Loading prescription items for manual review...
                </p>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-base font-bold text-[#142B55]">
                        Manual Availability Check —{' '}
                        {reviewDetails.patient?.firstName} {reviewDetails.patient?.lastName}{' '}
                        <span className="font-mono text-sm font-normal text-[#1677F2]">
                          ({reviewDetails.patient?.patientNumber})
                        </span>
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Prescribed by Dr. {reviewDetails.doctor?.user?.fullName || '—'} •{' '}
                        {new Date(reviewDetails.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewingId(null)}
                      className="self-start rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#142B55]"
                    >
                      Back to list
                    </button>
                  </div>

                  <div className="space-y-3">
                    {reviewDetails.reviewItems.map((item) => {
                      const draft = drafts[item.index] || {
                        availability: '',
                        confirmedQuantity: item.quantity,
                        unitPriceMajor: '',
                        unavailabilityReason: '',
                      };
                      const isAvailable = draft.availability === 'available';
                      const isUnavailable = draft.availability === 'unavailable';
                      const shortfall =
                        isAvailable
                          ? Math.max(0, item.quantity - (Number(draft.confirmedQuantity) || 0))
                          : 0;

                      return (
                        <div
                          key={item.index}
                          className={`rounded-xl border p-4 ${
                            isAvailable
                              ? 'border-emerald-200 bg-emerald-50/30'
                              : isUnavailable
                                ? 'border-red-200 bg-red-50/30'
                                : 'border-slate-200 bg-[#F4F7FD]/40'
                          }`}
                        >
                          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-[#142B55]">
                                  {item.medicineName}
                                </h3>
                                <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-[#142B55] ring-1 ring-slate-200">
                                  Prescribed Qty: {item.quantity}
                                </span>
                              </div>
                              <p className="text-xs text-[#64748B]">
                                Dosage: {item.dosage || '—'} • Frequency: {item.frequency || '—'} •
                                Duration: {item.duration || '—'}
                              </p>
                              {item.instructions && (
                                <p className="text-xs text-[#475569]">
                                  Instructions: {item.instructions}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft(item.index, {
                                    availability: 'available',
                                    confirmedQuantity:
                                      draft.confirmedQuantity > 0
                                        ? Math.min(draft.confirmedQuantity, item.quantity)
                                        : item.quantity,
                                  })
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isAvailable
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-white text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50'
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Available
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft(item.index, {
                                    availability: 'unavailable',
                                    confirmedQuantity: 0,
                                    unitPriceMajor: '',
                                  })
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                  isUnavailable
                                    ? 'bg-red-600 text-white'
                                    : 'bg-white text-red-700 ring-1 ring-red-300 hover:bg-red-50'
                                }`}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Unavailable
                              </button>
                            </div>
                          </div>

                          {isAvailable && (
                            <div className="mt-3 grid gap-3 border-t border-emerald-200/70 pt-3 sm:grid-cols-3">
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-[#142B55]">
                                  Confirmed Quantity (max {item.quantity})
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={item.quantity}
                                  value={draft.confirmedQuantity}
                                  onChange={(e) =>
                                    updateDraft(item.index, {
                                      confirmedQuantity: Number(e.target.value),
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#1677F2] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-[#142B55]">
                                  Selling Price per Unit (ETB)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  placeholder="Enter unit price..."
                                  value={draft.unitPriceMajor}
                                  onChange={(e) =>
                                    updateDraft(item.index, { unitPriceMajor: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#1677F2] focus:outline-none"
                                />
                              </div>
                              <div className="flex items-end">
                                <p className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#142B55] ring-1 ring-slate-200">
                                  Line Total:{' '}
                                  {(
                                    (Number(draft.confirmedQuantity) || 0) *
                                    (Number(draft.unitPriceMajor) || 0)
                                  ).toFixed(2)}{' '}
                                  ETB
                                </p>
                              </div>
                              {shortfall > 0 && (
                                <div className="sm:col-span-3">
                                  <label className="mb-1 block text-[11px] font-semibold text-[#142B55]">
                                    Explanation for remaining {shortfall} unavailable unit(s) (sent to Admin)
                                  </label>
                                  <input
                                    type="text"
                                    value={draft.unavailabilityReason}
                                    onChange={(e) =>
                                      updateDraft(item.index, {
                                        unavailabilityReason: e.target.value,
                                      })
                                    }
                                    placeholder="e.g., Only partial quantity available in shop..."
                                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#1677F2] focus:outline-none"
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {isUnavailable && (
                            <div className="mt-3 border-t border-red-200/70 pt-3">
                              <label className="mb-1 block text-[11px] font-semibold text-[#142B55]">
                                Explanation (included in Admin Unavailable Medicines Report)
                              </label>
                              <input
                                type="text"
                                value={draft.unavailabilityReason}
                                onChange={(e) =>
                                  updateDraft(item.index, {
                                    unavailabilityReason: e.target.value,
                                  })
                                }
                                placeholder="e.g., Not available in pharmacy shop, supplier delay..."
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#1677F2] focus:outline-none"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#142B55]">
                        Review Notes (optional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        placeholder="Optional notes about this prescription review..."
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#1677F2] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-3 rounded-xl bg-[#F4F7FD] p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs text-[#64748B]">
                          Invoice Total (Available Medicines Only)
                        </p>
                        <p className="text-lg font-bold text-[#142B55]">
                          {estimatedTotalMajor.toFixed(2)} ETB
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!allItemsReviewed || submitReviewMutation.isPending}
                        onClick={handleConfirmReview}
                        className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50 ${
                          hasAnyAvailableItem || !allItemsReviewed
                            ? 'bg-[#1677F2] hover:bg-blue-600'
                            : 'bg-red-600 hover:bg-red-700'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {submitReviewMutation.isPending
                          ? 'Submitting...'
                          : !allItemsReviewed
                            ? 'Review All Medicines to Continue'
                            : hasAnyAvailableItem
                              ? 'Confirm Sale & Send to Cashier'
                              : 'Save & Send Unavailable Report to Admin'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {renderPrescriptionTable(
            grouped.review,
            'No prescriptions currently under review. Open an incoming prescription to check availability.',
            'review'
          )}
        </div>
      )}

      {activeTab === 'cashier' &&
        renderPrescriptionTable(
          grouped.cashier,
          'No pharmacy orders awaiting cashier payment.',
          'cashier'
        )}

      {activeTab === 'paid' &&
        renderPrescriptionTable(
          grouped.paid,
          'No paid pharmacy orders ready to complete.',
          'paid'
        )}

      {activeTab === 'completed' &&
        renderPrescriptionTable(
          grouped.completed,
          'No completed pharmacy sales yet.',
          'completed'
        )}

      {activeTab === 'unavailable' && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Patient &amp; MRN</th>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Unavailable Medicines</th>
                  <th className="px-4 py-3">Pharmacist</th>
                  <th className="px-4 py-3">Review Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportsLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                      Loading unavailable medicine reports...
                    </td>
                  </tr>
                ) : grouped.unavailable.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#64748B]">
                      No unavailable medicine reports recorded.
                    </td>
                  </tr>
                ) : (
                  grouped.unavailable.map((rep) => {
                    const unavailItems = (rep.items || []).filter(
                      (i) =>
                        ['unavailable', 'not_available', 'partially_available'].includes(
                          i.availability
                        ) ||
                        (i.availability === 'available' && i.confirmedQuantity < i.quantity)
                    );
                    return (
                      <tr key={rep._id} className="align-top hover:bg-[#F4F7FD]/50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#142B55]">
                            {rep.patient ? `${rep.patient.firstName} ${rep.patient.lastName}` : '—'}
                          </p>
                          <p className="font-mono text-xs text-[#1677F2]">
                            {rep.patient?.patientNumber || '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">
                          Dr. {rep.doctor?.user?.fullName || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="space-y-1.5">
                            {unavailItems.map((u, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg bg-red-50/70 px-2.5 py-1.5 ring-1 ring-red-100"
                              >
                                <p className="font-semibold text-[#142B55]">
                                  {u.medicineName}{' '}
                                  <span className="font-normal text-red-700">
                                    (Prescribed: {u.quantity}
                                    {u.confirmedQuantity > 0
                                      ? ` • Supplied: ${u.confirmedQuantity} • Unavailable: ${
                                          u.quantity - u.confirmedQuantity
                                        }`
                                      : ''}
                                    )
                                  </span>
                                </p>
                                <p className="text-[11px] text-[#64748B]">
                                  Explanation: {u.unavailabilityReason || 'Unavailable in shop'}
                                </p>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">
                          {rep.reviewedBy?.fullName || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748B]">
                          {rep.reviewedAt ? new Date(rep.reviewedAt).toLocaleString() : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedRx)}
        onClose={() => setSelectedRx(null)}
        title="Prescription Details"
      >
        {selectedRx && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#F4F7FD] p-3 text-xs">
              <div>
                <span className="text-[#64748B]">Patient:</span>{' '}
                <span className="font-semibold text-[#142B55]">
                  {selectedRx.patient?.firstName} {selectedRx.patient?.lastName} (
                  {selectedRx.patient?.patientNumber})
                </span>
              </div>
              <div>
                <span className="text-[#64748B]">Doctor:</span>{' '}
                <span className="font-semibold text-[#142B55]">
                  Dr. {selectedRx.doctor?.user?.fullName || '—'}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              {selectedRx.items.map((item, idx) => (
                <div key={idx} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#142B55]">
                      {item.medicineName} — Prescribed: {item.quantity}
                    </p>
                    <StatusBadge status={item.availability || 'pending'} />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Dosage: {item.dosage || '—'} | Frequency: {item.frequency || '—'} | Duration:{' '}
                    {item.duration || '—'}
                  </p>
                  {item.confirmedQuantity > 0 && (
                    <p className="mt-1 text-xs text-emerald-700">
                      Confirmed: {item.confirmedQuantity} @ {(item.unitPrice / 100).toFixed(2)} ETB
                    </p>
                  )}
                  {item.unavailabilityReason && (
                    <p className="mt-1 text-xs text-red-700">
                      Explanation: {item.unavailabilityReason}
                    </p>
                  )}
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
