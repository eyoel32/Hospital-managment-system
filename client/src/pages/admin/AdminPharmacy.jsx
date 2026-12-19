import { useQuery } from '@tanstack/react-query';
import { Pill } from 'lucide-react';
import { pharmacyApi } from '../../api/pharmacy.api';

export function AdminPharmacy() {
  const { data: medicines = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'medicines'],
    queryFn: () => pharmacyApi.listMedicines(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Pharmacy Monitoring</h1>
        <p className="text-sm text-[#64748B]">Monitor medicine inventory, stock levels, and reorder thresholds</p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading medicine inventory...</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-[#EF4444]">Failed to load medicine inventory.</div>
        ) : medicines.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Pill className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-[#142B55]">No medicines found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Unit Price</th>
                  <th className="px-5 py-3">Reorder Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((m) => (
                  <tr key={m._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-5 py-3.5 font-medium text-[#142B55]">{m.name}</td>
                    <td className="px-5 py-3.5 text-[#64748B]">{m.category || '—'}</td>
                    <td className="px-5 py-3.5 text-[#64748B]">ETB {m.unitPrice ?? 0}</td>
                    <td className="px-5 py-3.5 text-[#64748B]">{m.reorderLevel ?? 0}</td>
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
