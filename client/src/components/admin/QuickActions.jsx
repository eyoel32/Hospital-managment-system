import { useNavigate } from 'react-router-dom';
import { UserPlus, CalendarPlus, FileBarChart2, Settings } from 'lucide-react';

const ACTIONS = [
  {
    label: 'Add Patient',
    description: 'Manage staff & intake',
    to: '/admin/staff',
    icon: UserPlus,
    accent: 'bg-blue-50 text-[#1677F2]',
  },
  {
    label: 'Book Appointment',
    description: 'View doctor schedules',
    to: '/admin/doctors',
    icon: CalendarPlus,
    accent: 'bg-violet-50 text-[#8B5CF6]',
  },
  {
    label: 'View Reports',
    description: 'Clinic overview metrics',
    to: '/admin',
    icon: FileBarChart2,
    accent: 'bg-emerald-50 text-[#10B981]',
  },
  {
    label: 'System Settings',
    description: 'User & role accounts',
    to: '/admin/staff',
    icon: Settings,
    accent: 'bg-amber-50 text-[#F59E0B]',
  },
];

export function QuickActions() {
  const navigate = useNavigate();

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <h2 className="text-base font-bold text-[#142B55]">Quick Actions</h2>
      <p className="text-xs text-[#64748B]">Frequently used admin shortcuts</p>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.to)}
              className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-[#F4F7FD]/60 p-3.5 text-left transition-all hover:border-[#1677F2]/40 hover:bg-white hover:shadow-xs"
            >
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${action.accent}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#142B55]">{action.label}</p>
                <p className="text-xs text-[#64748B]">{action.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
