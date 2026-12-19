import { useState } from 'react';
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
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const ADMIN_GROUPS = [
  {
    title: 'Clinic Operations',
    items: [
      { to: '/admin/patients', label: 'Patients', icon: UserCheck },
      { to: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
      { to: '/admin/appointments', label: 'Appointments', icon: Calendar },
      { to: '/admin/queue', label: 'Doctor Queue', icon: ListOrdered },
      { to: '/admin/laboratory', label: 'Laboratory', icon: FlaskConical },
      { to: '/admin/pharmacy', label: 'Pharmacy', icon: Pill },
    ],
  },
  {
    title: 'Business Management',
    items: [
      { to: '/admin/billing', label: 'Billing & Payments', icon: CreditCard },
      { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'System Administration',
    items: [
      { to: '/admin/staff', label: 'User Management', icon: Users },
      { to: '/admin/roles', label: 'Roles & Permissions', icon: ShieldCheck },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileClock },
      { to: '/admin/settings', label: 'Clinic Settings', icon: Settings },
    ],
  },
];

export function AdminSidebar({ isOpen, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [openGroups, setOpenGroups] = useState({
    'Clinic Operations': true,
    'Business Management': true,
    'System Administration': true,
  });

  const toggleGroup = (title) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#082B5C] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1677F2] shadow-sm">
              <Hospital className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight">HMS Clinic</span>
              <span className="block text-[11px] text-blue-200/80">Admin Portal</span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-blue-200 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
          <NavLink
            to="/admin"
            end
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#1677F2] text-white shadow-sm'
                  : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Dashboard</span>
          </NavLink>

          {ADMIN_GROUPS.map((group) => {
            const isExpanded = openGroups[group.title];
            return (
              <div key={group.title} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.title)}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-200/70 hover:text-white"
                >
                  <span>{group.title}</span>
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
                {isExpanded && (
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={onClose}
                          className={({ isActive }) =>
                            `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                              isActive
                                ? 'bg-[#1677F2] text-white shadow-sm'
                                : 'text-blue-100/85 hover:bg-white/10 hover:text-white'
                            }`
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-blue-100/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
