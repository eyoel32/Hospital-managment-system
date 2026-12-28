import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Pill } from 'lucide-react';
import { pharmacyApi } from '../../api/pharmacy.api';

export function AdminPharmacy() {
  const { data: medicines = [], isLoading, isError } = useQuery({
    queryKey: ['admin', 'medicines'],
    queryFn: () => pharmacyApi.listMedicines(),
  });

  const { data: unavailableReports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ['pharmacy', 'unavailable-reports'],
    queryFn: pharmacyApi.listUnavailableReports,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Pharmacy Monitoring</h1>
        <p className="text-sm text-[#64748B]">
          Unavailable medicine reports from pharmacist reviews and medicine catalog overview
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#142B55]">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          Unavailable Medicines Reports ({unavailableReports.length})
        </h2>
        <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
          {reportsLoading ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              Loading unavailable medicine reports...
            </div>
          ) : unavailableReports.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              No unavailable medicine reports submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Patient &amp; MRN</th>
                    <th className="px-5 py-3">Doctor</th>
                    <th className="px-5 py-3">Prescription Ref</th>
                    <th className="px-5 py-3">Unavailable Medicines</th>
                    <th className="px-5 py-3">Pharmacist</th>
                    <th className="px-5 py-3">Review Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unavailableReports.map((rep) => {
                    const unavailItems = (rep.items || []).filter(
                      (i) =>
                        ['unavailable', 'not_available', 'partially_available'].includes(
                          i.availability
                        ) ||
                        (i.availability === 'available' && i.confirmedQuantity < i.quantity)
                    );
                    return (
                      <tr key={rep._id} className="align-top hover:bg-[#F4F7FD]/50">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#142B55]">
                            {rep.patient ? `${rep.patient.firstName} ${rep.patient.lastName}` : '—'}
                          </p>
                          <p className="font-mono text-xs text-[#1677F2]">
                            {rep.patient?.patientNumber || '—'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#475569]">
                          Dr. {rep.doctor?.user?.fullName || '—'}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-[#64748B]">
                          #{String(rep._id).slice(-6).toUpperCase()}
                        </td>
                        <td className="px-5 py-3.5 text-xs">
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
                        <td className="px-5 py-3.5 text-xs text-[#475569]">
                          {rep.reviewedBy?.fullName || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#64748B]">
                          {rep.reviewedAt ? new Date(rep.reviewedAt).toLocaleString() : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-[#142B55]">Medicine Catalog</h2>
        <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-[#64748B]">Loading medicines...</div>
          ) : isError ? (
            <div className="p-8 text-center text-sm text-[#EF4444]">Failed to load medicines.</div>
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
                    <th className="px-5 py-3">Strength / Form</th>
                    <th className="px-5 py-3">Reference Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medicines.map((m) => (
                    <tr key={m._id} className="hover:bg-[#F4F7FD]/50">
                      <td className="px-5 py-3.5 font-medium text-[#142B55]">{m.name}</td>
                      <td className="px-5 py-3.5 text-[#64748B]">
                        {[m.strength, m.dosageForm].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td className="px-5 py-3.5 text-[#64748B]">
                        ETB {((m.unitPrice ?? 0) / 100).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
