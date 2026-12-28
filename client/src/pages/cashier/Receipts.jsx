import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Printer, Eye, X, Receipt } from 'lucide-react';
import { billingApi } from '../../api/billing.api';

const PAGE_SIZE = 10;

export function Receipts() {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['cashier', 'receipts'],
    queryFn: () => billingApi.listPayments(),
  });

  const payments = Array.isArray(data) ? data : data?.items || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (p.status && p.status !== 'successful') return false;
      const pDate = p.paidAt || p.createdAt;
      if (dateFilter && pDate) {
        if (new Date(pDate).toISOString().split('T')[0] !== dateFilter) return false;
      }
      if (q) {
        const rcp = (p.receiptNumber || `RCP-${p._id.slice(-6).toUpperCase()}`).toLowerCase();
        const name = p.patient
          ? `${p.patient.firstName || ''} ${p.patient.lastName || ''}`.toLowerCase()
          : '';
        const mrn = (p.patient?.patientNumber || '').toLowerCase();
        if (!rcp.includes(q) && !name.includes(q) && !mrn.includes(q)) return false;
      }
      return true;
    });
  }, [payments, search, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const getReceiptNo = (p) => p.receiptNumber || `RCP-${p._id.slice(-6).toUpperCase()}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Payment Receipts</h1>
        <p className="text-sm text-[#64748B]">View, print, and download official payment receipts</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search receipt #, patient, or MRN..."
            className="w-72 rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#1677F2] focus:outline-none"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        />
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading receipts...</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-red-600">Failed to load receipts.</div>
        ) : paginated.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Receipt className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">No receipts found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Invoice #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Amount (ETB)</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((p) => (
                  <tr key={p._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1677F2]">
                      {getReceiptNo(p)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                      {p.invoice?.invoiceNumber || p.invoice?._id?.slice(-6).toUpperCase() || '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#142B55]">
                      {p.patient ? `${p.patient.firstName} ${p.patient.lastName}` : '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#142B55]">
                      {((p.amount || 0) / 100).toFixed(2)} ETB
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#64748B]">
                      {p.method?.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {new Date(p.paidAt || p.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelectedReceipt(p)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1677F2] hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" /> View / Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-[#64748B]">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40">Prev</button>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border bg-white px-3 py-1 disabled:opacity-40">Next</button>
        </div>
      </div>

      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#142B55]">HMS Clinic — Official Receipt</h2>
                <p className="font-mono text-xs text-[#1677F2]">{getReceiptNo(selectedReceipt)}</p>
              </div>
              <button onClick={() => setSelectedReceipt(null)} className="print:hidden">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-[#64748B]">Patient:</span><span className="font-semibold text-[#142B55]">{selectedReceipt.patient ? `${selectedReceipt.patient.firstName} ${selectedReceipt.patient.lastName}` : '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#64748B]">MRN:</span><span>{selectedReceipt.patient?.patientNumber || '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#64748B]">Invoice #:</span><span>{selectedReceipt.invoice?.invoiceNumber || '—'}</span></div>
              <div className="flex justify-between"><span className="text-[#64748B]">Amount Paid:</span><span className="font-bold text-emerald-700">{((selectedReceipt.amount || 0) / 100).toFixed(2)} ETB</span></div>
              <div className="flex justify-between"><span className="text-[#64748B]">Method:</span><span className="capitalize">{selectedReceipt.method?.replace('_', ' ')}</span></div>
              <div className="flex justify-between"><span className="text-[#64748B]">Date &amp; Time:</span><span>{new Date(selectedReceipt.paidAt || selectedReceipt.createdAt).toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-[#64748B]">Cashier:</span><span>{selectedReceipt.receivedBy?.fullName || 'Cashier'}</span></div>
            </div>
            <div className="mt-6 flex gap-2 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1677F2] py-2 text-xs font-semibold text-white hover:bg-blue-600"
              >
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="rounded-xl border px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
