
import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { billingApi } from '../../api/billing.api';

export function AdminBilling() {
  const { data: invoices = [], isLoading: invLoading, isError: invError } = useQuery({
    queryKey: ['admin', 'invoices'],
    queryFn: async () => {
      const response = await billingApi.listInvoices();
      const items = response?.data?.data?.items;
      return Array.isArray(items) ? items : [];
    },
  });

  const { data: payments = [], isLoading: payLoading, isError: payError } = useQuery({
    queryKey: ['admin', 'payments'],
    queryFn: async () => {
      const response = await billingApi.listPayments();
      const items = response?.data?.data?.items;
      return Array.isArray(items) ? items : [];
    },
  });

  const totalRevenue = payments.reduce(
    (sum, p) => sum + (p.amount || 0),
    0
  );

  const outstanding = invoices.reduce(
    (sum, inv) =>
      sum + Math.max(0, (inv.totalAmount || 0) - (inv.paidAmount || 0)),
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">
          Billing & Payments
        </h1>
        <p className="text-sm text-[#64748B]">
          Monitor invoices, payment history, and outstanding balances
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <p className="text-xs font-medium text-[#64748B]">Total Collected</p>
          <p className="mt-2 text-2xl font-bold text-[#10B981]">
            ETB {totalRevenue.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <p className="text-xs font-medium text-[#64748B]">Outstanding Balance</p>
          <p className="mt-2 text-2xl font-bold text-[#EF4444]">
            ETB {outstanding.toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <p className="text-xs font-medium text-[#64748B]">Total Invoices</p>
          <p className="mt-2 text-2xl font-bold text-[#142B55]">
            {invoices.length}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-[#142B55]">
            Recent Invoices
          </h2>
        </div>

        {invLoading || payLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            Loading billing records...
          </div>
        ) : invError || payError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">
            Failed to load billing records.
          </div>
        ) : invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <CreditCard className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">
              No invoices found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Paid</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {invoices.slice(0, 20).map((inv) => (
                  <tr key={inv._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#1677F2]">
                      {inv.invoiceNumber || inv._id.slice(-6)}
                    </td>

                    <td className="px-5 py-3.5 font-medium text-[#142B55]">
                      ETB {inv.totalAmount ?? 0}
                    </td>

                    <td className="px-5 py-3.5 text-[#64748B]">
                      ETB {inv.paidAmount ?? 0}
                    </td>

                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-[#1677F2]">
                        {inv.status?.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
