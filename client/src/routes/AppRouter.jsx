import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { MainLayout } from '../layouts/MainLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';
import { Login } from '../pages/auth/Login';
import { ChangePassword } from '../pages/auth/ChangePassword';
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { StaffManagement } from '../pages/admin/StaffManagement';
import { DoctorManagement } from '../pages/admin/DoctorManagement';
import { AdminPatients } from '../pages/admin/AdminPatients';
import { AdminAppointments } from '../pages/admin/AdminAppointments';
import { AdminQueue } from '../pages/admin/AdminQueue';
import { AdminLaboratory } from '../pages/admin/AdminLaboratory';
import { AdminPharmacy } from '../pages/admin/AdminPharmacy';
import { AdminBilling } from '../pages/admin/AdminBilling';
import { AdminReports } from '../pages/admin/AdminReports';
import { AdminRoles } from '../pages/admin/AdminRoles';
import { AdminAuditLogs } from '../pages/admin/AdminAuditLogs';
import { AdminSettings } from '../pages/admin/AdminSettings';
import { ReceptionDashboard } from '../pages/reception/ReceptionDashboard';
import { PatientList } from '../pages/reception/PatientList';
import { PatientRegistration } from '../pages/reception/PatientRegistration';
import { AppointmentBooking } from '../pages/reception/AppointmentBooking';
import { CashierDashboard } from '../pages/cashier/CashierDashboard';
import { Invoices } from '../pages/cashier/Invoices';
import { Payments } from '../pages/cashier/Payments';
import { Receipts } from '../pages/cashier/Receipts';
import { DoctorDashboard } from '../pages/doctor/DoctorDashboard';
import { DoctorQueue } from '../pages/doctor/DoctorQueue';
import { PatientExamination } from '../pages/doctor/PatientExamination';
import { DoctorConsultations } from '../pages/doctor/DoctorConsultations';
import { DoctorLabResults } from '../pages/doctor/DoctorLabResults';
import { DoctorPrescriptions } from '../pages/doctor/DoctorPrescriptions';
import { DoctorFollowUps } from '../pages/doctor/DoctorFollowUps';
import { DoctorPatientHistory } from '../pages/doctor/DoctorPatientHistory';
import { LaboratoryDashboard } from '../pages/laboratory/LaboratoryDashboard';
import { TestCatalog } from '../pages/laboratory/TestCatalog';
import { LabRequests } from '../pages/laboratory/LabRequests';
import { PharmacyDashboard } from '../pages/pharmacy/PharmacyDashboard';
import { MedicineInventory } from '../pages/pharmacy/MedicineInventory';
import { Prescriptions } from '../pages/pharmacy/Prescriptions';
import { Dispensing } from '../pages/pharmacy/Dispensing';
import { useAuth } from '../contexts/AuthContext';

const ROLE_HOME = {
  admin: '/admin',
  receptionist: '/reception',
  doctor: '/doctor',
  lab_technician: '/laboratory',
  cashier: '/cashier',
  pharmacist: '/pharmacy',
};

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
}

function PlaceholderPage({ title }) {
  return (
    <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-500">Module implementation coming in next phase.</p>
    </div>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/change-password" element={<ChangePassword />} />
        </Route>

        <Route element={<RoleRoute allowedRoles={['admin']} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/staff" element={<StaffManagement />} />
            <Route path="/admin/doctors" element={<DoctorManagement />} />
            <Route path="/admin/patients" element={<AdminPatients />} />
            <Route path="/admin/appointments" element={<AdminAppointments />} />
            <Route path="/admin/queue" element={<AdminQueue />} />
            <Route path="/admin/laboratory" element={<AdminLaboratory />} />
            <Route path="/admin/pharmacy" element={<AdminPharmacy />} />
            <Route path="/admin/billing" element={<AdminBilling />} />
            <Route path="/admin/reports" element={<AdminReports />} />
            <Route path="/admin/roles" element={<AdminRoles />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
          </Route>
        </Route>

        <Route element={<MainLayout />}>
          <Route path="/" element={<HomeRedirect />} />

          <Route element={<RoleRoute allowedRoles={['receptionist']} />}>
            <Route path="/reception" element={<ReceptionDashboard />} />
            <Route path="/reception/patients" element={<PatientList />} />
            <Route path="/reception/register" element={<PatientRegistration />} />
            <Route path="/reception/appointments" element={<AppointmentBooking />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={['doctor']} />}>
            <Route path="/doctor" element={<DoctorDashboard />} />
            <Route path="/doctor/queue" element={<DoctorQueue />} />
            <Route path="/doctor/consultations" element={<DoctorConsultations />} />
            <Route path="/doctor/consultations/:id" element={<PatientExamination />} />
            <Route path="/doctor/lab-results" element={<DoctorLabResults />} />
            <Route path="/doctor/prescriptions" element={<DoctorPrescriptions />} />
            <Route path="/doctor/follow-ups" element={<DoctorFollowUps />} />
            <Route path="/doctor/history" element={<DoctorPatientHistory />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={['lab_technician']} />}>
            <Route path="/laboratory" element={<LaboratoryDashboard />} />
            <Route path="/laboratory/requests" element={<LabRequests />} />
            <Route path="/laboratory/tests" element={<TestCatalog />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={['cashier']} />}>
            <Route path="/cashier" element={<CashierDashboard />} />
            <Route path="/cashier/invoices" element={<Invoices />} />
            <Route path="/cashier/payments" element={<Payments />} />
            <Route path="/cashier/receipts" element={<Receipts />} />
          </Route>

          <Route element={<RoleRoute allowedRoles={['pharmacist']} />}>
            <Route path="/pharmacy" element={<PharmacyDashboard />} />
            <Route path="/pharmacy/prescriptions" element={<Prescriptions />} />
            <Route path="/pharmacy/inventory" element={<MedicineInventory />} />
            <Route path="/pharmacy/dispensing" element={<Dispensing />} />
          </Route>

          <Route path="/unauthorized" element={<PlaceholderPage title="403 - Unauthorized" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
