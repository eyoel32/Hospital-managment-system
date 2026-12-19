import { UserPlus, CalendarCheck, CreditCard, Stethoscope, FlaskConical } from 'lucide-react';

const ACTIVITIES = [
  {
    id: 1,
    description: 'New patient registration completed',
    time: '10 mins ago',
    icon: UserPlus,
    accent: 'bg-blue-50 text-[#1677F2]',
  },
  {
    id: 2,
    description: 'Appointment booked for General Medicine',
    time: '25 mins ago',
    icon: CalendarCheck,
    accent: 'bg-violet-50 text-[#8B5CF6]',
  },
  {
    id: 3,
    description: 'Payment received (ETB 1,250.00)',
    time: '42 mins ago',
    icon: CreditCard,
    accent: 'bg-emerald-50 text-[#10B981]',
  },
  {
    id: 4,
    description: 'Doctor profile updated in directory',
    time: '1 hour ago',
    icon: Stethoscope,
    accent: 'bg-amber-50 text-[#F59E0B]',
  },
  {
    id: 5,
    description: 'Laboratory request submitted',
    time: '2 hours ago',
    icon: FlaskConical,
    accent: 'bg-blue-50 text-[#1677F2]',
  },
];

export function RecentActivities() {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
      <h2 className="text-base font-bold text-[#142B55]">Recent Activities</h2>
      <p className="text-xs text-[#64748B]">Latest clinic events</p>

      <div className="mt-5 space-y-4">
        {ACTIVITIES.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.id} className="flex items-start gap-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.accent}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#142B55]">{item.description}</p>
                <p className="mt-0.5 text-xs text-[#64748B]">{item.time}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
