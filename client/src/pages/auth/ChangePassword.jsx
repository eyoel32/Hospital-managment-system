import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Temporary/current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((vals) => vals.newPassword === vals.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((vals) => vals.newPassword !== vals.currentPassword, {
    message: 'New password must be different from your temporary/current password',
    path: ['newPassword'],
  });

const ROLE_HOME = {
  admin: '/admin',
  receptionist: '/reception',
  doctor: '/doctor',
  lab_technician: '/laboratory',
  cashier: '/cashier',
  pharmacist: '/pharmacy',
};

export function ChangePassword() {
  const { user, changePassword, logout, isChangingPassword } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const data = await changePassword(values);
      const target = ROLE_HOME[data.user.role] || '/';
      navigate(target, { replace: true });
    } catch (err) {
      setServerError(err.response?.data?.message || 'Failed to change password');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        <p className="font-semibold">Password Change Required</p>
        <p className="mt-0.5 text-xs">
          Hello {user?.fullName || 'staff member'}, you must replace your temporary password before
          accessing the system.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">
            Temporary / Current Password
          </label>
          <input
            type="password"
            autoComplete="current-password"
            {...register('currentPassword')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            placeholder="Enter temporary password"
          />
          {errors.currentPassword && (
            <p className="mt-1 text-xs text-red-600">{errors.currentPassword.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">New Password</label>
          <input
            type="password"
            autoComplete="new-password"
            {...register('newPassword')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            placeholder="Minimum 6 characters"
          />
          {errors.newPassword && (
            <p className="mt-1 text-xs text-red-600">{errors.newPassword.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Confirm New Password</label>
          <input
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            placeholder="Re-enter new password"
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isChangingPassword}
          className="w-full rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
        >
          {isChangingPassword ? 'Updating password...' : 'Save New Password'}
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Sign Out
        </button>
      </form>
    </div>
  );
}
