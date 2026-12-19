import { useQuery } from '@tanstack/react-query';
import { billingApi } from '../../api/billing.api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';

export function Payments() {
  const { data, isLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: () => billingApi.listPayments(),
  });

  const columns = [
    {
      key: 'paidAt',
      label: 'Date',
      render: (row) => new Date(row.paidAt).toLocaleString(),
    },
    {
      key: 'invoice',
      label: 'Invoice #',
      render: (row) => row.invoice?.invoiceNumber || '-',
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName}` : '-',
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (row) => (row.amount / 100).toFixed(2),
    },
    {
      key: 'method',
      label: 'Method',
      render: (row) => <span className="capitalize">{row.method.replace('_', ' ')}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'receivedBy',
      label: 'Cashier',
      render: (row) => row.receivedBy?.fullName || '-',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Payment History</h1>
        <p className="text-sm text-slate-500">All recorded hospital payments</p>
      </div>
      <DataTable columns={columns} data={data?.items} isLoading={isLoading} />
    </div>
  );
}
