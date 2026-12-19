import { useQuery } from '@tanstack/react-query';
import { pharmacyApi } from '../../api/pharmacy.api';
import { DataTable } from '../../components/common/DataTable';

export function Dispensing() {
  const { data: dispensings, isLoading } = useQuery({
    queryKey: ['dispensings'],
    queryFn: pharmacyApi.listDispensings,
  });

  const columns = [
    {
      key: 'dispensedAt',
      label: 'Dispensed At',
      render: (row) => new Date(row.dispensedAt).toLocaleString(),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) =>
        row.patient ? `${row.patient.firstName} ${row.patient.lastName}` : '-',
    },
    {
      key: 'invoice',
      label: 'Invoice #',
      render: (row) => row.invoice?.invoiceNumber || '-',
    },
    {
      key: 'pharmacist',
      label: 'Pharmacist',
      render: (row) => row.pharmacist?.fullName || '-',
    },
    {
      key: 'items',
      label: 'Items Supplied',
      render: (row) => `${row.items?.length || 0} batch line(s)`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dispensing History</h1>
        <p className="text-sm text-slate-500">Completed medicine dispensings with batch traceability</p>
      </div>
      <DataTable columns={columns} data={dispensings} isLoading={isLoading} />
    </div>
  );
}
