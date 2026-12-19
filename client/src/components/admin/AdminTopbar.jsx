import { useState } from 'react';
import { Search, Bell, Menu, ChevronDown, LogOut, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export function AdminTopbar({ onMenuClick, searchQuery, onSearchChange, notificationCount = 3 }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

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
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((p) => !p);
              setProfileOpen(false);
            }}
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Bell className="h-5 w-5" />
            {notificationCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#EF4444] text-[10px] font-bold text-white">
                {notificationCount}
              </span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl bg-white p-3 shadow-lg ring-1 ring-slate-200">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Notifications
              </p>
              <div className="space-y-2 text-xs text-[#142B55]">
                <div className="rounded-lg bg-[#F4F7FD] p-2">
                  System running normally. All departments connected.
                </div>
                <div className="rounded-lg bg-[#F4F7FD] p-2">
                  Check Staff Management for active user accounts.
                </div>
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
