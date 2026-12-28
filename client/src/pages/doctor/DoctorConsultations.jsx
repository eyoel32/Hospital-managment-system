import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Search, Stethoscope } from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorConsultations() {
  const navigate = useNavigate();
  const { searchQuery = '' } = useOutletContext() || {};
  const [statusFilter, setStatusFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'doctor'],
    queryFn: dashboardApi.getStats,
  });
  const list = data?.recentConsultations || [];

  const filtered = useMemo(() => {
    const q = (localSearch || searchQuery).trim().toLowerCase();
    return list.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      const name = c.patient ? `${c.patient.firstName} ${c.patient.lastName}`.toLowerCase() : '';
      const dx = `${c.finalDiagnosis || ''} ${c.initialDiagnosis || ''}`.toLowerCase();
      return name.includes(q) || dx.includes(q);
    });
  }, [list, statusFilter, localSearch, searchQuery]);

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'in_progress', label: 'In Progress' },
    { id: 'awaiting_results', label: 'Awaiting Results' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Consultations</h1>
        <p className="text-sm text-[#64748B]">Search, filter, and open patient consultations</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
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
            placeholder="Search patient or diagnosis..."
            className="w-64 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <p className="text-sm text-[#64748B]">Loading consultations...</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <Stethoscope className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm text-[#64748B]">No consultations match your filters.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => navigate(`/doctor/consultations/${c._id}`)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm transition hover:bg-[#F4F7FD]"
              >
                <div>
                  <p className="font-semibold text-[#142B55]">
                    {c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : '—'}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {c.finalDiagnosis || c.initialDiagnosis || 'No diagnosis yet'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={c.status} />
                  <span className="text-xs font-semibold text-[#1677F2]">Open</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
