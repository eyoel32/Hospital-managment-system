import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Hospital } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const ROLE_NAV = {
  admin: [
    { to: '/admin', label: 'Dashboard' },
    { to: '/admin/staff', label: 'Staff Management' },
    { to: '/admin/doctors', label: 'Doctor Profiles' },
  ],
  receptionist: [
    { to: '/reception', label: 'Dashboard' },
    { to: '/reception/patients', label: 'Patients' },
    { to: '/reception/register', label: 'Register Patient' },
    { to: '/reception/appointments', label: 'Book Appointment' },
  ],
  doctor: [
    { to: '/doctor', label: 'Dashboard' },
    { to: '/doctor/queue', label: 'My Queue' },
  ],
  lab_technician: [
    { to: '/laboratory', label: 'Dashboard' },
    { to: '/laboratory/requests', label: 'Lab Requests' },
    { to: '/laboratory/tests', label: 'Test Catalog' },
  ],
  cashier: [
    { to: '/cashier', label: 'Dashboard' },
    { to: '/cashier/invoices', label: 'Invoices' },
    { to: '/cashier/payments', label: 'Payments' },
  ],
  pharmacist: [
    { to: '/pharmacy', label: 'Dashboard' },
    { to: '/pharmacy/prescriptions', label: 'Prescriptions' },
    { to: '/pharmacy/inventory', label: 'Inventory' },
    { to: '/pharmacy/dispensing', label: 'Dispensing' },
  ],
};

export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const navItems = ROLE_NAV[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-6">
          <Hospital className="h-6 w-6 text-teal-600" />
          <span className="font-bold text-slate-900">HMS Clinic</span>
        </div>
        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to.split('/').length === 2}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="text-sm font-medium text-slate-900">{user?.fullName}</p>
            <p className="text-xs capitalize text-slate-500">{user?.role?.replace('_', ' ')}</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}
