import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck2,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';

const STATUS_TABS = [
  { key: 'all', label: 'All Reports' },
  { key: 'pending_review', label: 'Pending Review' },
  { key: 'reviewed', label: 'Reviewed' },
  { key: 'resolved', label: 'Resolved' },
];

const STATUS_LABELS = {
  pending_review: 'Pending Review',
  reviewed: 'Reviewed',
  resolved: 'Resolved',
};

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

function SummaryCard({ icon: Icon, label, value, tone, isLoading, onClick, active }) {
  const styles =
    tone === 'amber'
      ? {
          iconBg: 'bg-amber-50 text-amber-700',
          ring: active ? 'ring-2 ring-amber-400' : 'ring-1 ring-slate-200/70',
          value: 'text-amber-700',
        }
      : tone === 'blue'
        ? {
            iconBg: 'bg-blue-50 text-[#1677F2]',
            ring: active ? 'ring-2 ring-[#1677F2]' : 'ring-1 ring-slate-200/70',
            value: 'text-[#1677F2]',
          }
        : {
            iconBg: 'bg-emerald-50 text-emerald-700',
            ring: active ? 'ring-2 ring-emerald-500' : 'ring-1 ring-slate-200/70',
            value: 'text-emerald-700',
          };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-2xl bg-white p-4 text-left shadow-xs transition-all hover:shadow-sm ${styles.ring}`}
    >
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.iconBg}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-[#64748B]">{label}</p>
          {isLoading ? (
            <div className="mt-1 h-6 w-12 animate-pulse rounded bg-slate-200/70" />
          ) : (
            <p className={`text-2xl font-bold tracking-tight ${styles.value}`}>{value ?? 0}</p>
          )}
        </div>
      </div>
    </button>
  );
}

export function AdministrativeAttention() {
  const queryClient = useQueryClient();
  const sectionRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 4500);
    return () => clearTimeout(timer);
  }, [feedback]);

  // Deep-link from AdminTopbar notification click (?reportId=...)
  const deepLinkReportId = searchParams.get('reportId');
  useEffect(() => {
    if (!deepLinkReportId) return;
    setSelectedReportId(deepLinkReportId);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('reportId');
    setSearchParams(nextParams, { replace: true });
  }, [deepLinkReportId, searchParams, setSearchParams]);

  const summaryQuery = useQuery({
    queryKey: ['admin', 'attention', 'summary'],
    queryFn: adminApi.getAttentionSummary,
    staleTime: 15000,
  });

  const reportsQuery = useQuery({
    queryKey: ['admin', 'attention', 'reports', statusFilter, debouncedSearch, page],
    queryFn: () =>
      adminApi.listUnavailableMedicineReports({
        status: statusFilter,
        search: debouncedSearch,
        page,
        limit: 10,
      }),
    staleTime: 15000,
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'attention', 'report', selectedReportId],
    queryFn: () => adminApi.getUnavailableMedicineReport(selectedReportId),
    enabled: Boolean(selectedReportId),
  });

  const statusMutation = useMutation({
    mutationFn: adminApi.updateUnavailableMedicineReportStatus,
    onSuccess: (res, variables) => {
      if (res?.summary) {
        queryClient.setQueryData(['admin', 'attention', 'summary'], res.summary);
      } else {
        queryClient.invalidateQueries({ queryKey: ['admin', 'attention', 'summary'] });
      }
      if (res?.report) {
        queryClient.setQueryData(['admin', 'attention', 'report', variables.id], res.report);
      }
      queryClient.invalidateQueries({ queryKey: ['admin', 'attention', 'reports'] });
      setFeedback({
        type: 'success',
        message:
          variables.status === 'reviewed'
            ? 'Report marked as Reviewed.'
            : 'Report marked as Resolved.',
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to update report status.',
      });
    },
  });

  const summary = summaryQuery.data || { pendingReview: 0, reviewed: 0, resolved: 0, total: 0 };
  const reports = reportsQuery.data?.reports || [];
  const pagination = reportsQuery.data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const selectedReport = detailQuery.data || null;

  const handleStatusChange = (id, status) => {
    statusMutation.mutate({ id, status });
  };

  const handleTabChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  return (
    <section
      id="administrative-attention"
      ref={sectionRef}
      className="space-y-4 scroll-mt-20"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#142B55]">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Administrative Attention
          </h2>
          <p className="text-[11px] text-[#64748B]">
            Centralized review of pharmacist-reported unavailable medicines
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium ring-1 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
              : 'bg-red-50 text-red-700 ring-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Summary Indicators */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          icon={Clock}
          label="Pending Medicine Reports"
          value={summary.pendingReview}
          tone="amber"
          isLoading={summaryQuery.isLoading}
          active={statusFilter === 'pending_review'}
          onClick={() => handleTabChange('pending_review')}
        />
        <SummaryCard
          icon={FileCheck2}
          label="Reviewed Reports"
          value={summary.reviewed}
          tone="blue"
          isLoading={summaryQuery.isLoading}
          active={statusFilter === 'reviewed'}
          onClick={() => handleTabChange('reviewed')}
        />
        <SummaryCard
          icon={ShieldCheck}
          label="Resolved Reports"
          value={summary.resolved}
          tone="emerald"
          isLoading={summaryQuery.isLoading}
          active={statusFilter === 'resolved'}
          onClick={() => handleTabChange('resolved')}
        />
      </div>

      {/* Report List Card */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {/* Controls */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabChange(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#1677F2] text-white shadow-xs'
                      : 'bg-[#F4F7FD] text-[#475569] hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search patient, MRN, or medicine..."
              className="w-full rounded-lg border border-slate-200 bg-[#F4F7FD] py-1.5 pl-9 pr-3 text-xs text-[#142B55] placeholder:text-slate-400 focus:border-[#1677F2] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Table / States */}
        {reportsQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : reportsQuery.isError ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <AlertCircle className="h-8 w-8 text-[#EF4444]" />
            <p className="mt-2 text-sm font-bold text-[#142B55]">
              Failed to load unavailable medicine reports
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {reportsQuery.error?.response?.data?.message ||
                'Unable to fetch administrative reports. Please try again.'}
            </p>
            <button
              type="button"
              onClick={() => {
                summaryQuery.refetch();
                reportsQuery.refetch();
              }}
              className="mt-3 rounded-lg bg-[#1677F2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
            >
              Retry
            </button>
          </div>
        ) : reports.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#142B55]">No reports found</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {debouncedSearch || statusFilter !== 'all'
                ? 'Try adjusting your search query or status filter.'
                : 'No unavailable medicine reports have been submitted by pharmacists yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Report ID</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Prescribed Qty</th>
                  <th className="px-4 py-3">Pharmacist</th>
                  <th className="px-4 py-3">Prescription</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((report) => {
                  const patientName = report.patient
                    ? `${report.patient.firstName} ${report.patient.lastName}`.trim()
                    : '—';
                  const rxId = report.prescription?._id || report.prescription;
                  const isMutatingThis =
                    statusMutation.isPending && statusMutation.variables?.id === report._id;

                  return (
                    <tr key={report._id} className="hover:bg-[#F4F7FD]/60">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-[#142B55]">
                        {report.reportNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#142B55]">{patientName}</p>
                        <p className="font-mono text-[11px] text-[#1677F2]">
                          {report.patient?.patientNumber || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#142B55]">{report.medicineName}</p>
                        {report.reason && (
                          <p className="max-w-44 truncate text-[11px] text-[#64748B]">
                            {report.reason}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#475569]">
                        <span className="font-semibold text-[#142B55]">
                          {report.prescribedQuantity}
                        </span>
                        {report.availableQuantity > 0 && (
                          <span className="ml-1 text-[11px] text-amber-700">
                            ({report.unavailableQuantity} unavail.)
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#475569]">
                        {report.pharmacist?.fullName || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[#64748B]">
                        {rxId ? `#${String(rxId).slice(-6).toUpperCase()}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#64748B]">
                        {formatDateTime(report.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge
                          status={report.status}
                          label={STATUS_LABELS[report.status] || report.status}
                        />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedReportId(report._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#F4F7FD] px-2.5 py-1 text-[11px] font-semibold text-[#142B55] hover:bg-slate-200/80"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>

                          {report.status === 'pending_review' && (
                            <button
                              type="button"
                              disabled={isMutatingThis}
                              onClick={() => handleStatusChange(report._id, 'reviewed')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1677F2] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isMutatingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : null}
                              Review
                            </button>
                          )}

                          {report.status === 'reviewed' && (
                            <button
                              type="button"
                              disabled={isMutatingThis}
                              onClick={() => handleStatusChange(report._id, 'resolved')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isMutatingThis ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : null}
                              Resolve
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-[#64748B]">
            <span>
              Page <strong className="text-[#142B55]">{pagination.page}</strong> of{' '}
              <strong className="text-[#142B55]">{pagination.totalPages}</strong> (
              {pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-[#142B55] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-[#142B55] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Report Details Modal */}
      <Modal
        isOpen={Boolean(selectedReportId)}
        onClose={() => setSelectedReportId(null)}
        title={
          selectedReport
            ? `Report Details — ${selectedReport.reportNumber}`
            : 'Unavailable Medicine Report Details'
        }
      >
        {detailQuery.isLoading ? (
          <div className="flex items-center justify-center py-8 text-sm text-[#64748B]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#1677F2]" />
            Loading report details...
          </div>
        ) : detailQuery.isError ? (
          <div className="rounded-xl bg-red-50 p-4 text-center text-xs text-red-700 ring-1 ring-red-200">
            {detailQuery.error?.response?.data?.message || 'Unable to load report details.'}
          </div>
        ) : selectedReport ? (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-[#F4F7FD] p-3">
              <div>
                <p className="text-[11px] text-[#64748B]">Current Status</p>
                <div className="mt-1">
                  <StatusBadge
                    status={selectedReport.status}
                    label={STATUS_LABELS[selectedReport.status] || selectedReport.status}
                  />
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#64748B]">Reported On</p>
                <p className="mt-0.5 font-semibold text-[#142B55]">
                  {formatDateTime(selectedReport.createdAt)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase text-[#64748B]">Patient</p>
                <p className="mt-1 font-bold text-[#142B55]">
                  {selectedReport.patient
                    ? `${selectedReport.patient.firstName} ${selectedReport.patient.lastName}`.trim()
                    : '—'}
                </p>
                <p className="font-mono text-[#1677F2]">
                  {selectedReport.patient?.patientNumber || '—'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase text-[#64748B]">
                  Prescription &amp; Staff
                </p>
                <p className="mt-1 text-[#475569]">
                  Rx:{' '}
                  <span className="font-mono font-semibold text-[#142B55]">
                    {selectedReport.prescription?._id
                      ? `#${String(selectedReport.prescription._id).slice(-6).toUpperCase()}`
                      : '—'}
                  </span>
                </p>
                <p className="text-[#475569]">
                  Doctor:{' '}
                  <span className="font-semibold text-[#142B55]">
                    Dr. {selectedReport.doctor?.user?.fullName || '—'}
                  </span>
                </p>
                <p className="text-[#475569]">
                  Pharmacist:{' '}
                  <span className="font-semibold text-[#142B55]">
                    {selectedReport.pharmacist?.fullName || '—'}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-red-100 bg-red-50/60 p-3">
              <p className="text-[11px] font-semibold uppercase text-red-700">
                Unavailable Medicine
              </p>
              <p className="mt-1 text-sm font-bold text-[#142B55]">
                {selectedReport.medicineName}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-3 text-[#475569]">
                <span>
                  Prescribed: <strong className="text-[#142B55]">{selectedReport.prescribedQuantity}</strong>
                </span>
                <span>
                  Available: <strong className="text-[#142B55]">{selectedReport.availableQuantity}</strong>
                </span>
                <span>
                  Unavailable: <strong className="text-red-700">{selectedReport.unavailableQuantity}</strong>
                </span>
              </div>
              <p className="mt-2 text-[#475569]">
                <span className="font-semibold text-[#142B55]">Pharmacist Explanation:</span>{' '}
                {selectedReport.reason || 'No explanation provided.'}
              </p>
              {selectedReport.reviewNotes && (
                <p className="mt-1 text-[#475569]">
                  <span className="font-semibold text-[#142B55]">Review Notes:</span>{' '}
                  {selectedReport.reviewNotes}
                </p>
              )}
            </div>

            {/* Read-only original prescription items */}
            {Array.isArray(selectedReport.prescription?.items) &&
              selectedReport.prescription.items.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="text-[11px] font-semibold uppercase text-[#64748B]">
                    Original Prescription Items (Read-Only)
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {selectedReport.prescription.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#F4F7FD] px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#142B55]">
                            {item.medicineName}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {[item.dosage, item.frequency, item.duration]
                              .filter(Boolean)
                              .join(' • ') || '—'}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-[#475569]">
                          Qty: {item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Admin review metadata */}
            {(selectedReport.reviewedAt || selectedReport.resolvedAt) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                <p className="text-[11px] font-semibold uppercase text-[#64748B]">
                  Administrative Review History
                </p>
                {selectedReport.reviewedAt && (
                  <p className="text-[#475569]">
                    Reviewed by{' '}
                    <strong className="text-[#142B55]">
                      {selectedReport.reviewedByAdmin?.fullName || 'Admin'}
                    </strong>{' '}
                    on {formatDateTime(selectedReport.reviewedAt)}
                  </p>
                )}
                {selectedReport.resolvedAt && (
                  <p className="text-[#475569]">
                    Resolved by{' '}
                    <strong className="text-[#142B55]">
                      {selectedReport.resolvedByAdmin?.fullName || 'Admin'}
                    </strong>{' '}
                    on {formatDateTime(selectedReport.resolvedAt)}
                  </p>
                )}
              </div>
            )}

            {/* Lifecycle Action Buttons */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setSelectedReportId(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 font-semibold text-[#475569] hover:bg-slate-50"
              >
                Close
              </button>

              {selectedReport.status === 'pending_review' && (
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() => handleStatusChange(selectedReport._id, 'reviewed')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1677F2] px-3.5 py-1.5 font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {statusMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Mark as Reviewed
                </button>
              )}

              {selectedReport.status === 'reviewed' && (
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() => handleStatusChange(selectedReport._id, 'resolved')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {statusMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Mark as Resolved
                </button>
              )}

              {selectedReport.status === 'resolved' && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Resolved
                </span>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
