import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FlaskConical,
  Loader2,
  Pill,
  RotateCcw,
  Search,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';

const DEPARTMENT_META = {
  reception: {
    label: 'Reception',
    badge: 'bg-blue-50 text-[#1677F2] ring-blue-600/20',
    iconBg: 'bg-blue-50 text-[#1677F2]',
    icon: ClipboardList,
  },
  doctor: {
    label: 'Doctor',
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    iconBg: 'bg-indigo-50 text-indigo-600',
    icon: Stethoscope,
  },
  laboratory: {
    label: 'Laboratory',
    badge: 'bg-purple-50 text-purple-700 ring-purple-600/20',
    iconBg: 'bg-purple-50 text-purple-600',
    icon: FlaskConical,
  },
  pharmacy: {
    label: 'Pharmacy',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    iconBg: 'bg-emerald-50 text-emerald-600',
    icon: Pill,
  },
  cashier: {
    label: 'Cashier',
    badge: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    iconBg: 'bg-amber-50 text-amber-700',
    icon: CreditCard,
  },
  administration: {
    label: 'Administration',
    badge: 'bg-slate-100 text-[#142B55] ring-slate-500/20',
    iconBg: 'bg-slate-100 text-[#142B55]',
    icon: ShieldCheck,
  },
};

const ROLE_LABELS = {
  admin: 'Administrator',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  lab_technician: 'Lab Technician',
  cashier: 'Cashier',
  pharmacist: 'Pharmacist',
  unknown: 'Unknown Role',
};

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export function RecentHospitalActivity() {
  const [staffSearchInput, setStaffSearchInput] = useState('');
  const [debouncedStaffSearch, setDebouncedStaffSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [action, setAction] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedStaffSearch(staffSearchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [staffSearchInput]);

  const invalidDateRange = Boolean(startDate && endDate && endDate < startDate);

  const queryParams = useMemo(() => {
    const params = { page, limit: 10 };
    if (debouncedStaffSearch) params.staffSearch = debouncedStaffSearch;
    if (department !== 'all') params.department = department;
    if (action !== 'all') params.action = action;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return params;
  }, [page, debouncedStaffSearch, department, action, startDate, endDate]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'recent-activities', queryParams],
    queryFn: () => adminApi.getRecentActivities(queryParams),
    enabled: !invalidDateRange,
    placeholderData: keepPreviousData,
    staleTime: 15000,
  });

  const activities = data?.activities || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0, hasMore: false };
  const filterDepartments = data?.filters?.departments || [];
  const allFilterActions = data?.filters?.actions || [];

  const availableActions = useMemo(() => {
    if (department === 'all') return allFilterActions;
    return allFilterActions.filter((item) => item.department === department);
  }, [allFilterActions, department]);

  const hasActiveFilters = Boolean(
    debouncedStaffSearch ||
      staffSearchInput.trim() ||
      department !== 'all' ||
      action !== 'all' ||
      startDate ||
      endDate
  );

  const handleDepartmentChange = (value) => {
    setDepartment(value);
    setAction('all');
    setPage(1);
  };

  const handleActionChange = (value) => {
    setAction(value);
    setPage(1);
  };

  const handleStartDateChange = (value) => {
    setStartDate(value);
    setPage(1);
  };

  const handleEndDateChange = (value) => {
    setEndDate(value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setStaffSearchInput('');
    setDebouncedStaffSearch('');
    setDepartment('all');
    setAction('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <section id="recent-hospital-activity" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#142B55]">
            <Activity className="h-4 w-4 text-[#1677F2]" />
            Recent Hospital Activity
          </h2>
          <p className="text-[11px] text-[#64748B]">
            Read-only chronological log of verified actions across hospital departments
          </p>
        </div>
        {isFetching && !isLoading && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1677F2]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Updating...
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/70">
        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={staffSearchInput}
              onChange={(e) => setStaffSearchInput(e.target.value)}
              placeholder="Search staff name..."
              className="w-full rounded-lg border border-slate-200 bg-[#F4F7FD] py-1.5 pl-9 pr-3 text-xs text-[#142B55] placeholder:text-slate-400 focus:border-[#1677F2] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={department}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              aria-label="Filter by department"
              className="w-full rounded-lg border border-slate-200 bg-[#F4F7FD] px-2.5 py-1.5 text-xs text-[#142B55] focus:border-[#1677F2] focus:bg-white focus:outline-none"
            >
              <option value="all">All Departments</option>
              {filterDepartments.map((dept) => (
                <option key={dept.key} value={dept.key}>
                  {dept.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              value={action}
              onChange={(e) => handleActionChange(e.target.value)}
              aria-label="Filter by action type"
              className="w-full rounded-lg border border-slate-200 bg-[#F4F7FD] px-2.5 py-1.5 text-xs text-[#142B55] focus:border-[#1677F2] focus:bg-white focus:outline-none"
            >
              <option value="all">All Action Types</option>
              {availableActions.map((act) => (
                <option key={act.code} value={act.code}>
                  {act.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              aria-label="Start date"
              title="Start date"
              className="w-full rounded-lg border border-slate-200 bg-[#F4F7FD] px-2.5 py-1.5 text-xs text-[#142B55] focus:border-[#1677F2] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 lg:col-span-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => handleEndDateChange(e.target.value)}
              aria-label="End date"
              title="End date"
              className="w-full min-w-0 rounded-lg border border-slate-200 bg-[#F4F7FD] px-2.5 py-1.5 text-xs text-[#142B55] focus:border-[#1677F2] focus:bg-white focus:outline-none"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                title="Clear filters"
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-slate-50 hover:text-[#142B55]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {invalidDateRange && (
          <div className="flex items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>End date cannot be earlier than start date.</span>
          </div>
        )}

        {/* Table / States */}
        {isLoading && !invalidDateRange ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <AlertCircle className="h-8 w-8 text-[#EF4444]" />
            <p className="mt-2 text-sm font-bold text-[#142B55]">
              Failed to load recent hospital activity
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {error?.response?.data?.message || 'Unable to retrieve audit log records.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 rounded-lg bg-[#1677F2] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
            >
              Retry
            </button>
          </div>
        ) : !invalidDateRange && activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Activity className="h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-[#142B55]">No activities found</p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {hasActiveFilters
                ? 'No audit records match the selected search or filter criteria.'
                : 'No hospital activity records have been logged yet.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-3 rounded-lg bg-[#F4F7FD] px-3 py-1.5 text-xs font-semibold text-[#1677F2] hover:bg-blue-50"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          !invalidDateRange && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F4F7FD] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Activity Description</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Staff Member</th>
                    <th className="px-4 py-3">User Role</th>
                    <th className="px-4 py-3">Date and Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activities.map((item) => {
                    const dept = DEPARTMENT_META[item.department] || DEPARTMENT_META.administration;
                    const Icon = dept.icon;
                    return (
                      <tr key={item.id} className="hover:bg-[#F4F7FD]/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${dept.iconBg}`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="font-medium text-[#142B55]">{item.description}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${dept.badge}`}
                          >
                            {item.departmentLabel || dept.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-[#142B55]">
                          {item.staffName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[#475569]">
                          {ROLE_LABELS[item.userRole] || item.userRole}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[#64748B]">
                          {formatDateTime(item.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Pagination */}
        {!invalidDateRange && pagination.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-[#64748B]">
            <span>
              Page <strong className="text-[#142B55]">{pagination.page}</strong> of{' '}
              <strong className="text-[#142B55]">{pagination.totalPages}</strong> (
              {pagination.total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-[#142B55] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={!pagination.hasMore || isFetching}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-[#142B55] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
