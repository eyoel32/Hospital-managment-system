import { useQuery } from '@tanstack/react-query';
import {
  UserPlus,
  CalendarCheck,
  CreditCard,
  Stethoscope,
  FlaskConical,
  Pill,
  Activity,
} from 'lucide-react';
import { adminApi } from '../../api/admin.api';

function getActivityStyle(department) {
  switch (department) {
    case 'reception':
      return { icon: UserPlus, accent: 'bg-blue-50 text-[#1677F2]' };
    case 'doctor':
      return { icon: Stethoscope, accent: 'bg-violet-50 text-[#8B5CF6]' };
    case 'cashier':
      return { icon: CreditCard, accent: 'bg-emerald-50 text-[#10B981]' };
    case 'laboratory':
      return { icon: FlaskConical, accent: 'bg-purple-50 text-purple-600' };
    case 'pharmacy':
      return { icon: Pill, accent: 'bg-amber-50 text-[#F59E0B]' };
    case 'admin':
      return { icon: CalendarCheck, accent: 'bg-slate-100 text-[#142B55]' };
    default:
      return { icon: Activity, accent: 'bg-blue-50 text-[#1677F2]' };
  }
}

function formatRelativeTime(dateString) {
  if (!dateString) return '';
  const diffMs = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function RecentActivities() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'recent-activities', 'dashboard-summary'],
    queryFn: () => adminApi.getRecentActivities({ limit: 5, page: 1 }),
    refetchInterval: 2 * 60 * 1000,
    staleTime: 30 * 1000,
  });

  const activities = data?.activities || [];

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <h2 className="text-base font-bold text-[#142B55]">Recent Activities</h2>
      <p className="text-xs text-[#64748B]">Latest clinic events</p>

      {isLoading ? (
        <div className="mt-5 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <p className="mt-5 text-xs text-[#EF4444]">Unable to load recent activities.</p>
      ) : activities.length === 0 ? (
        <p className="mt-5 text-xs text-[#64748B]">No recent activities recorded yet.</p>
      ) : (
        <div className="mt-5 space-y-4">
          {activities.map((item) => {
            const { icon: Icon, accent } = getActivityStyle(item.department);
            return (
              <div key={item.id} className="flex items-start gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#142B55]">
                    {item.description || item.actionLabel || item.action}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {item.staffName ? `${item.staffName} • ` : ''}
                    {formatRelativeTime(item.createdAt)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
