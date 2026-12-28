import { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, FileText, Printer, CalendarPlus, CheckCircle2, X } from 'lucide-react';
import { consultationsApi } from '../../api/consultations.api';
import { appointmentsApi } from '../../api/appointments.api';
import { doctorsApi } from '../../api/doctors.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { StatusBadge } from '../../components/common/StatusBadge';

function getAddisTodayMs() {
  const offsetMs = 3 * 60 * 60 * 1000;
  const local = new Date(Date.now() + offsetMs);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
}

function getCountdownLabel(plan) {
  if (plan.status === 'completed') return { text: 'Completed', style: 'bg-emerald-50 text-emerald-700' };
  if (plan.status === 'rejected') return { text: 'Rejected', style: 'bg-red-50 text-red-700' };
  if (plan.status === 'cancelled') return { text: 'Cancelled', style: 'bg-slate-100 text-slate-600' };

  const targetDate = plan.appointment?.appointmentDate || plan.recommendedDate;
  if (!targetDate) return { text: plan.timeframe || 'Date TBD', style: 'bg-slate-100 text-slate-600' };

  const d = new Date(targetDate);
  const targetMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const diffDays = Math.round((targetMs - getAddisTodayMs()) / 86400000);

  if (diffDays === 0) return { text: 'Due Today', style: 'bg-amber-50 text-amber-700 font-bold' };
  if (diffDays === 1) return { text: 'Tomorrow', style: 'bg-blue-50 text-[#1677F2]' };
  if (diffDays > 1) return { text: `${diffDays} days remaining`, style: 'bg-blue-50 text-[#1677F2]' };
  return { text: `Overdue by ${Math.abs(diffDays)} days`, style: 'bg-red-50 text-red-700 font-bold' };
}

