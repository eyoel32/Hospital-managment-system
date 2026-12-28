import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  FileWarning,
  CheckCircle2,
  CreditCard,
  Banknote,
  FlaskConical,
  Search,
  ChevronDown,
  ChevronRight,
  Eye,
  ArrowRight,
} from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { billingApi } from '../../api/billing.api';
import { laboratoryApi } from '../../api/laboratory.api';
import { appointmentsApi } from '../../api/appointments.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { StatCard } from '../../components/common/StatCard';

const PAGE_SIZE = 8;

export function CashierDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [sendMsg, setSendMsg] = useState('');
  const [sendMsgType, setSendMsgType] = useState('success');
  const [sendingAppointmentId, setSendingAppointmentId] = useState(null);

  const sendToDoctorMutation = useMutation({
    mutationFn: appointmentsApi.sendToDoctor,
    onMutate: (appointmentId) => {
      setSendingAppointmentId(String(appointmentId));
      setSendMsg('');
    },
    onSuccess: (_data, appointmentId) => {
      const targetId = String(appointmentId);
      const patchCache = (prev) => {
        if (!prev) return prev;
        const updateItem = (item) =>
          item.sourceType === 'appointment' && String(item.sourceId) === targetId
            ? { ...item, appointmentStatus: 'waiting', sentToDoctor: true }
            : item;
        if (Array.isArray(prev)) return prev.map(updateItem);
        if (Array.isArray(prev.items)) return { ...prev, items: prev.items.map(updateItem) };
        return prev;
      };
      queryClient.setQueryData(['cashier', 'invoices'], patchCache);
      queryClient.setQueryData(['invoices'], patchCache);
      setSendMsgType('success');
      setSendMsg('Patient sent to doctor waiting queue.');
      queryClient.invalidateQueries({ queryKey: ['cashier', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
    },
    onError: (err) => {
      setSendMsgType('error');
      setSendMsg(err.response?.data?.message || 'Unable to send patient to doctor.');
    },
    onSettled: () => {
      setSendingAppointmentId(null);
    },
  });
  const [billingTab, setBillingTab] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [expandedGroup, setExpandedGroup] = useState(null);

  const { data: stats, isLoading: statsLoading, isError: statsError } = useQuery({
    queryKey: ['dashboard', 'cashier'],
    queryFn: dashboardApi.getStats,
    staleTime: STALE_TIME.FINANCIAL,
  });

  const { data: invoicesData, isLoading: invLoading } = useQuery({
    queryKey: ['cashier', 'invoices'],
    queryFn: () => billingApi.listInvoices(),
    staleTime: STALE_TIME.FINANCIAL,
    refetchInterval: 60 * 1000,
  });

  const { data: paymentsData } = useQuery({
    queryKey: ['cashier', 'payments'],
    queryFn: () => billingApi.listPayments(),
    staleTime: STALE_TIME.FINANCIAL,
    refetchInterval: 60 * 1000,
  });

  const { data: labRequests = [] } = useQuery({
    queryKey: ['cashier', 'lab-requests'],
    queryFn: () => laboratoryApi.listRequests(),
    staleTime: STALE_TIME.LAB,
  });

  const invoices = Array.isArray(invoicesData) ? invoicesData : invoicesData?.items || [];
  const payments = Array.isArray(paymentsData) ? paymentsData : paymentsData?.items || [];

  const unpaidCount = invoices.filter((i) => i.status === 'unpaid').length;
  const paidCount = invoices.filter((i) => i.status === 'paid').length;
  const pendingLabPricingList = labRequests.filter(
    (r) => r.status === 'pending_pricing' || r.paymentStatus === 'pending_pricing'
  );
  const pendingLabPricingCount = pendingLabPricingList.length;

  const registrationInvoices = invoices.filter((inv) => inv.sourceType === 'appointment');
  const pharmacyInvoices = invoices.filter((inv) => inv.sourceType === 'pharmacy');

  const addisTodayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Addis_Ababa',
  }).format(new Date());

  const todaysSuccessfulPayments = useMemo(() => {
    return payments.filter((p) => {
      if (p.status && p.status !== 'successful') return false;
      const pDate = p.paidAt || p.createdAt;
      if (!pDate) return false;
      const pAddis = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
      }).format(new Date(pDate));
      return pAddis === addisTodayStr;
    });
  }, [payments, addisTodayStr]);

  const todaysRevenueMinor = todaysSuccessfulPayments.reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseList =
      billingTab === 'registration'
        ? registrationInvoices
        : billingTab === 'pharmacy'
          ? pharmacyInvoices
          : invoices;
    return baseList.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      const invType = inv.sourceType || '';
      if (typeFilter !== 'all' && invType !== typeFilter) return false;
      if (dateFilter && inv.createdAt) {
        const invDate = new Date(inv.createdAt).toISOString().split('T')[0];
        if (invDate !== dateFilter) return false;
      }
      if (q) {
        const num = (inv.invoiceNumber || inv._id || '').toLowerCase();
        const pName = inv.patient
          ? `${inv.patient.firstName || ''} ${inv.patient.lastName || ''}`.toLowerCase()
          : '';
        const mrn = (inv.patient?.patientNumber || '').toLowerCase();
        if (!num.includes(q) && !pName.includes(q) && !mrn.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, registrationInvoices, pharmacyInvoices, billingTab, search, statusFilter, typeFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const paginatedInvoices = filteredInvoices.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const todaysRevenueByType = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const totals = { registration: 0, laboratory: 0, pharmacy: 0 };
    payments.forEach((p) => {
      const pDate = p.paidAt || p.createdAt;
      if (pDate && new Date(pDate).toISOString().split('T')[0] === todayStr) {
        const t = p.invoice?.sourceType || 'appointment';
        const amt = Number(p.amount || 0);
        if (t === 'lab_request') totals.laboratory += amt;
        else if (t === 'pharmacy') totals.pharmacy += amt;
        else totals.registration += amt;
      }
    });
    return totals;
  }, [payments]);

  const outstandingByType = useMemo(() => {
    const groups = { registration: [], laboratory: [], pharmacy: [] };
    invoices
      .filter((i) => i.status === 'unpaid')
      .forEach((inv) => {
        const t = inv.sourceType || 'appointment';
        if (t === 'lab_request') groups.laboratory.push(inv);
        else if (t === 'pharmacy') groups.pharmacy.push(inv);
        else groups.registration.push(inv);
      });
    return groups;
  }, [invoices]);

  if (statsLoading) return <div className="p-6 text-sm text-slate-500">Loading cashier dashboard...</div>;
  if (statsError) return <div className="p-6 text-sm text-red-600">Failed to load dashboard.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#142B55]">Cashier Dashboard</h1>
          <p className="text-sm text-[#64748B]">Invoices, collections, and billing summary</p>
        </div>
        <button
          onClick={() => navigate('/cashier/payments')}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-[#1677F2] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 sm:self-auto"
        >
          Process Payment <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {sendMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-sm font-medium ${
            sendMsgType === 'error'
              ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
          }`}
        >
          {sendMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Unpaid Invoices"
          value={unpaidCount}
          icon={FileWarning}
          accent="amber"
          active={statusFilter === 'unpaid'}
          onClick={() => { setStatusFilter('unpaid'); setPage(1); }}
        />
        <StatCard
          label="Paid Invoices"
          value={paidCount}
          icon={CheckCircle2}
          accent="emerald"
          active={statusFilter === 'paid'}
          onClick={() => { setStatusFilter('paid'); setPage(1); }}
        />
        <StatCard
          label="Today's Payments"
          value={todaysSuccessfulPayments.length}
          icon={CreditCard}
          accent="blue"
        />
        <StatCard
          label="Today's Revenue (ETB)"
          value={`${(todaysRevenueMinor / 100).toFixed(2)} ETB`}
          icon={Banknote}
          accent="purple"
        />
        <StatCard
          label="Pending Lab Pricing"
          value={pendingLabPricingCount}
          icon={FlaskConical}
          accent="amber"
          onClick={() => navigate('/cashier/invoices')}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 lg:col-span-2">
          <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
            {[
              { id: 'all', label: `All Billing (${invoices.length})` },
              { id: 'registration', label: `Registration (${registrationInvoices.length})` },
              { id: 'lab_pricing', label: `Laboratory Pricing (${pendingLabPricingCount})` },
              { id: 'pharmacy', label: `Pharmacy Pricing (${pharmacyInvoices.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { setBillingTab(t.id); setPage(1); }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  billingTab === t.id
                    ? 'bg-[#1677F2] text-white'
                    : 'bg-[#F4F7FD] text-[#64748B] hover:text-[#142B55]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#142B55]">Invoices</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search patient, MRN, invoice..."
                  className="w-48 rounded-xl border border-slate-200 bg-[#F4F7FD] py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-[#142B55]"
              >
                <option value="all">All Status</option>
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-[#142B55]"
              >
                <option value="all">All Types</option>
                <option value="appointment">Registration</option>
                <option value="lab_request">Laboratory</option>
                <option value="pharmacy">Pharmacy</option>
              </select>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-[#142B55]"
              />
            </div>
          </div>

          {billingTab === 'lab_pricing' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2.5">Request #</th>
                    <th className="px-3 py-2.5">Patient</th>
                    <th className="px-3 py-2.5">Tests</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingLabPricingList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-xs text-[#64748B]">
                        No laboratory requests awaiting pricing.
                      </td>
                    </tr>
                  ) : (
                    pendingLabPricingList.map((req) => (
                      <tr key={req._id} className="hover:bg-[#F4F7FD]/50">
                        <td className="px-3 py-3 font-mono text-xs font-semibold text-[#1677F2]">
                          {req.requestNumber || req._id.slice(-6).toUpperCase()}
                        </td>
                        <td className="px-3 py-3 text-xs font-medium text-[#142B55]">
                          {req.patient ? `${req.patient.firstName} ${req.patient.lastName}` : '—'}
                        </td>
                        <td className="px-3 py-3 text-xs text-[#64748B]">
                          {req.tests?.map((t) => t.testName).join(', ') || '—'}
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                            Pending Pricing
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <button
                            onClick={() => navigate('/cashier/invoices')}
                            className="text-xs font-semibold text-[#1677F2] hover:underline"
                          >
                            Price Tests
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-3 py-2.5">Invoice ID</th>
                  <th className="px-3 py-2.5">Patient</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invLoading ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-xs text-[#64748B]">
                      Loading invoices...
                    </td>
                  </tr>
                ) : paginatedInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-xs text-[#64748B]">
                      No invoices match your filters.
                    </td>
                  </tr>
                ) : (
                  paginatedInvoices.map((inv) => (
                    <tr key={inv._id} className="hover:bg-[#F4F7FD]/50">
                      <td className="px-3 py-3 font-mono text-xs font-semibold text-[#1677F2]">
                        {inv.invoiceNumber || inv._id.slice(-6).toUpperCase()}
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-[#142B55]">
                        {inv.patient ? `${inv.patient.firstName} ${inv.patient.lastName}` : '—'}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold text-[#142B55]">
                        {((inv.totalAmount ?? 0) / 100).toFixed(2)} ETB
                      </td>
                      <td className="px-3 py-3 text-xs capitalize text-[#64748B]">
                        {(inv.sourceType || 'appointment').replace('_', ' ')}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            inv.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#64748B]">
                        {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => navigate('/cashier/invoices')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1677F2] hover:underline"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </button>
                          {inv.status === 'unpaid' && (
                            <button
                              onClick={() => navigate('/cashier/payments')}
                              className="text-xs font-semibold text-emerald-600 hover:underline"
                            >
                              Pay
                            </button>
                          )}
                          {inv.status === 'paid' &&
                            inv.sourceType === 'appointment' &&
                            inv.sourceId &&
                            inv.appointmentStatus === 'confirmed' &&
                            !inv.sentToDoctor && (
                              <button
                                disabled={sendingAppointmentId === String(inv.sourceId)}
                                onClick={() => sendToDoctorMutation.mutate(inv.sourceId)}
                                className="text-xs font-semibold text-[#1677F2] hover:underline disabled:opacity-50"
                              >
                                {sendingAppointmentId === String(inv.sourceId)
                                  ? 'Sending...'
                                  : 'Send to Doctor'}
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-[#64748B]">
            <span>
              Page {page} of {totalPages} ({filteredInvoices.length} invoices)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
            <h2 className="text-base font-bold text-[#142B55]">Billing Summary (Today)</h2>
            <p className="text-xs text-[#64748B]">Collected revenue by invoice type</p>
            <div className="mt-4 space-y-3">
              {[
                { label: 'Registration', val: todaysRevenueByType.registration, color: 'text-[#1677F2]' },
                { label: 'Laboratory', val: todaysRevenueByType.laboratory, color: 'text-[#8B5CF6]' },
                { label: 'Pharmacy', val: todaysRevenueByType.pharmacy, color: 'text-[#10B981]' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between rounded-xl bg-[#F4F7FD] p-3 text-xs">
                  <span className="font-semibold text-[#142B55]">{item.label}</span>
                  <span className={`font-bold ${item.color}`}>{(item.val / 100).toFixed(2)} ETB</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
            <h2 className="text-base font-bold text-[#142B55]">Outstanding Invoices</h2>
            <p className="text-xs text-[#64748B]">Unpaid invoices grouped by type</p>
            <div className="mt-4 space-y-2.5">
              {Object.entries(outstandingByType).map(([key, list]) => {
                const total = list.reduce((s, i) => s + (i.totalAmount || 0), 0);
                const isOpen = expandedGroup === key;
                return (
                  <div key={key} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setExpandedGroup(isOpen ? null : key)}
                      className="flex w-full items-center justify-between text-left"
                    >
                      <span className="flex items-center gap-1.5 font-semibold capitalize text-[#142B55]">
                        {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        {key} ({list.length})
                      </span>
                      <span className="font-bold text-amber-700">{(total / 100).toFixed(2)} ETB</span>
                    </button>
                    {isOpen && list.length > 0 && (
                      <div className="mt-2 space-y-1.5 border-t pt-2">
                        {list.slice(0, 5).map((inv) => (
                          <div key={inv._id} className="flex items-center justify-between text-[11px] text-[#64748B]">
                            <span>{inv.invoiceNumber || inv._id.slice(-6)}</span>
                            <button
                              onClick={() => navigate('/cashier/payments')}
                              className="font-semibold text-[#1677F2] hover:underline"
                            >
                              Collect
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
