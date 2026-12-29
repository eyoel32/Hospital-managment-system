import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { patientsApi } from '../../api/patients.api';
import { doctorsApi } from '../../api/doctors.api';
import { STALE_TIME } from '../../utils/queryPolicies';
import { appointmentsApi } from '../../api/appointments.api';

const ethiopianLocalRegex = /^0?[79]\d{8}$/;

const walkInSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other']),
  phone: z.string().regex(ethiopianLocalRegex, 'Enter 9 digits starting with 9 or 7 (e.g. 911223344)'),
  address: z.string().min(2, 'Residential address is required'),
  emergencyContactName: z.string().min(2, 'Emergency contact name is required'),
  emergencyContactPhone: z
    .string()
    .regex(ethiopianLocalRegex, 'Enter 9 digits starting with 9 or 7'),
  doctorId: z.string().min(1, 'Please select a doctor'),
  registrationFeeETB: z.coerce.number().min(0, 'Registration fee must be 0 or greater'),
});

function normalizeEthiopianPhone(val) {
  const digits = String(val).replace(/\D/g, '');
  const local = digits.startsWith('0') ? digits.slice(1) : digits;
  return `+251${local}`;
}

function calculateAge(dob) {
  if (!dob) return '';
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? String(age) : '';
}

export function PatientRegistration() {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data: doctorsData } = useQuery({
    queryKey: ['doctors'],
    queryFn: () => doctorsApi.list(),
    staleTime: STALE_TIME.DOCTORS,
  });
  const rawDoctors = Array.isArray(doctorsData)
    ? doctorsData
    : doctorsData?.items || doctorsData?.doctors || [];
  const doctors = rawDoctors.filter((d) => d.isActive && d.user?.isActive !== false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(walkInSchema),
    defaultValues: { gender: 'male', registrationFeeETB: 300 },
  });

  const dobValue = watch('dateOfBirth');
  const selectedDoctorId = watch('doctorId');
  const selectedDoctor = doctors.find((d) => d._id === selectedDoctorId);
  const calculatedAge = calculateAge(dobValue);
  const registrationDate = new Date().toLocaleDateString();

  const mutation = useMutation({
    mutationFn: async (vals) => {
      const patient = await patientsApi.create({
        firstName: vals.firstName,
        lastName: vals.lastName,
        dateOfBirth: vals.dateOfBirth,
        gender: vals.gender,
        phone: normalizeEthiopianPhone(vals.phone),
        address: vals.address,
        emergencyContact: {
          name: vals.emergencyContactName,
          phone: normalizeEthiopianPhone(vals.emergencyContactPhone),
          relationship: 'Emergency Contact',
        },
      });

      const todayIso = new Date().toISOString().split('T')[0];
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const startTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const endDate = new Date(now.getTime() + 15 * 60000);
      const endTime = `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`;

      const appointment = await appointmentsApi.book({
        patientId: patient._id,
        doctorId: vals.doctorId,
        appointmentDate: todayIso,
        startTime,
        endTime,
        reason: 'Walk-in Registration',
        consultationPrice: Math.round(vals.registrationFeeETB * 100),
      });

      return { patient, appointment };
    },
    onSuccess: ({ patient, appointment }) => {
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'patients'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['cashier', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'reception'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'cashier'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'admin'] });
      const invoiceLabel = appointment?.invoice?.invoiceNumber
        ? ` Invoice ${appointment.invoice.invoiceNumber}`
        : ' Invoice';
      const statusLabel = appointment?.status || 'pending_payment';
      const invoiceStatus = appointment?.invoice?.status || 'unpaid';
      setSuccessMsg(
        `Registration completed for ${patient.firstName} ${patient.lastName}.${invoiceLabel} sent to Cashier (${invoiceStatus}). Visit status: ${statusLabel}.`
      );
      reset({ gender: 'male', registrationFeeETB: 300 });
    },
    onError: (err) => {
      if (err.code === 'ECONNABORTED') {
        setServerError(
          'Request timed out while saving registration. Please check the Patient List and Cashier invoices before submitting again to avoid duplicates.'
        );
        return;
      }
      setServerError(err.response?.data?.message || err.message || 'Registration failed');
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Walk-In Patient Registration</h1>
        <p className="text-sm text-[#64748B]">
          Register walk-in patients and generate an unpaid registration invoice for the Cashier
        </p>
      </div>

      {successMsg ? (
        <div className="space-y-4 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70">
          <div className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            {successMsg}
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="rounded-xl bg-[#1677F2] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600"
          >
            Register Another Patient
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit((vals) => {
            if (mutation.isPending) return;
            setServerError('');
            setSuccessMsg('');
            mutation.mutate(vals);
          })}
          className="space-y-6 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200/70"
        >
        {serverError && (
          <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
        )}
        {successMsg && (
          <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{successMsg}</div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#142B55]">1. First Name</label>
            <input {...register('firstName')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            {errors.firstName && <p className="mt-1 text-xs text-red-600">{errors.firstName.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">2. Last Name</label>
            <input {...register('lastName')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            {errors.lastName && <p className="mt-1 text-xs text-red-600">{errors.lastName.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">3. Date of Birth</label>
            <input type="date" {...register('dateOfBirth')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            {errors.dateOfBirth && <p className="mt-1 text-xs text-red-600">{errors.dateOfBirth.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">4. Age (Auto-Calculated)</label>
            <input
              readOnly
              value={calculatedAge ? `${calculatedAge} years` : ''}
              placeholder="Calculated from DOB"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-[#64748B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">5. Gender</label>
            <select {...register('gender')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">6. Phone Number (+251)</label>
            <div className="mt-1 flex items-center rounded-xl border border-slate-200">
              <span className="bg-slate-100 px-3 py-2 text-sm font-semibold text-[#142B55]">+251</span>
              <input
                {...register('phone')}
                placeholder="911223344"
                className="w-full rounded-r-xl px-3 py-2 text-sm focus:outline-none"
              />
            </div>
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#142B55]">7. Residential Address</label>
            <input {...register('address')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            {errors.address && <p className="mt-1 text-xs text-red-600">{errors.address.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">8. Emergency Contact Name</label>
            <input {...register('emergencyContactName')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            {errors.emergencyContactName && (
              <p className="mt-1 text-xs text-red-600">{errors.emergencyContactName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">9. Emergency Contact Phone (+251)</label>
            <div className="mt-1 flex items-center rounded-xl border border-slate-200">
              <span className="bg-slate-100 px-3 py-2 text-sm font-semibold text-[#142B55]">+251</span>
              <input
                {...register('emergencyContactPhone')}
                placeholder="911223344"
                className="w-full rounded-r-xl px-3 py-2 text-sm focus:outline-none"
              />
            </div>
            {errors.emergencyContactPhone && (
              <p className="mt-1 text-xs text-red-600">{errors.emergencyContactPhone.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">10. Registration Date</label>
            <input
              readOnly
              value={registrationDate}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-[#64748B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">11. Select Doctor</label>
            <select {...register('doctorId')} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="">-- Select Doctor --</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.user?.fullName || d.fullName || 'Unnamed Doctor'} ({d.department || 'General'})
                </option>
              ))}
            </select>
            {errors.doctorId && <p className="mt-1 text-xs text-red-600">{errors.doctorId.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">
              12. Doctor Schedule & Availability
            </label>
            <input
              readOnly
              value={
                selectedDoctor
                  ? `${selectedDoctor.isActive ? 'Available' : 'Unavailable'} • ${selectedDoctor.specialization || selectedDoctor.department || 'General'}${selectedDoctor.consultationFee != null ? ` • ETB ${(selectedDoctor.consultationFee / 100).toFixed(2)}` : ''}`
                  : 'Select a doctor to view availability'
              }
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-[#64748B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142B55]">13. Registration Fee (ETB)</label>
            <input
              type="number"
              step="0.01"
              {...register('registrationFeeETB')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-[#142B55]"
            />
            {errors.registrationFeeETB && (
              <p className="mt-1 text-xs text-red-600">{errors.registrationFeeETB.message}</p>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full rounded-xl bg-[#1677F2] py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
        >
          {mutation.isPending ? 'Completing Registration...' : 'Complete Registration'}
        </button>
      </form>
      )}
    </div>
  );
}
