import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { pharmacyApi } from '../../api/pharmacy.api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorPrescriptions() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { searchQuery = '' } = useOutletContext() || {};
  const [statusFilter, setStatusFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const itemRefs = useRef({});

  const { data: prescriptions = [], isLoading } = useQuery({
    queryKey: ['doctor', 'prescriptions'],
    queryFn: () => pharmacyApi.listPrescriptions(),
  });

  useEffect(() => {
    const rxId = searchParams.get('prescriptionId');
    if (!rxId || isLoading || prescriptions.length === 0) return;

    const target = prescriptions.find((p) => String(p._id) === String(rxId));
    if (!target) return;

    setStatusFilter('all');
    setLocalSearch('');
    setOpenId(target._id);
    setHighlightedId(String(target._id));

    const next = new URLSearchParams(searchParams);
    next.delete('prescriptionId');
    setSearchParams(next, { replace: true });

    requestAnimationFrame(() => {
      itemRefs.current[target._id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [searchParams, isLoading, prescriptions, setSearchParams]);

  const filtered = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    return prescriptions.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      const name = p.patient ? `${p.patient.firstName} ${p.patient.lastName}`.toLowerCase() : '';
      const meds = (p.items || []).map((i) => i.medicineName).join(' ').toLowerCase();
      return name.includes(q) || meds.includes(q);
    });
  }, [prescriptions, statusFilter, localSearch, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Prescriptions</h1>
        <p className="text-sm text-[#64748B]">Search and expand prescriptions sent to pharmacy</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'sent_to_pharmacy', label: 'Sent' },
            { id: 'preparing', label: 'Preparing' },
            { id: 'dispensed', label: 'Dispensed' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-[#1677F2] text-white'
                  : 'bg-white text-[#64748B] ring-1 ring-slate-200 hover:text-[#142B55]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search patient or medicine..."
            className="w-64 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <p className="text-sm text-[#64748B]">Loading prescriptions...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-[#64748B]">No prescriptions found.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map((p) => {
              const isOpen = openId === p._id;
              const isHighlighted = String(p._id) === highlightedId;
              return (
                <div
                  key={p._id}
                  ref={(el) => {
                    if (el) itemRefs.current[p._id] = el;
                  }}
                  className={`overflow-hidden rounded-xl ${
                    isHighlighted ? 'ring-2 ring-[#1677F2]' : 'ring-1 ring-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : p._id)}
                    className="flex w-full items-center justify-between bg-[#F4F7FD] px-4 py-3 text-left text-sm"
                  >
                    <div className="flex items-center gap-2">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400" />
                      )}
                      <div>
                        <p className="font-semibold text-[#142B55]">
                          {p.patient ? `${p.patient.firstName} ${p.patient.lastName}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {p.items?.map((i) => `${i.medicineName} x${i.quantity}`).join(', ')}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </button>
                  {isOpen && (
                    <div className="space-y-2 p-4 text-xs">
                      {(p.items || []).map((item, idx) => (
                        <div key={idx} className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#142B55]">{item.medicineName}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[#64748B]">Qty {item.quantity}</span>
                              {item.availability && item.availability !== 'pending' && (
                                <StatusBadge status={item.availability} />
                              )}
                            </div>
                          </div>
                          {['partially_available', 'unavailable', 'not_available'].includes(
                            item.availability
                          ) && (
                            <p className="mt-1 rounded bg-red-50 px-2 py-1 text-[11px] text-red-700">
                              Available: {item.confirmedQuantity ?? 0} • Unavailable:{' '}
                              {item.unavailableQuantity ??
                                Math.max(0, item.quantity - (item.confirmedQuantity ?? 0))}
                              {item.unavailabilityReason ? ` — ${item.unavailabilityReason}` : ''}
                            </p>
                          )}
                        </div>
                      ))}
                      {p.consultation && (
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/consultations/${p.consultation}`)}
                          className="text-xs font-semibold text-[#1677F2] hover:underline"
                        >
                          Open consultation
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
