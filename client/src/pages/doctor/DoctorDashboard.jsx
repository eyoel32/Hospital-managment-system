import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Clock,
  Stethoscope,
  FlaskConical,
  Calendar,
  ArrowRight,
} from 'lucide-react';
import { dashboardApi } from '../../api/dashboard.api';
import { useAuth } from '../../contexts/AuthContext';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';

export function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [focus, setFocus] = useState('queue');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard', 'doctor'],
    queryFn: dashboardApi.getStats,
    refetchInterval: 15000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-2xl bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-slate-200">
        <p className="text-sm text-red-600">Failed to load dashboard.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-xl bg-[#1677F2] px-4 py-2 text-xs font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const todaysQueueList = data?.todaysQueueList || [];
  const awaitingReviewList = data?.awaitingReviewList || [];
  const recentConsultations = data?.recentConsultations || [];
  const pendingLabReviewsList = data?.pendingLabReviewsList || [];
  const doctorProfile = data?.doctorProfile || {};

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const panels = {
    queue: todaysQueueList,
    waiting: todaysQueueList.filter((a) => a.status === 'waiting'),
    consult: todaysQueueList.filter((a) => a.status === 'in_consultation'),
    labs: pendingLabReviewsList,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl bg-gradient-to-r from-[#082B5C] to-[#1677F2] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold">
            Welcome, {doctorProfile.fullName || user?.fullName || 'Doctor'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-blue-100">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {todayFormatted}
            </span>
            {doctorProfile.specialization && (
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold">
                {doctorProfile.specialization}
              </span>
            )}
            {doctorProfile.room && (
              <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 font-semibold text-emerald-100">
                {doctorProfile.isActive ? 'Available' : 'Unavailable'} • {doctorProfile.room}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/doctor/queue')}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#142B55] hover:bg-blue-50"
        >
          Open Live Queue <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Today's Patient Queue"
          value={data.todaysQueue ?? 0}
          icon={Users}
          accent="blue"
          active={focus === 'queue'}
          onClick={() => setFocus('queue')}
        />
        <StatCard
          label="Waiting Patients"
          value={data.waitingPatients ?? 0}
          icon={Clock}
          accent="amber"
          active={focus === 'waiting'}
          onClick={() => setFocus('waiting')}
        />
        <StatCard
          label="Patients In Consultation"
          value={data.inConsultationPatients ?? 0}
          icon={Stethoscope}
          accent="purple"
          active={focus === 'consult'}
          onClick={() => setFocus('consult')}
        />
        <StatCard
          label="Pending Laboratory Reviews"
          value={data.pendingLabResults ?? 0}
          icon={FlaskConical}
          accent="emerald"
          active={focus === 'labs'}
          onClick={() => setFocus('labs')}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#142B55]">
              {focus === 'labs'
                ? 'Pending Laboratory Reviews'
                : focus === 'waiting'
                  ? 'Waiting Patients'
                  : focus === 'consult'
                    ? 'In Consultation'
                    : "Today's Patient Queue"}
            </h2>
            <button
              type="button"
              onClick={() => navigate(focus === 'labs' ? '/doctor/lab-results' : '/doctor/queue')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1677F2] hover:underline"
            >
              {focus === 'labs' ? 'All Results' : 'Open Queue'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {(panels[focus] || []).length === 0 ? (
              <p className="text-xs text-[#64748B]">Nothing to show for this filter.</p>
            ) : (
              (panels[focus] || []).map((item) => {
                const isLab = focus === 'labs';
                const patient = item.patient;
                return (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => {
                      if (isLab && item.consultation) {
                        navigate(`/doctor/consultations/${item.consultation}`);
                      } else if (!isLab && (item.status === 'waiting' || item.status === 'in_consultation')) {
                        navigate('/doctor/queue');
                      }
                    }}
                    className="flex w-full items-center justify-between rounded-xl bg-[#F4F7FD] p-3 text-left text-xs transition hover:bg-blue-50"
                  >
                    <div>
                      <p className="font-semibold text-[#142B55]">
                        {patient ? `${patient.firstName} ${patient.lastName}` : '—'}
                      </p>
                      <p className="text-[#64748B]">
                        {isLab
                          ? `${item.tests?.map((t) => t.testName).join(', ') || 'Lab request'} • ${
                              item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'
                            }`
                          : `${patient?.patientNumber} • ${item.startTime} - ${item.endTime}`}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#142B55]">Patients Awaiting Lab Review</h2>
            <button
              type="button"
              onClick={() => navigate('/doctor/queue')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1677F2] hover:underline"
            >
              Review <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {awaitingReviewList.length === 0 ? (
              <p className="text-xs text-[#64748B]">No patients awaiting lab review.</p>
            ) : (
              awaitingReviewList.map((c) => (
                <div key={c._id} className="flex items-center justify-between rounded-xl bg-[#F4F7FD] p-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#142B55]">
                      {c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : '—'}
                    </p>
                    <p className="text-[#64748B]">{c.patient?.patientNumber}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/consultations/${c._id}`)}
                    className="rounded-lg bg-[#1677F2] px-3 py-1 text-xs font-semibold text-white hover:bg-blue-600"
                  >
                    Open
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#142B55]">Recent Consultations</h2>
            <button
              type="button"
              onClick={() => navigate('/doctor/consultations')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1677F2] hover:underline"
            >
              All Consultations <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {recentConsultations.length === 0 ? (
              <p className="text-xs text-[#64748B]">No recent consultations.</p>
            ) : (
              recentConsultations.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => navigate(`/doctor/consultations/${c._id}`)}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-left text-xs transition hover:border-blue-200 hover:bg-blue-50/50"
                >
                  <div>
                    <p className="font-semibold text-[#142B55]">
                      {c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : '—'}
                    </p>
                    <p className="text-[#64748B]">{c.finalDiagnosis || c.initialDiagnosis || 'In progress'}</p>
                  </div>
                  <span className="font-semibold text-[#1677F2]">View</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
