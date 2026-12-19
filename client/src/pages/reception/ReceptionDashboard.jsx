import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Lock,
  Unlock,
  UserPlus,
  Calendar,
  Clock,
  Stethoscope,
  BellRing,
} from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/common/StatCard';

const STAGE_STYLES = {
  'At Cashier': 'bg-amber-50 text-amber-700 ring-amber-200',
  'Waiting for Doctor': 'bg-blue-50 text-blue-700 ring-blue-200',
  'With Doctor': 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  'In Lab': 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  'Awaiting Doctor Review': 'bg-violet-50 text-violet-700 ring-violet-200',
  'At Pharmacy': 'bg-purple-50 text-purple-700 ring-purple-200',
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

function getWaitMinutes(isoDate) {
  if (!isoDate) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
}

export function ReceptionDashboard() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All Today');
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', 'reception'],
    queryFn: dashboardApi.getStats,
    refetchInterval: 15000,
  });

  const handleUnlock = async (e) => {
    e.preventDefault();
    setUnlockError('');
    try {
      await login({ email: user?.email, password: unlockPassword });
      setIsLocked(false);
      setUnlockPassword('');
    } catch {
      setUnlockError('Invalid password. Please try again.');
    }
  };

  if (isLocked) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-lg ring-1 ring-slate-200"
        >
          <div className="flex items-center gap-3 text-[#142B55]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1677F2]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Reception Desk Locked</h2>
              <p className="text-xs text-[#64748B]">{user?.fullName}</p>
            </div>
          </div>
          {unlockError && <p className="text-xs font-medium text-red-600">{unlockError}</p>}
          <input
            type="password"
            required
            placeholder="Enter your password to unlock..."
            value={unlockPassword}
            onChange={(e) => setUnlockPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
          />
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1677F2] py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
          >
            <Unlock className="h-4 w-4" /> Unlock Desk
          </button>
        </form>
      </div>
    );
  }

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading reception dashboard...</div>;
  if (isError) return <div className="p-6 text-sm text-red-600">Failed to load dashboard.</div>;

  const kpis = data?.kpis || {};
  const liveFlow = data?.liveFlow || [];
  const doctors = data?.doctors || [];
  const upcomingFollowUps = data?.upcomingFollowUps || [];

  const stages = [
    'All Today',
    'At Cashier',
    'Waiting for Doctor',
    'With Doctor',
    'In Lab',
    'Awaiting Doctor Review',
    'Completed',
  ];

  const filteredFlow = liveFlow.filter((row) => {
    const matchesStage = stageFilter === 'All Today' || row.stage === stageFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      row.patient?.firstName?.toLowerCase().includes(q) ||
      row.patient?.lastName?.toLowerCase().includes(q) ||
      row.patient?.patientNumber?.toLowerCase().includes(q) ||
      row.patient?.phone?.includes(q);
    return matchesStage && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#142B55]">Reception Dashboard</h1>
          <p className="text-xs text-[#64748B]">
            Front Desk: <span className="font-semibold text-[#142B55]">{user?.fullName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, MRN, +251..."
              className="w-56 rounded-xl border border-slate-200 bg-[#F4F7FD] py-2 pl-9 pr-3 text-xs focus:border-[#1677F2] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            onClick={() => navigate('/reception/register')}
            className="flex items-center gap-1.5 rounded-xl bg-[#1677F2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600"
          >
            <UserPlus className="h-3.5 w-3.5" /> Register Patient
          </button>
          <button
            onClick={() => navigate('/reception/appointments')}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#142B55] hover:bg-slate-50"
          >
            <Calendar className="h-3.5 w-3.5" /> Today&apos;s Appointments
          </button>
          <button
            onClick={() => setIsLocked(true)}
            className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            <Lock className="h-3.5 w-3.5" /> Lock Desk
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="New Registrations Today" value={kpis.newRegistrationsToday ?? 0} accent="blue" />
        <StatCard label="Waiting at Cashier" value={kpis.waitingAtCashier ?? 0} accent="amber" />
        <StatCard label="Waiting for Doctor" value={kpis.waitingForDoctor ?? 0} accent="purple" />
        <StatCard
          label="Follow-Ups (Arrived / Sched)"
          value={`${kpis.followUpsArrivedToday ?? 0} / ${kpis.followUpsScheduledToday ?? 0}`}
          accent="blue"
        />
        <StatCard label="Completed Visits Today" value={kpis.completedVisitsToday ?? 0} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="space-y-4 lg:col-span-3">
          <div className="flex flex-wrap gap-2">
            {stages.map((st) => {
              const count =
                st === 'All Today' ? liveFlow.length : liveFlow.filter((f) => f.stage === st).length;
              return (
                <button
                  key={st}
                  onClick={() => setStageFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    stageFilter === st
                      ? 'bg-[#1677F2] text-white'
                      : 'bg-white text-[#64748B] ring-1 ring-slate-200 hover:text-[#142B55]'
                  }`}
                >
                  {st} ({count})
                </button>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">MRN / Visit</th>
                    <th className="px-4 py-3">Patient & Phone</th>
                    <th className="px-4 py-3">Doctor & Room</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Clinical Stage</th>
                    <th className="px-4 py-3">Wait Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredFlow.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-[#64748B]">
                        No active visits match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredFlow.map((row) => {
                      const mins = getWaitMinutes(row.stageEnteredAt);
                      const waitColor =
                        mins > 45 ? 'text-red-600 font-bold' : mins > 20 ? 'text-amber-600 font-semibold' : 'text-[#64748B]';
                      return (
                        <tr key={row._id} className="hover:bg-[#F4F7FD]/50">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1677F2]">
                            {row.patient?.patientNumber || row.appointmentNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#142B55]">
                              {row.patient ? `${row.patient.firstName} ${row.patient.lastName}` : '—'}
                            </p>
                            <p className="text-xs text-[#64748B]">{row.patient?.phone || '—'}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">
                            <p className="font-medium text-[#142B55]">{row.doctor?.fullName || '—'}</p>
                            <p>{row.doctor?.room || 'Room 101'}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                row.paymentCleared
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {row.paymentCleared ? 'Cleared (Paid)' : 'Pending Cashier'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                                STAGE_STYLES[row.stage] || 'bg-slate-50 text-slate-700 ring-slate-200'
                              }`}
                            >
                              {row.stage}
                            </span>
                          </td>
                          <td className={`px-4 py-3 text-xs ${waitColor}`}>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" /> {mins}m
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#142B55]">
              <Stethoscope className="h-4 w-4 text-[#1677F2]" /> Doctor Availability
            </h2>
            <div className="mt-4 space-y-3">
              {doctors.map((doc) => (
                <div key={doc._id} className="rounded-xl bg-[#F4F7FD] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#142B55]">{doc.fullName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        doc.availability === 'Available'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {doc.availability}
                    </span>
                  </div>
                  <p className="mt-1 text-[#64748B]">
                    {doc.department} • {doc.room} • Queue: {doc.waitingCount}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#142B55]">
              <BellRing className="h-4 w-4 text-[#F59E0B]" /> Upcoming Follow-Ups
            </h2>
            <div className="mt-4 space-y-3">
              {upcomingFollowUps.length === 0 ? (
                <p className="text-xs text-[#64748B]">No upcoming alerts.</p>
              ) : (
                upcomingFollowUps.map((f) => (
                  <div key={f._id} className="rounded-xl border border-slate-200 p-3 text-xs">
                    <p className="font-semibold text-[#142B55]">
                      {f.patient?.firstName} {f.patient?.lastName}
                    </p>
                    <p className="text-[#64748B]">
                      {f.startTime} • {f.doctor?.fullName}
                    </p>
                    <button
                      onClick={() => navigate('/reception/appointments')}
                      className="mt-2 text-[11px] font-semibold text-[#1677F2] hover:underline"
                    >
                      Check In & Open Appointment
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
