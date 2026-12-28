import { useEffect, useRef, useState } from 'react';
import { Search, Bell, Menu, ChevronDown, LogOut, User, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export function AdminTopbar({
  onMenuClick,
  searchQuery,
  onSearchChange,
  notifOpen,
  setNotifOpen,
  notificationState,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef(null);

  const {
    notifications = [],
    unreadCount = 0,
    isLoading: notifLoading = false,
    markAsRead,
    markAllAsRead,
    isMarkingAll = false,
  } = notificationState || {};

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const handleNotifClick = async (notif) => {
    try {
      if (!notif.isRead) {
        await markAsRead(notif._id);
      }
    } finally {
      setNotifOpen(false);
      if (notif.type === 'PHARMACY_UNAVAILABLE_REPORT') {
        if (notif.unavailableReport) {
          navigate(`/admin?reportId=${encodeURIComponent(notif.unavailableReport)}`);
        } else {
          navigate('/admin#administrative-attention');
        }
      }
    }
  };

  const initials = (user?.fullName || 'AD')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="relative hidden sm:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search patients, doctors, appointments..."
            className="w-64 rounded-lg border border-slate-200 bg-[#F4F7FD] py-2 pl-9 pr-3 text-sm text-[#142B55] placeholder:text-slate-400 focus:border-[#1677F2] focus:bg-white focus:outline-none md:w-80"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              setNotifOpen((p) => !p);
              setProfileOpen(false);
            }}
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 z-30 mt-2 w-80 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200 sm:w-96">
              <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#142B55]">
                    Notifications
                  </p>
                  <p className="text-[11px] text-[#64748B]">{unreadCount} unread</p>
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
              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {notifLoading ? (
                  <p className="p-4 text-center text-xs text-[#64748B]">Loading notifications...</p>
                ) : notifications.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#64748B]">No notifications yet.</p>
                ) : (
                  notifications.map((notif) => (
                    <button
                      key={notif._id}
                      type="button"
                      onClick={() => handleNotifClick(notif)}
                      className={`flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 ${
                        notif.isRead ? 'bg-white' : 'bg-red-50/40'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          notif.isRead ? 'bg-slate-300' : 'bg-red-500'
                        }`}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className={`text-xs ${notif.isRead ? 'font-medium' : 'font-bold'} text-[#142B55]`}>
                          {notif.title}
                        </p>
                        <p className="text-[11px] text-[#475569]">{notif.message}</p>
                        <p className="text-[10px] text-slate-400">
                          {notif.createdAt ? new Date(notif.createdAt).toLocaleString() : ''}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen((p) => !p);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-slate-100"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1677F2] text-xs font-bold text-white">
              {initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold text-[#142B55]">{user?.fullName || 'Admin'}</p>
              <p className="text-xs text-[#64748B]">Administrator</p>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 z-30 mt-2 w-48 rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-slate-200">
              <button
                onClick={() => {
                  setProfileOpen(false);
                  navigate('/admin/staff');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#142B55] hover:bg-[#F4F7FD]"
              >
                <User className="h-4 w-4 text-[#64748B]" />
                Staff Accounts
              </button>
              <button
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#EF4444] hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
