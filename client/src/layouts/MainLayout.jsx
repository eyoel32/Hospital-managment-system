import { useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Hospital,
  LayoutDashboard,
  Users,
  UserPlus,
  Calendar,
  ListOrdered,
  Stethoscope,
  FlaskConical,
  Pill,
  CalendarCheck,
  History,
  FileText,
  CreditCard,
  Receipt,
  Boxes,
  PackageCheck,
  Menu,
  X,
  Bell,
  Search,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useReceptionNotifications } from '../hooks/useReceptionNotifications';

const ROLE_NAV = {
  receptionist: [
    { to: '/reception', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/reception/patients', label: 'Patients', icon: Users },
    { to: '/reception/register', label: 'Register Patient', icon: UserPlus },
    { to: '/reception/appointments', label: 'Book Appointment', icon: Calendar },
  ],
  doctor: [
    { to: '/doctor', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/doctor/queue', label: 'Patient Queue', icon: ListOrdered },
    { to: '/doctor/consultations', label: 'Consultations', icon: Stethoscope },
    { to: '/doctor/lab-results', label: 'Laboratory Results', icon: FlaskConical },
    { to: '/doctor/prescriptions', label: 'Prescriptions', icon: Pill },
    { to: '/doctor/follow-ups', label: 'Follow-Up Checkups', icon: CalendarCheck },
    { to: '/doctor/history', label: 'Patient History', icon: History },
  ],
  lab_technician: [
    { to: '/laboratory', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/laboratory/requests', label: 'Lab Requests', icon: FlaskConical },
    { to: '/laboratory/tests', label: 'Test Catalog', icon: FileText },
  ],
  cashier: [
    { to: '/cashier', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/cashier/invoices', label: 'Invoices', icon: FileText },
    { to: '/cashier/payments', label: 'Payments', icon: CreditCard },
    { to: '/cashier/receipts', label: 'Receipts', icon: Receipt },
  ],
  pharmacist: [
    { to: '/pharmacy', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/pharmacy/prescriptions', label: 'Prescriptions', icon: Pill },
    { to: '/pharmacy/inventory', label: 'Inventory', icon: Boxes },
    { to: '/pharmacy/dispensing', label: 'Dispensing', icon: PackageCheck },
  ],
};

const ROLE_LABEL = {
  receptionist: 'Reception',
  doctor: 'Doctor Portal',
  lab_technician: 'Laboratory',
  cashier: 'Cashier',
  pharmacist: 'Pharmacy',
};

export function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const navItems = ROLE_NAV[user?.role] || [];
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const isReceptionist = user?.role === 'receptionist';
  const isDoctor = user?.role === 'doctor';
  const isCashier = user?.role === 'cashier';
  const isLabTech = user?.role === 'lab_technician';
  const isPharmacist = user?.role === 'pharmacist';
  const hasLiveNotifications =
    isReceptionist || isDoctor || isCashier || isLabTech || isPharmacist;

  const {
    notifications,
    unreadCount,
    isLoading: notifLoading,
    markAsRead,
    markAllAsRead,
    isMarkingAll,
  } = useReceptionNotifications(hasLiveNotifications);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.isRead) {
        await markAsRead(notif._id);
      }
    } finally {
      setNotifOpen(false);
      if (isCashier) {
        const invId = notif.invoice?._id || notif.invoice;
        if (invId) {
          navigate(`/cashier/invoices?invoiceId=${invId}`);
        } else {
          navigate('/cashier/invoices');
        }
        return;
      }
      if (isLabTech) {
        const labId = notif.labRequest?._id || notif.labRequest;
        if (labId) {
          navigate(`/laboratory/requests?requestId=${labId}`);
        } else {
          navigate('/laboratory/requests');
        }
        return;
      }
      if (isPharmacist) {
        const rxId = notif.prescription?._id || notif.prescription;
        if (rxId) {
          navigate(`/pharmacy/prescriptions?tab=paid&prescriptionId=${rxId}`);
        } else {
          navigate('/pharmacy/prescriptions?tab=paid');
        }
        return;
      }
      if (isDoctor && notif.type === 'PHARMACY_UNAVAILABLE_REPORT') {
        const rxId = notif.prescription?._id || notif.prescription;
        navigate(rxId ? `/doctor/prescriptions?prescriptionId=${rxId}` : '/doctor/prescriptions');
        return;
      }
      const reqId = notif.followUpPlan?._id || notif.followUpPlan;
      const basePath = isDoctor ? '/doctor/follow-ups' : '/reception/appointments';
      if (reqId) {
        navigate(`${basePath}?requestId=${reqId}`);
      } else {
        navigate(basePath);
      }
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F7FD]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close menu overlay"
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-64 flex-col bg-[#082B5C] text-white transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1677F2] shadow-sm">
              <Hospital className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight">HMS Clinic</span>
              <span className="block text-[11px] text-blue-200/80">
                {ROLE_LABEL[user?.role] || 'Staff Portal'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-blue-200 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to.split('/').length === 2}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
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
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="mb-2 rounded-xl bg-white/5 px-3 py-2">
            <p className="truncate text-sm font-medium text-white">{user?.fullName}</p>
            <p className="text-xs capitalize text-blue-200/80">{user?.role?.replace('_', ' ')}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-blue-100/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex h-screen min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patients, records, invoices..."
                className="w-64 rounded-lg border border-slate-200 bg-[#F4F7FD] py-2 pl-9 pr-3 text-sm text-[#142B55] placeholder:text-slate-400 focus:border-[#1677F2] focus:bg-white focus:outline-none md:w-80"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((p) => !p)}
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              >
                <Bell className="h-5 w-5" />
                {hasLiveNotifications ? (
                  unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold leading-none text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )
                ) : (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#EF4444]" />
                )}
              </button>
              {notifOpen && (
                hasLiveNotifications ? (
                  <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200 sm:w-96">
                    <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#142B55]">
                          Notifications
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {unreadCount} unread
                        </p>
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          disabled={isMarkingAll}
                          onClick={() => markAllAsRead()}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#1677F2] hover:bg-blue-50 disabled:opacity-60"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                      {notifLoading ? (
                        <p className="p-4 text-center text-xs text-[#64748B]">
                          Loading notifications...
                        </p>
                      ) : notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-[#64748B]">
                          {isDoctor
                            ? 'No follow-up or pharmacy updates yet.'
                            : isCashier
                              ? 'No payment requests yet.'
                              : isLabTech
                                ? 'No paid laboratory requests yet.'
                                : isPharmacist
                                  ? 'No paid pharmacy orders yet.'
                                  : 'No follow-up booking requests yet.'}
                        </p>
                      ) : (
                        notifications.map((notif) => {
                          const recDate = notif.recommendedDate
                            ? new Date(notif.recommendedDate).toLocaleDateString()
                            : 'TBD';
                          const createdAt = notif.paidAt
                            ? new Date(notif.paidAt).toLocaleString()
                            : notif.createdAt
                              ? new Date(notif.createdAt).toLocaleString()
                              : '';
                          const isRejected = notif.type === 'FOLLOW_UP_REJECTED';
                          const isCancelled = notif.type === 'FOLLOW_UP_CANCELLED';
                          const isInvoice = notif.type === 'INVOICE_UNPAID';
                          const isPaidLab = notif.type === 'LAB_REQUEST_PAID';
                          const isPaidRx = notif.type === 'PHARMACY_ORDER_PAID';
                          const isRxUnavailable = notif.type === 'PHARMACY_UNAVAILABLE_REPORT';
                          const sourceLabel =
                            notif.sourceType === 'lab_request'
                              ? 'Laboratory'
                              : notif.sourceType === 'pharmacy'
                                ? 'Pharmacy'
                                : 'Registration';

                          return (
                            <button
                              key={notif._id}
                              type="button"
                              onClick={() => handleNotificationClick(notif)}
                              className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 ${
                                notif.isRead ? 'bg-white' : 'bg-blue-50/60'
                              }`}
                            >
                              <span
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                  notif.isRead
                                    ? 'bg-slate-300'
                                    : isRejected || isRxUnavailable
                                      ? 'bg-red-500'
                                      : isCancelled || isInvoice
                                        ? 'bg-amber-500'
                                        : isPaidLab || isPaidRx
                                          ? 'bg-emerald-500'
                                          : 'bg-[#1677F2]'
                                }`}
                              />
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <p
                                    className={`truncate text-xs ${
                                      notif.isRead
                                        ? 'font-medium text-[#142B55]'
                                        : 'font-bold text-[#142B55]'
                                    }`}
                                  >
                                    {notif.patientName || 'Patient'}
                                    {notif.patientMrn ? (
                                      <span className="ml-1 font-mono font-normal text-[#1677F2]">
                                        ({notif.patientMrn})
                                      </span>
                                    ) : null}
                                  </p>
                                  {(isRejected || isCancelled) && (
                                    <span
                                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                        isRejected
                                          ? 'bg-red-100 text-red-700'
                                          : 'bg-amber-100 text-amber-800'
                                      }`}
                                    >
                                      {notif.action || (isRejected ? 'Rejected' : 'Cancelled')}
                                    </span>
                                  )}
                                  {isInvoice && (
                                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                      {sourceLabel}
                                    </span>
                                  )}
                                  {(isPaidLab || isPaidRx) && (
                                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                      Paid
                                    </span>
                                  )}
                                  {isRxUnavailable && (
                                    <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                      Unavailable
                                    </span>
                                  )}
                                </div>
                                {isPharmacist ? (
                                  <p className="text-[11px] text-[#475569]">
                                    <span className="font-mono font-medium text-[#142B55]">
                                      {notif.invoiceNumber || 'Order Paid'}
                                    </span>{' '}
                                    —{' '}
                                    <span className="font-semibold text-emerald-700">
                                      {((notif.totalAmount || 0) / 100).toFixed(2)} ETB
                                    </span>{' '}
                                    ready to dispense
                                  </p>
                                ) : isLabTech ? (
                                  <>
                                    <p className="text-[11px] font-medium text-[#475569]">
                                      {notif.title || 'New Paid Laboratory Request'}
                                      {notif.labRequestNumber ? (
                                        <span className="ml-1 font-mono text-[#1677F2]">
                                          #{notif.labRequestNumber}
                                        </span>
                                      ) : null}
                                    </p>
                                    {notif.testNames?.length > 0 && (
                                      <p className="line-clamp-2 text-[11px] text-[#64748B]">
                                        Tests:{' '}
                                        <span className="font-medium text-[#142B55]">
                                          {notif.testNames.join(', ')}
                                        </span>
                                      </p>
                                    )}
                                  </>
                                ) : isCashier ? (
                                  <>
                                    <p className="text-[11px] text-[#475569]">
                                      <span className="font-mono font-medium text-[#142B55]">
                                        {notif.invoiceNumber || 'Invoice'}
                                      </span>{' '}
                                      —{' '}
                                      <span className="font-semibold text-emerald-700">
                                        {((notif.totalAmount || 0) / 100).toFixed(2)} ETB
                                      </span>
                                    </p>
                                  </>
                                ) : isDoctor ? (
                                  <>
                                    <p className="text-[11px] text-[#475569]">
                                      {notif.title ||
                                        `Follow-up request ${(notif.action || '').toLowerCase()}`}
                                    </p>
                                    {notif.reason && (
                                      <p className="line-clamp-2 text-[11px] text-[#64748B]">
                                        Reason:{' '}
                                        <span className="font-medium text-[#142B55]">
                                          {notif.reason}
                                        </span>
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <p className="text-[11px] text-[#475569]">
                                      Requested by{' '}
                                      <span className="font-medium text-[#142B55]">
                                        {notif.doctorName || 'Doctor'}
                                      </span>
                                    </p>
                                    <p className="text-[11px] text-[#64748B]">
                                      Recommended date:{' '}
                                      <span className="font-medium text-[#142B55]">{recDate}</span>
                                    </p>
                                  </>
                                )}
                                <p className="text-[10px] text-slate-400">{createdAt}</p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl bg-white p-3 shadow-lg ring-1 ring-slate-200">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Notifications
                    </p>
                    <p className="rounded-lg bg-[#F4F7FD] p-2 text-xs text-[#142B55]">
                      Use the queue and dashboards for live patient and billing updates.
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet context={{ searchQuery, setSearchQuery }} />
        </main>
      </div>
    </div>
  );
}
