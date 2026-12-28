import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { consultationsApi } from '../../api/consultations.api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorFollowUps() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { searchQuery = '' } = useOutletContext() || {};
  const [statusFilter, setStatusFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const itemRefs = useRef({});

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['doctor', 'follow-ups'],
    queryFn: consultationsApi.listFollowUps,
  });

  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (!requestId || isLoading || plans.length === 0) return;

    const target = plans.find((p) => String(p._id) === String(requestId));
    if (!target) return;

    setStatusFilter('all');
    setLocalSearch('');
    setOpenId(target._id);
    setHighlightedId(String(target._id));

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('requestId');
    setSearchParams(nextParams, { replace: true });

    requestAnimationFrame(() => {
      itemRefs.current[target._id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [searchParams, isLoading, plans, setSearchParams]);

  const filtered = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    return plans.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      const name = p.patient ? `${p.patient.firstName} ${p.patient.lastName}`.toLowerCase() : '';
      return name.includes(q) || (p.reason || '').toLowerCase().includes(q);
    });
  }, [plans, statusFilter, localSearch, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Follow-Up Care Plans</h1>
        <p className="text-sm text-[#64748B]">
          Expand a plan for details. Reception schedules the actual appointment.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'pending_reception', label: 'Pending Reception' },
            { id: 'scheduled', label: 'Scheduled' },
            { id: 'completed', label: 'Completed' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'cancelled', label: 'Cancelled' },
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
            placeholder="Search patient or reason..."
            className="w-64 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <p className="text-sm text-[#64748B]">Loading follow-up care plans...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-[#64748B]">No follow-up care plans created yet.</p>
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
                  className={`overflow-hidden rounded-xl transition-all ${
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
                          Recommended:{' '}
                          {p.recommendedDate ? new Date(p.recommendedDate).toLocaleDateString() : '—'} • {p.reason}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </button>
                  {isOpen && (
                    <div className="space-y-2 p-4 text-xs text-[#64748B]">
                      {p.timeframe && <p><span className="font-semibold text-[#142B55]">Timeframe:</span> {p.timeframe}</p>}
                      {p.priority && (
                        <p>
                          <span className="font-semibold text-[#142B55]">Priority:</span>{' '}
                          <span className="capitalize">{p.priority}</span>
                        </p>
                      )}
                      {p.instructions && (
                        <p><span className="font-semibold text-[#142B55]">Instructions:</span> {p.instructions}</p>
                      )}
                      {p.rejectionReason && (
                        <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">
                          <span className="font-semibold">Rejection Reason:</span> {p.rejectionReason}
                        </p>
                      )}
                      {p.cancellationReason && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                          <span className="font-semibold">Cancellation Reason:</span> {p.cancellationReason}
                        </p>
                      )}
                      {p.consultation && (
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/consultations/${p.consultation?._id || p.consultation}`)}
                          className="font-semibold text-[#1677F2] hover:underline"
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
