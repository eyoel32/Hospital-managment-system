import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import { laboratoryApi } from '../../api/laboratory.api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorLabResults() {
  const navigate = useNavigate();
  const { searchQuery = '' } = useOutletContext() || {};
  const [statusFilter, setStatusFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['doctor', 'lab-requests'],
    queryFn: () => laboratoryApi.listRequests(),
  });

  const filtered = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      const name = r.patient ? `${r.patient.firstName} ${r.patient.lastName}`.toLowerCase() : '';
      const tests = (r.tests || []).map((t) => t.testName).join(' ').toLowerCase();
      return name.includes(q) || tests.includes(q) || (r.patient?.patientNumber || '').toLowerCase().includes(q);
    });
  }, [requests, statusFilter, localSearch, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Laboratory Results</h1>
        <p className="text-sm text-[#64748B]">Filter, expand, and review released laboratory results</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'processing', label: 'Processing' },
            { id: 'released', label: 'Released' },
            { id: 'awaiting_payment', label: 'Awaiting Payment' },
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
            placeholder="Search patient or test..."
            className="w-64 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <p className="text-sm text-[#64748B]">Loading laboratory results...</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-[#64748B]">No laboratory requests found.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map((r) => {
              const isOpen = openId === r._id;
              return (
                <div key={r._id} className="overflow-hidden rounded-xl ring-1 ring-slate-100">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : r._id)}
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
                          {r.patient ? `${r.patient.firstName} ${r.patient.lastName}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {r.tests?.map((t) => t.testName).join(', ')}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </button>
                  {isOpen && (
                    <div className="space-y-3 p-4">
                      {r.status === 'released' && r.tests?.length > 0 ? (
                        <div className="rounded-xl bg-[#F4F7FD] p-3 text-xs text-[#142B55]">
                          {r.tests.map((t, idx) => (
                            <div key={idx} className="flex justify-between py-0.5">
                              <span className="font-medium">{t.testName}</span>
                              <span>
                                {t.result || '—'} {t.unit || ''}{' '}
                                {t.referenceRange ? `(${t.referenceRange})` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#64748B]">Results are not released yet.</p>
                      )}
                      {r.consultation && (
                        <button
                          type="button"
                          onClick={() => navigate(`/doctor/consultations/${r.consultation}`)}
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
