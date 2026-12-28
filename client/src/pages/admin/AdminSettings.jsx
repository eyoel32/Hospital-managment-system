import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api/admin.api';
import { STALE_TIME } from '../../utils/queryPolicies';

export function AdminSettings() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: adminApi.getSettings,
    staleTime: STALE_TIME.REFERENCE,
  });

  const [form, setForm] = useState({
    clinicName: '',
    phone: '',
    email: '',
    address: '',
    workingHours: '',
    defaultConsultationFee: 300,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        clinicName: settings.clinicName || '',
        phone: settings.phone || '',
        email: settings.email || '',
        address: settings.address || '',
        workingHours: settings.workingHours || '',
        defaultConsultationFee: settings.defaultConsultationFee ?? 300,
      });
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: adminApi.updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate({
      ...form,
      defaultConsultationFee: Number(form.defaultConsultationFee) || 0,
    });
  };

  if (isLoading) {
    return <div className="p-8 text-sm text-[#64748B]">Loading clinic settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Clinic Settings</h1>
        <p className="text-sm text-[#64748B]">Configure clinic identity, contact details, and default fees</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70"
      >
        <div>
          <label className="block text-xs font-semibold text-[#142B55]">Clinic Name</label>
          <input
            type="text"
            value={form.clinicName}
            onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#142B55]">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#142B55]">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#142B55]">Address</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#142B55]">Working Hours</label>
            <input
              type="text"
              value={form.workingHours}
              onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#142B55]">Default Consultation Fee (ETB)</label>
            <input
              type="number"
              value={form.defaultConsultationFee}
              onChange={(e) => setForm({ ...form, defaultConsultationFee: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1677F2] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-xl bg-[#1677F2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving...' : 'Save Settings'}
          </button>
          {mutation.isSuccess && (
            <span className="text-xs font-medium text-[#10B981]">Settings saved successfully.</span>
          )}
          {mutation.isError && (
            <span className="text-xs font-medium text-[#EF4444]">Failed to save settings.</span>
          )}
        </div>
      </form>
    </div>
  );
}
