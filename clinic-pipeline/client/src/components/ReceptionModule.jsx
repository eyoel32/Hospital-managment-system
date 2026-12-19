import { useState } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  CalendarClock,
  Users,
  Search,
  Send,
  X,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api';

const STATUS_BADGE = {
  PENDING_REG_PAYMENT: 'bg-amber-100 text-amber-800',
  WAITING_FOR_DOCTOR: 'bg-blue-100 text-blue-800',
  FOLLOWUP_SCHEDULED: 'bg-violet-100 text-violet-800',
  PENDING_LAB_PAYMENT: 'bg-orange-100 text-orange-800',
  IN_LAB: 'bg-cyan-100 text-cyan-800',
  AT_PHARMACY: 'bg-indigo-100 text-indigo-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
};

export function ReceptionModule({ encounters, patients, doctors, catalog, onRefresh }) {
  const [tab, setTab] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [drawerPatient, setDrawerPatient] = useState(null);
  const [drawerHistory, setDrawerHistory] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Registration form state
  const [existingPatientId, setExistingPatientId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [age, setAge] = useState('');
  const [isEstimatedDob, setIsEstimatedDob] = useState(false);
  const [gender, setGender] = useState('MALE');
  const [phone, setPhone] = useState('');
  const [subCity, setSubCity] = useState('');
  const [woreda, setWoreda] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [emName, setEmName] = useState('');
  const [emPhone, setEmPhone] = useState('');
  const [doctorId, setDoctorId] = useState(doctors[0]?._id || '');

  const regService = catalog.find((c) => c.category === 'REGISTRATION');
  const selectedDoctor = doctors.find((d) => d._id === doctorId) || doctors[0];
  const todaySlot =
    selectedDoctor?.schedule?.find((s) => s.dayOfWeek === new Date().getDay()) ||
    selectedDoctor?.schedule?.[0];

  const handleDobChange = (val) => {
    setDateOfBirth(val);
    setIsEstimatedDob(false);
    if (val) {
      const years = Math.max(0, new Date().getFullYear() - new Date(val).getFullYear());
      setAge(String(years));
    }
  };

  const handleAgeChange = (val) => {
    setAge(val);
    const num = Number(val);
    if (!Number.isNaN(num) && num >= 0) {
      const year = new Date().getFullYear() - num;
      setDateOfBirth(`${year}-01-01`);
      setIsEstimatedDob(true);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/patients/register', {
        existingPatientId: existingPatientId || undefined,
        firstName,
        lastName,
        dateOfBirth,
        isEstimatedDob,
        gender,
        phone,
        address: { subCity, woreda, houseNumber },
        emergencyContact: { name: emName, phone: emPhone },
        doctorId: selectedDoctor?._id,
        serviceCode: regService?.code,
      });
      setMsg('Patient registered & routed to Cashier.');
      setExistingPatientId('');
      setFirstName('');
      setLastName('');
      setPhone('');
      onRefresh();
    } catch (e2) {
      setErr(e2.response?.data?.message || e2.message);
    }
  };

  const handleDispatchLab = async (encounterId) => {
    setErr('');
    try {
      await api.post(`/encounters/${encounterId}/dispatch-lab`);
      setMsg('Lab order dispatched.');
      onRefresh();
    } catch (e2) {
      setErr(e2.response?.data?.message || e2.message);
    }
  };

  const openPatientDrawer = async (p) => {
    setDrawerPatient(p);
    const res = await api.get(`/patients/${p._id}/history`);
    setDrawerHistory(res.data.data || []);
  };

  const startNewVisit = (p) => {
    setExistingPatientId(p._id);
    setFirstName(p.firstName);
    setLastName(p.lastName);
    setDateOfBirth(p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : '');
    setGender(p.gender);
    setPhone(p.phone.replace('+251', ''));
    setDrawerPatient(null);
    setTab('registration');
  };

  const followUps = encounters.filter(
    (e) =>
      e.status === 'FOLLOWUP_SCHEDULED' &&
      (!search ||
        e.patientSnapshot?.fullName?.toLowerCase().includes(search.toLowerCase()) ||
        e.patientSnapshot?.mrn?.toLowerCase().includes(search.toLowerCase()) ||
        e.patientSnapshot?.phone?.includes(search))
  );

  const filteredPatients = patients.filter(
    (p) =>
      !search ||
      `${p.firstName} ${p.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
      p.mrn.toLowerCase().includes(search.toLowerCase()) ||
      p.phone.includes(search)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'registration', label: 'Registration', icon: UserPlus },
          { id: 'booking', label: 'Booking Appointment', icon: CalendarClock },
          { id: 'patients', label: 'Patients', icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            {[
              { label: 'New Registrations', val: encounters.length },
              { label: 'At Cashier', val: encounters.filter((e) => e.status.includes('PAYMENT')).length },
              { label: "Today's Follow-Ups", val: encounters.filter((e) => e.status === 'FOLLOWUP_SCHEDULED').length },
              { label: 'In Lab', val: encounters.filter((e) => e.status === 'IN_LAB').length },
              { label: 'Completed Visits', val: encounters.filter((e) => e.status === 'COMPLETED').length },
            ].map((k) => (
              <div key={k.label} className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Live Patient Status Board</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Visit #</th>
                    <th className="py-2">Patient</th>
                    <th className="py-2">Doctor & Room</th>
                    <th className="py-2">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {encounters.map((e) => (
                    <tr key={e._id}>
                      <td className="py-2.5 font-mono text-xs">{e.visitNumber}</td>
                      <td className="py-2.5 font-medium">{e.patientSnapshot?.fullName}</td>
                      <td className="py-2.5 text-slate-600">
                        {e.doctorId?.fullName} ({e.assignedScheduleSlot?.room})
                      </td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[e.status] || ''}`}>
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'registration' && (
        <form onSubmit={handleRegister} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
            <h3 className="font-bold text-slate-900">Patient Demographics (+251)</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="First Name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Last Name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => handleDobChange(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Age"
                value={age}
                onChange={(e) => handleAgeChange(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              />
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <option value="MALE">MALE</option>
                <option value="FEMALE">FEMALE</option>
              </select>
            </div>
            <div className="flex items-center rounded-lg border">
              <span className="bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">+251</span>
              <input
                required
                placeholder="911223344"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input placeholder="Sub-City" value={subCity} onChange={(e) => setSubCity(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
              <input placeholder="Woreda" value={woreda} onChange={(e) => setWoreda(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
              <input placeholder="House #" value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Emergency Name" value={emName} onChange={(e) => setEmName(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
              <input placeholder="Emergency +251..." value={emPhone} onChange={(e) => setEmPhone(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-4 rounded-xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
            <h3 className="font-bold text-slate-900">Doctor & Fee Assignment</h3>
            <div>
              <label className="text-xs font-semibold text-slate-500">Registration Timestamp</label>
              <input readOnly value={new Date().toLocaleString()} className="mt-1 w-full rounded-lg border bg-slate-50 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Select Doctor</label>
              <select
                value={selectedDoctor?._id || ''}
                onChange={(e) => setDoctorId(e.target.value)}
                className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.fullName} — {d.department}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Auto-Assigned Shift & Room</label>
              <input
                readOnly
                value={todaySlot ? `${todaySlot.startTime} - ${todaySlot.endTime} (${todaySlot.room})` : 'Room 101'}
                className="mt-1 w-full rounded-lg border bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Registration Fee (Read-Only ETB)</label>
              <input
                readOnly
                value={`${regService?.basePriceETB ?? 300} ETB`}
                className="mt-1 w-full rounded-lg border bg-slate-50 px-3 py-2 text-sm font-bold text-blue-700"
              />
            </div>
            <button type="submit" className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Complete Registration
            </button>
          </div>
        </form>
      )}

      {tab === 'booking' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Search follow-ups by Name, +251 Phone, or MRN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {followUps.map((e) => (
              <div key={e._id} className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{e.patientSnapshot?.fullName}</p>
                    <p className="text-xs text-slate-500">{e.patientSnapshot?.mrn} • {e.patientSnapshot?.phone}</p>
                  </div>
                  <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                    Follow-Up
                  </span>
                </div>
                <p className="mt-3 text-xs text-slate-600">
                  Ordered Labs: {e.doctorOrders?.labTests?.join(', ') || 'None'}
                </p>
                <button
                  onClick={() => handleDispatchLab(e._id)}
                  className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Lab Info to Lab Technician
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'patients' && (
        <div className="space-y-4">
          <input
            placeholder="Search master directory by Name, MRN, or +251 Phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-md rounded-lg border bg-white px-3 py-2 text-sm"
          />
          <div className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">MRN</th>
                  <th className="py-2">Name</th>
                  <th className="py-2">Phone</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredPatients.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 font-mono text-xs">{p.mrn}</td>
                    <td className="py-2.5 font-medium">{p.firstName} {p.lastName}</td>
                    <td className="py-2.5 text-slate-600">{p.phone}</td>
                    <td className="py-2.5">
                      <button onClick={() => openPatientDrawer(p)} className="text-xs font-semibold text-blue-600 hover:underline">
                        View History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {drawerPatient && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="w-full max-w-md bg-white p-6 shadow-xl overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900">{drawerPatient.firstName} {drawerPatient.lastName}</h3>
                <p className="text-xs text-slate-500">{drawerPatient.mrn} • {drawerPatient.phone}</p>
              </div>
              <button onClick={() => setDrawerPatient(null)}><X className="h-5 w-5" /></button>
            </div>
            <button
              onClick={() => startNewVisit(drawerPatient)}
              className="mt-4 w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white"
            >
              Start New Visit
            </button>
            <div className="mt-5 space-y-3">
              <h4 className="text-xs font-bold uppercase text-slate-500">Visit History</h4>
              {drawerHistory.map((h) => (
                <div key={h._id} className="rounded-lg border p-3 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>{h.visitNumber}</span>
                    <span className="flex items-center gap-1 text-emerald-700">
                      {h.status === 'COMPLETED' && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {h.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-500">{new Date(h.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
