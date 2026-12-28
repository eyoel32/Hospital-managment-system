import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { patientsApi } from '../../api/patients.api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorPatientHistory() {
  const { searchQuery = '' } = useOutletContext() || {};
  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [dateFilter, setDateFilter] = useState('');
  const effectiveSearch = search || searchQuery;

  const { data, isLoading } = useQuery({
    queryKey: ['doctor', 'patients', effectiveSearch],
    queryFn: () => patientsApi.list(effectiveSearch ? { search: effectiveSearch } : {}),
  });
  const patients = Array.isArray(data) ? data : data?.items || [];

  const { data: history, isLoading: histLoading } = useQuery({
    queryKey: ['doctor', 'clinical-history', selectedPatient?._id],
    queryFn: () => patientsApi.getClinicalHistory(selectedPatient._id),
    enabled: Boolean(selectedPatient?._id),
  });

  const consultations = (history?.consultations || []).filter((c) => {
    if (!dateFilter || !c.createdAt) return true;
    return new Date(c.createdAt).toISOString().split('T')[0] === dateFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#142B55]">Patient History</h1>
          <p className="text-sm text-[#64748B]">Search and review longitudinal clinical records</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, MRN, or phone..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <p className="text-sm text-[#64748B]">Loading patients...</p>
        ) : patients.length === 0 ? (
          <p className="text-sm text-[#64748B]">No patients found.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {patients.map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => setSelectedPatient(p)}
                className="flex w-full items-center justify-between rounded-xl px-2 py-3 text-left text-sm transition hover:bg-[#F4F7FD]"
              >
                <div>
                  <p className="font-semibold text-[#142B55]">{p.firstName} {p.lastName}</p>
                  <p className="text-xs text-[#64748B]">{p.patientNumber} • {p.phone}</p>
                </div>
                <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1677F2]">
                  View Clinical History
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {selectedPatient && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          onClick={() => setSelectedPatient(null)}
        >
          <div
            className="w-full max-w-xl overflow-y-auto bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#142B55]">
                  {selectedPatient.firstName} {selectedPatient.lastName}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {selectedPatient.patientNumber} • {selectedPatient.gender} • {selectedPatient.phone}
                </p>
              </div>
              <button onClick={() => setSelectedPatient(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-[#64748B]">Consultation Timeline</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
              />
            </div>

            {histLoading ? (
              <p className="mt-4 text-sm text-[#64748B]">Loading clinical history...</p>
            ) : (
              <div className="mt-4 space-y-4">
                {consultations.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No consultations found.</p>
                ) : (
                  consultations.map((c) => (
                    <div key={c._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#142B55]">
                          {new Date(c.createdAt).toLocaleDateString()} • {c.doctor?.fullName || 'Doctor'}
                        </span>
                        <StatusBadge status={c.status} />
                      </div>
                      {c.symptoms && <p><span className="font-semibold">Symptoms:</span> {c.symptoms}</p>}
                      {c.initialDiagnosis && <p><span className="font-semibold">Initial Dx:</span> {c.initialDiagnosis}</p>}
                      {c.finalDiagnosis && <p><span className="font-semibold">Final Dx:</span> {c.finalDiagnosis}</p>}
                      {c.treatmentPlan && <p><span className="font-semibold">Plan:</span> {c.treatmentPlan}</p>}
                    </div>
                  ))
                )}

                {history?.labRequests?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-xs font-semibold uppercase text-[#64748B]">Released Lab Results</h3>
                    {history.labRequests.map((l) => (
                      <div key={l._id} className="rounded-xl bg-[#F4F7FD] p-3 text-xs">
                        {l.tests?.map((t, i) => (
                          <div key={i} className="flex justify-between">
                            <span className="font-medium">{t.testName}</span>
                            <span>{t.result || '—'} {t.unit || ''}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {history?.prescriptions?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-xs font-semibold uppercase text-[#64748B]">Prescriptions</h3>
                    {history.prescriptions.map((rx) => (
                      <div key={rx._id} className="rounded-xl border p-3 text-xs">
                        {rx.items?.map((i) => `${i.medicineName} x${i.quantity}`).join(', ')}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