export function AppointmentBooking() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [highlightedId, setHighlightedId] = useState(null);
  const rowRefs = useRef({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dailyDate, setDailyDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa' }).format(new Date())
  );
  const [dailySearch, setDailySearch] = useState('');
  const [docModalPlan, setDocModalPlan] = useState(null);
  const [schedulePlan, setSchedulePlan] = useState(null);
  const [schedDoctorId, setSchedDoctorId] = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [schedStart, setSchedStart] = useState('09:00');
  const [schedEnd, setSchedEnd] = useState('09:30');
  const [schedPrice, setSchedPrice] = useState('300');
  const [actionModal, setActionModal] = useState(null); // { type: 'reject' | 'cancel', plan }
  const [actionReason, setActionReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data: plans = [], isLoading, isError } = useQuery({
    queryKey: ['reception', 'follow-ups'],
    queryFn: consultationsApi.listFollowUps,
    staleTime: STALE_TIME.QUEUE,
    refetchInterval: 60 * 1000,
  });

  const { data: doctorsData } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => doctorsApi.list(),
    staleTime: STALE_TIME.DOCTORS,
  });
  const doctors = Array.isArray(doctorsData) ? doctorsData : doctorsData?.items || [];

  const scheduleMutation = useMutation({
    mutationFn: consultationsApi.scheduleFollowUp,
    onSuccess: () => {
      setSchedulePlan(null);
      setErrorMsg('');
      setSuccessMsg('Follow-up appointment scheduled successfully.');
      queryClient.invalidateQueries({ queryKey: ['reception', 'follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'department-overview'] });
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.message || 'Failed to schedule follow-up.');
    },
  });

  const checkInMutation = useMutation({
    mutationFn: appointmentsApi.checkIn,
    onSuccess: () => {
      setSuccessMsg('Returning patient checked in to doctor queue.');
      queryClient.invalidateQueries({ queryKey: ['reception', 'follow-ups'] });
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.message || 'Check-in failed.');
    },
  });

  const decisionMutation = useMutation({
    mutationFn: ({ type, followUpPlanId, reason }) =>
      type === 'reject'
        ? consultationsApi.rejectFollowUp({ followUpPlanId, reason })
        : consultationsApi.cancelFollowUp({ followUpPlanId, reason }),
    onSuccess: (_data, vars) => {
      setActionModal(null);
      setActionReason('');
      setErrorMsg('');
      setSuccessMsg(
        vars.type === 'reject'
          ? 'Follow-up request rejected and doctor notified.'
          : 'Follow-up request cancelled and doctor notified.'
      );
      queryClient.invalidateQueries({ queryKey: ['reception', 'follow-ups'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'department-overview'] });
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.message || 'Failed to update follow-up request.');
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        const name = p.patient ? `${p.patient.firstName} ${p.patient.lastName}`.toLowerCase() : '';
        const mrn = (p.patient?.patientNumber || '').toLowerCase();
        if (!name.includes(q) && !mrn.includes(q)) return false;
      }
      return true;
    });
  }, [plans, search, statusFilter]);

  const dailyAppointments = useMemo(() => {
    const q = dailySearch.trim().toLowerCase();
    return plans
      .filter((p) => {
        if (!p.appointment?.appointmentDate) return false;
        const apptAddis = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Africa/Addis_Ababa',
        }).format(new Date(p.appointment.appointmentDate));
        if (apptAddis !== dailyDate) return false;
        if (q) {
          const first = (p.patient?.firstName || '').toLowerCase();
          const last = (p.patient?.lastName || '').toLowerCase();
          const full = `${first} ${last}`.trim();
          if (!first.includes(q) && !last.includes(q) && !full.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.appointment?.startTime || '').localeCompare(b.appointment?.startTime || ''));
  }, [plans, dailyDate, dailySearch]);

  const openScheduleModal = (plan) => {
    setSchedulePlan(plan);
    setSchedDoctorId(plan.doctor?._id || '');
    setSchedDate(
      plan.recommendedDate
        ? new Date(plan.recommendedDate).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0]
    );
    setErrorMsg('');
  };

  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (!requestId || isLoading || plans.length === 0) return;

    const target = plans.find((p) => String(p._id) === String(requestId));
    if (!target) return;

    setStatusFilter('all');
    setSearch('');
    setHighlightedId(String(target._id));

    if (target.status === 'pending_reception') {
      openScheduleModal(target);
    } else {
      setDocModalPlan(target);
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('requestId');
    setSearchParams(nextParams, { replace: true });

    requestAnimationFrame(() => {
      rowRefs.current[target._id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [searchParams, isLoading, plans, setSearchParams]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Follow-Up Check-Up Management</h1>
        <p className="text-sm text-[#64748B]">
          Receive doctor-confirmed follow-up care plans, schedule appointments, and check in returning patients
        </p>
      </div>

      {successMsg && <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{successMsg}</div>}
      {errorMsg && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['all', 'pending_reception', 'scheduled', 'completed', 'rejected', 'cancelled'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize ${
                statusFilter === st
                  ? 'bg-[#1677F2] text-white'
                  : 'bg-white text-[#64748B] ring-1 ring-slate-200'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient name or MRN..."
            className="w-64 rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#1677F2] focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading follow-up requests...</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-red-600">Failed to load follow-up requests.</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No follow-up check-up requests found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Patient &amp; MRN</th>
                  <th className="px-4 py-3">Doctor &amp; Diagnosis</th>
                  <th className="px-4 py-3">Reason &amp; Priority</th>
                  <th className="px-4 py-3">Countdown</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((plan) => {
                  const countdown = getCountdownLabel(plan);
                  const isHighlighted = String(plan._id) === highlightedId;
                  return (
                    <tr
                      key={plan._id}
                      ref={(el) => {
                        if (el) rowRefs.current[plan._id] = el;
                      }}
                      className={`transition-colors hover:bg-[#F4F7FD]/50 ${
                        isHighlighted ? 'bg-blue-50/70 ring-2 ring-inset ring-[#1677F2]/40' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#142B55]">
                          {plan.patient ? `${plan.patient.firstName} ${plan.patient.lastName}` : '—'}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {plan.patient?.patientNumber} • {plan.patient?.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-[#142B55]">{plan.doctor?.fullName || '—'}</p>
                        <p className="text-[#64748B]">
                          {plan.consultation?.finalDiagnosis || plan.consultation?.initialDiagnosis || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="text-[#142B55]">{plan.reason}</p>
                        <span className="text-[11px] font-semibold uppercase text-amber-700">{plan.priority}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs ${countdown.style}`}>
                          {countdown.text}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={plan.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => setDocModalPlan(plan)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1677F2] hover:underline"
                          >
                            <FileText className="h-3.5 w-3.5" /> Document
                          </button>
                          {plan.status === 'pending_reception' && (
                            <>
                              <button
                                onClick={() => openScheduleModal(plan)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" /> Schedule
                              </button>
                              <button
                                onClick={() => {
                                  setActionModal({ type: 'reject', plan });
                                  setActionReason('');
                                  setErrorMsg('');
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {(plan.status === 'pending_reception' || plan.status === 'scheduled') && (
                            <button
                              onClick={() => {
                                setActionModal({ type: 'cancel', plan });
                                setActionReason('');
                                setErrorMsg('');
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                            >
                              Cancel
                            </button>
                          )}
                          {plan.status === 'scheduled' &&
                            plan.appointment?._id &&
                            plan.appointment?.status === 'confirmed' && (
                              <button
                                onClick={() => checkInMutation.mutate(plan.appointment._id)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Check In
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#142B55]">Daily Follow-Up Appointments</h2>
            <p className="text-xs text-[#64748B]">Scheduled follow-up check-ups for {dailyDate}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={dailySearch}
                onChange={(e) => setDailySearch(e.target.value)}
                placeholder="Search patient by name..."
                className="w-56 rounded-xl border border-slate-200 bg-[#F4F7FD] py-1.5 pl-8 pr-3 text-xs focus:border-[#1677F2] focus:bg-white focus:outline-none"
              />
            </div>
            <input
              type="date"
              value={dailyDate}
              onChange={(e) => setDailyDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-[#142B55]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F4F7FD] text-xs font-semibold uppercase text-[#64748B]">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Patient</th>
                <th className="px-4 py-2.5">MRN</th>
                <th className="px-4 py-2.5">Phone</th>
                <th className="px-4 py-2.5">Doctor</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dailyAppointments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs text-[#64748B]">
                    No follow-up appointments found for {dailyDate}.
                  </td>
                </tr>
              ) : (
                dailyAppointments.map((p) => (
                  <tr key={p._id} className="hover:bg-[#F4F7FD]/50">
                    <td className="px-4 py-3 text-xs font-semibold text-[#142B55]">
                      {p.appointment?.startTime} - {p.appointment?.endTime}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#142B55]">
                      {p.patient ? `${p.patient.firstName} ${p.patient.lastName}` : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#1677F2]">
                      {p.patient?.patientNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{p.patient?.phone || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#142B55]">{p.doctor?.fullName || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{p.reason}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.appointment?.status || p.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setDocModalPlan(p)}
                          className="text-xs font-semibold text-[#1677F2] hover:underline"
                        >
                          Document
                        </button>
                        {p.appointment?.status === 'confirmed' && (
                          <button
                            onClick={() => checkInMutation.mutate(p.appointment._id)}
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            Check In
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {docModalPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#142B55]">HMS Clinic — Clinical Follow-Up Document</h2>
                <p className="text-xs text-[#64748B]">Clinical recommendation (read-only)</p>
              </div>
              <button onClick={() => setDocModalPlan(null)} className="print:hidden">
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <p><span className="font-semibold">Patient:</span> {docModalPlan.patient?.firstName} {docModalPlan.patient?.lastName} ({docModalPlan.patient?.patientNumber})</p>
              <p><span className="font-semibold">Doctor:</span> {docModalPlan.doctor?.fullName}</p>
              <p><span className="font-semibold">Diagnosis:</span> {docModalPlan.consultation?.finalDiagnosis || docModalPlan.consultation?.initialDiagnosis || '—'}</p>
              <p><span className="font-semibold">Reason:</span> {docModalPlan.reason}</p>
              <p><span className="font-semibold">Recommended Date:</span> {docModalPlan.recommendedDate ? new Date(docModalPlan.recommendedDate).toLocaleDateString() : docModalPlan.timeframe || '—'}</p>
              <p><span className="font-semibold">Instructions:</span> {docModalPlan.instructions || '—'}</p>
              {docModalPlan.rejectionReason && (
                <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">
                  <span className="font-semibold">Rejection Reason:</span> {docModalPlan.rejectionReason}
                </p>
              )}
              {docModalPlan.cancellationReason && (
                <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                  <span className="font-semibold">Cancellation Reason:</span> {docModalPlan.cancellationReason}
                </p>
              )}
              <p><span className="font-semibold">Created:</span> {new Date(docModalPlan.createdAt).toLocaleString()}</p>
            </div>
            <div className="mt-6 flex gap-2 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1677F2] py-2 text-xs font-semibold text-white"
              >
                <Printer className="h-4 w-4" /> Print Document
              </button>
              <button onClick={() => setDocModalPlan(null)} className="rounded-xl border px-4 py-2 text-xs">Close</button>
            </div>
          </div>
        </div>
      )}

      {schedulePlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#142B55]">Schedule Follow-Up Check-Up</h3>
            <p className="text-xs text-[#64748B]">
              Patient: {schedulePlan.patient?.firstName} {schedulePlan.patient?.lastName} ({schedulePlan.patient?.patientNumber})
            </p>
            <div className="space-y-3 text-sm">
              <select
                value={schedDoctorId}
                onChange={(e) => setSchedDoctorId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>{d.fullName}</option>
                ))}
              </select>
              <input type="date" value={schedDate} onChange={(e) => setSchedDate(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={schedStart} onChange={(e) => setSchedStart(e.target.value)} className="rounded-xl border px-3 py-2 text-sm" />
                <input type="time" value={schedEnd} onChange={(e) => setSchedEnd(e.target.value)} className="rounded-xl border px-3 py-2 text-sm" />
              </div>
              <input
                type="number"
                value={schedPrice}
                onChange={(e) => setSchedPrice(e.target.value)}
                placeholder="Fee (ETB)"
                className="w-full rounded-xl border px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                disabled={scheduleMutation.isPending}
                onClick={() =>
                  scheduleMutation.mutate({
                    followUpPlanId: schedulePlan._id,
                    doctorId: schedDoctorId,
                    appointmentDate: schedDate,
                    startTime: schedStart,
                    endTime: schedEnd,
                    consultationPrice: Math.round(Number(schedPrice) * 100),
                  })
                }
                className="flex-1 rounded-xl bg-[#1677F2] py-2 text-xs font-semibold text-white"
              >
                {scheduleMutation.isPending ? 'Scheduling...' : 'Confirm Schedule'}
              </button>
              <button onClick={() => setSchedulePlan(null)} className="rounded-xl border px-4 py-2 text-xs">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#142B55]">
              {actionModal.type === 'reject'
                ? 'Reject Follow-Up Request'
                : 'Cancel Follow-Up Request'}
            </h3>
            <p className="text-xs text-[#64748B]">
              Patient: {actionModal.plan.patient?.firstName} {actionModal.plan.patient?.lastName} (
              {actionModal.plan.patient?.patientNumber})
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#142B55]">
                Reason for {actionModal.type === 'reject' ? 'rejection' : 'cancellation'} (optional)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Provide a reason to notify the requesting doctor..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                disabled={decisionMutation.isPending}
                onClick={() =>
                  decisionMutation.mutate({
                    type: actionModal.type,
                    followUpPlanId: actionModal.plan._id,
                    reason: actionReason,
                  })
                }
                className={`flex-1 rounded-xl py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  actionModal.type === 'reject'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {decisionMutation.isPending
                  ? 'Saving...'
                  : actionModal.type === 'reject'
                    ? 'Confirm Reject'
                    : 'Confirm Cancel'}
              </button>
              <button
                onClick={() => {
                  setActionModal(null);
                  setActionReason('');
                }}
                className="rounded-xl border px-4 py-2 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
