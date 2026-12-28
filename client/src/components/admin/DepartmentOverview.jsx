import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ClipboardList,
  CreditCard,
  FlaskConical,
  Pill,
  Stethoscope,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';

function MetricRow({ label, value, tone = 'slate' }) {
  const toneClass =
    tone === 'amber'
      ? 'bg-amber-50 text-amber-800'
      : tone === 'blue'
        ? 'bg-blue-50 text-[#1677F2]'
        : tone === 'emerald'
          ? 'bg-emerald-50 text-emerald-700'
          : tone === 'red'
            ? 'bg-red-50 text-red-700'
            : tone === 'purple'
              ? 'bg-purple-50 text-purple-700'
              : 'bg-slate-100 text-[#142B55]';

  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="truncate text-[#64748B]">{label}</span>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${toneClass}`}>
        {value ?? 0}
      </span>
    </div>
  );
}

function DeptCard({ icon: Icon, iconBg, title, primaryLabel, primaryValue, metrics }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/70">
      <div>
        <div className="flex items-center gap-2.5">
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-[#142B55]">{title}</h3>
            <p className="truncate text-[10px] text-[#64748B]">{primaryLabel}</p>
          </div>
          <span className="ml-auto text-2xl font-bold tracking-tight text-[#142B55]">
            {primaryValue ?? 0}
          </span>
        </div>

        <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3">
          {metrics.map((m) => (
            <MetricRow key={m.label} label={m.label} value={m.value} tone={m.tone} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function DepartmentOverview({ selectedDate }) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'department-overview', selectedDate],
    queryFn: () => adminApi.getDepartmentOverview(selectedDate),
    refetchInterval: 2 * 60 * 1000,
    staleTime: 30 * 1000,
  });

  if (isLoading) {
    return (
      <section className="space-y-3">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-white p-4 shadow-xs" />
          ))}
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="flex flex-col items-center justify-center rounded-2xl bg-white p-6 text-center shadow-xs ring-1 ring-slate-200/70">
        <AlertCircle className="h-7 w-7 text-[#EF4444]" />
        <h3 className="mt-2 text-sm font-bold text-[#142B55]">
          Failed to load Department Overview
        </h3>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Unable to load live operational counts from the database.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-lg bg-[#1677F2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
        >
          Retry
        </button>
      </section>
    );
  }

  const reception = data?.reception || {};
  const doctor = data?.doctor || {};
  const laboratory = data?.laboratory || {};
  const pharmacy = data?.pharmacy || {};
  const cashier = data?.cashier || {};

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#142B55]">Department Overview</h2>
          <p className="text-[11px] text-[#64748B]">
            Live operational summary across all departments ({data?.timezone || 'Africa/Addis_Ababa'})
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <DeptCard
          icon={ClipboardList}
          iconBg="bg-blue-50 text-[#1677F2]"
          title="Reception"
          primaryLabel="Registered today"
          primaryValue={reception.registeredToday}
          metrics={[
            { label: 'Registered Today', value: reception.registeredToday, tone: 'blue' },
            { label: 'Follow-Ups Today', value: reception.followUpsScheduledToday, tone: 'emerald' },
            { label: 'Pending Requests', value: reception.pendingFollowUpRequests, tone: 'amber' },
          ]}
        />

        <DeptCard
          icon={Stethoscope}
          iconBg="bg-indigo-50 text-indigo-600"
          title="Doctor"
          primaryLabel="Waiting patients"
          primaryValue={doctor.waiting}
          metrics={[
            { label: 'Waiting', value: doctor.waiting, tone: 'amber' },
            { label: 'In Consultation', value: doctor.inConsultation, tone: 'purple' },
            { label: 'Completed Today', value: doctor.completedToday, tone: 'emerald' },
            { label: 'Pending Lab Review', value: doctor.pendingLabReview, tone: 'blue' },
          ]}
        />

        <DeptCard
          icon={FlaskConical}
          iconBg="bg-purple-50 text-purple-600"
          title="Laboratory"
          primaryLabel="Paid to process"
          primaryValue={laboratory.paidAwaitingProcessing}
          metrics={[
            { label: 'Awaiting Payment', value: laboratory.awaitingPayment, tone: 'amber' },
            { label: 'Paid / To Process', value: laboratory.paidAwaitingProcessing, tone: 'blue' },
            { label: 'Processing', value: laboratory.processing, tone: 'purple' },
            { label: 'Results Entered', value: laboratory.resultEntered, tone: 'slate' },
            { label: 'Verified / Released', value: (laboratory.verified || 0) + (laboratory.released || 0), tone: 'emerald' },
          ]}
        />

        <DeptCard
          icon={Pill}
          iconBg="bg-emerald-50 text-emerald-600"
          title="Pharmacy"
          primaryLabel="Incoming Rx"
          primaryValue={pharmacy.incoming}
          metrics={[
            { label: 'Incoming / Review', value: pharmacy.incoming, tone: 'blue' },
            { label: 'Awaiting Payment', value: pharmacy.awaitingPayment, tone: 'amber' },
            { label: 'Paid / To Dispense', value: pharmacy.paidAwaitingDispensing, tone: 'purple' },
            { label: 'Completed Sales', value: pharmacy.completedDispensings, tone: 'emerald' },
            { label: 'Unavailable Reports', value: pharmacy.unavailableReports, tone: 'red' },
          ]}
        />

        <DeptCard
          icon={CreditCard}
          iconBg="bg-amber-50 text-amber-700"
          title="Cashier"
          primaryLabel="Unpaid invoices"
          primaryValue={cashier.unpaidInvoices}
          metrics={[
            { label: 'Unpaid Invoices', value: cashier.unpaidInvoices, tone: 'amber' },
            { label: 'Awaiting Payment', value: cashier.awaitingPayment, tone: 'slate' },
            { label: 'Payments Today', value: cashier.paymentsToday, tone: 'emerald' },
            { label: 'Pending Lab Pricing', value: cashier.pendingLabPricing, tone: 'blue' },
          ]}
        />
      </div>
    </section>
  );
}
