import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Copy, Check, KeyRound, Pencil, Trash2 } from 'lucide-react';
import { usersApi } from '../../api/users.api';
import { useAuth } from '../../contexts/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { DataTable } from '../../components/common/DataTable';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/StatusBadge';

const ROLES = ['admin', 'receptionist', 'doctor', 'lab_technician', 'cashier', 'pharmacist'];

const createStaffSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Minimum 6 characters'),
  role: z.enum(ROLES),
});

const editStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email is required'),
  role: z.enum(ROLES),
});

export function StaffManagement() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300).trim();
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Edit staff modal state
  const [editTarget, setEditTarget] = useState(null);
  const [editError, setEditError] = useState('');

  // Delete staff modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  // Reset password modal state (temporary password is kept only in memory until dismissed)
  const [resetTarget, setResetTarget] = useState(null);
  const [resetResult, setResetResult] = useState(null);
  const [resetError, setResetError] = useState('');
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['users', debouncedSearch],
    queryFn: () => usersApi.list({ search: debouncedSearch || undefined }),
  });

  const createMutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setIsModalOpen(false);
      reset();
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Failed to create staff');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }) => usersApi.update({ id, isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const updateStaffMutation = useMutation({
    mutationFn: usersApi.update,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setEditTarget(null);
      setEditError('');
      setSuccessMsg(`Staff member "${updated.fullName}" updated successfully.`);
    },
    onError: (err) => {
      setEditError(err.response?.data?.message || 'Failed to update staff member');
    },
  });

  const deleteStaffMutation = useMutation({
    mutationFn: usersApi.delete,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setDeleteTarget(null);
      setDeleteError('');
      setSuccessMsg(result.message || 'Staff account updated successfully.');
    },
    onError: (err) => {
      setDeleteError(err.response?.data?.message || 'Failed to delete staff account');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: usersApi.resetPassword,
    onSuccess: (result) => {
      setResetError('');
      setResetResult(result);
      setCopied(false);
      setSuccessMsg(
        `Temporary password generated for ${result.user.fullName}. They will be required to change it on their next login.`
      );
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => {
      setResetError(err.response?.data?.message || 'Failed to reset staff password');
    },
  });

  const closeResetModal = () => {
    setResetTarget(null);
    setResetResult(null);
    setResetError('');
    setCopied(false);
  };

  const handleCopyTempPassword = async () => {
    if (!resetResult?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(resetResult.temporaryPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setResetError('Unable to copy automatically. Please select and copy the password manually.');
    }
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { role: 'receptionist' },
  });

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEditForm,
    formState: { errors: editErrors },
  } = useForm({
    resolver: zodResolver(editStaffSchema),
    defaultValues: { fullName: '', email: '', role: 'receptionist' },
  });

  const openEditModal = (row) => {
    setEditError('');
    setEditTarget(row);
    resetEditForm({
      fullName: row.fullName || '',
      email: row.email || '',
      role: row.role || 'receptionist',
    });
  };

  const closeEditModal = () => {
    setEditTarget(null);
    setEditError('');
    resetEditForm({ fullName: '', email: '', role: 'receptionist' });
  };

  const columns = [
    { key: 'fullName', label: 'Full Name' },
    { key: 'email', label: 'Email' },
    {
      key: 'role',
      label: 'Role',
      render: (row) => <span className="capitalize">{row.role.replace('_', ' ')}</span>,
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={row.isActive ? 'active' : 'inactive'} />
          {row.mustChangePassword && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
              Password Reset Pending
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => {
        const isSelf = String(row._id) === String(currentUser?._id);
        const canReset = row.isActive && !isSelf;
        return (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => openEditModal(row)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => toggleActiveMutation.mutate({ id: row._id, isActive: !row.isActive })}
              className="text-xs font-medium text-teal-600 hover:text-teal-800"
            >
              {row.isActive ? 'Deactivate' : 'Activate'}
            </button>
            {canReset && (
              <button
                type="button"
                onClick={() => {
                  setResetError('');
                  setResetResult(null);
                  setCopied(false);
                  setResetTarget(row);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-900"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset Password
              </button>
            )}
            {!isSelf && (
              <button
                type="button"
                onClick={() => {
                  setDeleteError('');
                  setDeleteTarget(row);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Management</h1>
          <p className="text-sm text-slate-500">Manage hospital staff accounts and roles</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setServerError('');
            setIsModalOpen(true);
          }}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          Add Staff
        </button>
      </div>

      {successMsg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or email..."
        className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
      />

      <DataTable columns={columns} data={data?.items} isLoading={isLoading} />

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create Staff Account">
        <form
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
        >
          {serverError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name</label>
            <input
              {...register('fullName')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              {...register('email')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              {...register('password')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Role</label>
            <select
              {...register('role')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={closeEditModal}
        title="Edit Staff Member"
      >
        <form
          onSubmit={handleEditSubmit((vals) =>
            updateStaffMutation.mutate({
              id: editTarget._id,
              fullName: vals.fullName.trim(),
              email: vals.email.trim().toLowerCase(),
              role: vals.role,
            })
          )}
          className="space-y-4"
        >
          {editError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{editError}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name</label>
            <input
              {...registerEdit('fullName')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {editErrors.fullName && (
              <p className="mt-1 text-xs text-red-600">{editErrors.fullName.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              {...registerEdit('email')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {editErrors.email && (
              <p className="mt-1 text-xs text-red-600">{editErrors.email.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Role</label>
            <select
              {...registerEdit('role')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.replace('_', ' ')}
                </option>
              ))}
            </select>
            {editErrors.role && (
              <p className="mt-1 text-xs text-red-600">{editErrors.role.message}</p>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeEditModal}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateStaffMutation.isPending}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {updateStaffMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError('');
        }}
        title="Delete Staff Account"
      >
        <div className="space-y-4">
          {deleteError && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{deleteError}</div>
          )}
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            <p>
              Are you sure you want to delete{' '}
              <span className="font-semibold">{deleteTarget?.fullName}</span> (
              <span className="capitalize">{deleteTarget?.role?.replace('_', ' ')}</span>)?
            </p>
            <p className="mt-2 text-xs text-red-800">
              If this account has existing records or activity history, it will be deactivated
              instead of permanently deleted to preserve audit and clinical integrity.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError('');
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleteStaffMutation.isPending}
              onClick={() => deleteStaffMutation.mutate(deleteTarget._id)}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {deleteStaffMutation.isPending ? 'Processing...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={closeResetModal}
        title={resetResult ? 'Temporary Password Generated' : 'Reset Staff Password'}
      >
        {!resetResult ? (
          <div className="space-y-4">
            {resetError && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{resetError}</div>
            )}
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p>
                You are about to reset the password for{' '}
                <span className="font-semibold">{resetTarget?.fullName}</span> (
                <span className="capitalize">{resetTarget?.role?.replace('_', ' ')}</span>).
              </p>
              <p className="mt-2 text-xs text-amber-800">
                Their current password will be permanently replaced, any active session will be
                invalidated, and they will be forced to set a new password upon logging in with the
                temporary password.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeResetModal}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetPasswordMutation.isPending}
                onClick={() => resetPasswordMutation.mutate(resetTarget._id)}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {resetPasswordMutation.isPending ? 'Resetting...' : 'Confirm Reset'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {resetError && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{resetError}</div>
            )}
            <p className="text-sm text-slate-700">
              Share this temporary password securely with{' '}
              <span className="font-semibold">{resetResult.user.fullName}</span>. It will only be
              shown <strong>once</strong> and cannot be retrieved after closing this dialog.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5">
              <code className="select-all font-mono text-base font-bold tracking-wider text-slate-900">
                {resetResult.temporaryPassword}
              </code>
              <button
                type="button"
                onClick={handleCopyTempPassword}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Password'}
              </button>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={closeResetModal}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
