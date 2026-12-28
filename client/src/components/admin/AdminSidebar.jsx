import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Stethoscope,
  Calendar,
  ListOrdered,
  FlaskConical,
  Pill,
  CreditCard,
  BarChart3,
  Settings,
  ShieldCheck,
  FileClock,
  LogOut,
  Hospital,
  X,
  ChevronDown,
  Bell,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const STORAGE_KEY = 'hms_admin_sidebar_groups';

const DEFAULT_OPEN_GROUPS = {
  'Clinic Operations': true,
  'Business Management': true,
  'System Administration': true,
};

const ADMIN_GROUPS = [
  {
    id: 'clinic-operations',
    title: 'Clinic Operations',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/patients', label: 'Patients', icon: UserCheck },
      { to: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
      { to: '/admin/appointments', label: 'Appointments', icon: Calendar },
      { to: '/admin/queue', label: 'Doctor Queue', icon: ListOrdered },
      { to: '/admin/laboratory', label: 'Laboratory', icon: FlaskConical },
      { to: '/admin/pharmacy', label: 'Pharmacy', icon: Pill },
    ],
  },
  {
    id: 'business-management',
    title: 'Business Management',
    items: [
      { to: '/admin/billing', label: 'Billing & Payments', icon: CreditCard },
      { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    id: 'system-administration',
    title: 'System Administration',
    items: [
      { to: '/admin/staff', label: 'User Management', icon: Users },
      { to: '/admin/roles', label: 'Roles & Permissions', icon: ShieldCheck },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileClock },
      { to: '/admin/settings', label: 'Clinic Settings', icon: Settings },
    ],
  },
];

const ROLE_LABELS = {
  admin: 'Administrator',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  lab_technician: 'Lab Technician',
  cashier: 'Cashier',
  pharmacist: 'Pharmacist',
};

function loadInitialGroups() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OPEN_GROUPS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_OPEN_GROUPS, ...parsed };
  } catch {
    return DEFAULT_OPEN_GROUPS;
  }
}

export function AdminSidebar({
  isOpen,
  onClose,
  unreadCount = 0,
  onOpenNotifications,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [openGroups, setOpenGroups] = useState(loadInitialGroups);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(openGroups));
    } catch {
      // Ignore storage errors
    }
  }, [openGroups]);

  const toggleGroup = (title) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleNotificationsClick = () => {
    onClose?.();
    onOpenNotifications?.();
  };

  const displayName = user?.fullName || 'Admin';
  const displayRole = ROLE_LABELS[user?.role] || user?.role || 'Administrator';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col border-r border-white/[0.06] bg-gradient-to-b from-[#072654] via-[#082B5C] to-[#062147] text-white shadow-xl transition-transform duration-200 lg:sticky lg:top-0 lg:w-60 lg:translate-x-0 lg:shadow-none xl:w-[252px] ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1677F2] shadow-[0_4px_14px_rgba(22,119,242,0.45)] ring-1 ring-white/15">
              <Hospital className="h-[18px] w-[18px] text-white" />
            </div>
            <div className="leading-tight">
              <span className="block text-[14px] font-bold tracking-tight text-white">
                HMS Clinic
              </span>
              <span className="block text-[11px] font-medium text-blue-200/65">
                Admin Portal
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-blue-200/80 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Navigation */}
        <nav className="sidebar-scroll flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {ADMIN_GROUPS.map((group) => {
            const isExpanded = Boolean(openGroups[group.title]);
            return (
              <div key={group.title}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  aria-expanded={isExpanded}
                  aria-controls={`sidebar-group-${group.id}`}
                  className="group mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-blue-200/55 transition-colors hover:text-blue-100"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 opacity-70 transition-all duration-200 group-hover:opacity-100 ${
                      isExpanded ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                </button>

                <div
                  id={`sidebar-group-${group.id}`}
                  className={`grid transition-all duration-200 ease-out ${
                    isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            end={Boolean(item.end)}
                            onClick={onClose}
                            className={({ isActive }) =>
                              `group flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-all duration-150 ${
                                isActive
                                  ? 'bg-[#1677F2] text-white shadow-[0_3px_10px_rgba(22,119,242,0.35)] ring-1 ring-white/10'
                                  : 'text-blue-100/75 hover:bg-white/[0.07] hover:text-white'
                              }`
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <Icon
                                  className={`h-4 w-4 shrink-0 transition-colors ${
                                    isActive
                                      ? 'text-white'
                                      : 'text-blue-200/65 group-hover:text-white'
                                  }`}
                                />
                                <span className="truncate">{item.label}</span>
                              </>
                            )}
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Notifications Row */}
          <div className="border-t border-white/[0.08] pt-2.5">
            <button
              type="button"
              onClick={handleNotificationsClick}
              className="group flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-[7px] text-[13px] font-medium text-blue-100/75 transition-all duration-150 hover:bg-white/[0.07] hover:text-white"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Bell className="h-4 w-4 shrink-0 text-blue-200/65 transition-colors group-hover:text-white" />
                <span className="truncate">Notifications</span>
              </span>
              {unreadCount > 0 && (
                <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#EF4444] px-1.5 text-[10px] font-bold leading-none text-white shadow-xs">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </nav>

        {/* Compact Pinned User Profile Footer */}
        <div className="shrink-0 border-t border-white/[0.08] bg-black/10 p-2.5">
          <div className="flex items-center gap-2.5 rounded-xl bg-white/[0.05] px-2.5 py-2 ring-1 ring-white/[0.06]">
            <div className="relative shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1677F2] text-[11px] font-bold text-white ring-2 ring-white/15">
                {initials}
              </div>
              <span
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#072654] bg-emerald-400"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12.5px] font-semibold text-white">{displayName}</p>
              <p className="truncate text-[10.5px] text-blue-200/65">{displayRole}</p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              aria-label="Logout"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-blue-200/75 transition-colors hover:bg-red-500/20 hover:text-red-200"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
