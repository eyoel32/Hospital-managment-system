import { ShieldCheck } from 'lucide-react';

const ROLES = [
  { role: 'admin', description: 'Full system supervision, user & doctor management, reports, audit logs, and clinic settings.' },
  { role: 'receptionist', description: 'Patient registration, appointment booking, check-in, and front-desk billing.' },
  { role: 'doctor', description: 'Doctor queue, patient examinations, consultations, lab requests, and prescriptions.' },
  { role: 'lab_technician', description: 'Laboratory test catalog, sample processing, result entry, verification, and release.' },
  { role: 'cashier', description: 'Invoice management and payment collection.' },
  { role: 'pharmacist', description: 'Medicine inventory, batch management, prescription acceptance, and dispensing.' },
];

export function AdminRoles() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#142B55]">Roles & Permissions</h1>
        <p className="text-sm text-[#64748B]">Role-based access control enforced on backend APIs</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {ROLES.map((item) => (
          <div key={item.role} className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1677F2]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold capitalize text-[#142B55]">
                {item.role.replace('_', ' ')}
              </h2>
            </div>
            <p className="mt-3 text-sm text-[#64748B]">{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
