import { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { LogOut, ShieldAlert, Banknote, Stethoscope, FlaskConical, Pill, Settings } from 'lucide-react';
import { api } from './api';
import { ReceptionModule } from './components/ReceptionModule';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@clinic.et', role: 'ADMIN' },
  { label: 'Reception', email: 'reception@clinic.et', role: 'RECEPTION' },
  { label: 'Cashier', email: 'cashier@clinic.et', role: 'CASHIER' },
  { label: 'Dr. Selamawit', email: 'doctor1@clinic.et', role: 'DOCTOR' },
  { label: 'Lab Tech', email: 'lab@clinic.et', role: 'LAB_TECH' },
  { label: 'Pharmacist', email: 'pharmacy@clinic.et', role: 'PHARMACIST' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('reception@clinic.et');
  const [password, setPassword] = useState('Password123!');
  const [authError, setAuthError] = useState('');

  const [encounters, setEncounters] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [catalog, setCatalog] = useState([]);

  // Cashier PIN modal
  const [pinInvoice, setPinInvoice] = useState(null);
  const [adminPin, setAdminPin] = useState('');
  const [discountETB, setDiscountETB] = useState(0);
  const [discountReason, setDiscountReason] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [txRef, setTxRef] = useState('');

  // Doctor consult state
  const [activeEnc, setActiveEnc] = useState(null);
  const [checkupNotes, setCheckupNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [selectedLabs, setSelectedLabs] = useState([]);

  const loadData = useCallback(async (currentUser) => {
    if (!currentUser) return;
    const [encRes, catRes, docRes] = await Promise.all([
      api.get('/encounters'),
      api.get('/catalog'),
      api.get('/auth/doctors'),
    ]);
    setEncounters(encRes.data.data || []);
    setCatalog(catRes.data.data || []);
    setDoctors(docRes.data.data || []);

    if (['ADMIN', 'CASHIER', 'RECEPTION'].includes(currentUser.role)) {
      const invRes = await api.get('/invoices');
      setInvoices(invRes.data.data || []);
    }
    if (['ADMIN', 'RECEPTION', 'DOCTOR', 'CASHIER'].includes(currentUser.role)) {
      const patRes = await api.get('/patients');
      setPatients(patRes.data.data || []);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('cp_token');
    if (token) {
      api
        .get('/auth/me')
        .then((res) => {
          setUser(res.data.data);
          loadData(res.data.data);
        })
        .catch(() => localStorage.removeItem('cp_token'));
    }
  }, [loadData]);

  useEffect(() => {
    if (!user) return;
    const socket = io('http://localhost:5050');
    socket.on('pipeline:updated', () => {
      loadData(user);
    });
    return () => socket.disconnect();
  }, [user, loadData]);

  const loginAs = async (targetEmail, targetPassword = 'Password123!') => {
    setAuthError('');
    try {
      const res = await api.post('/auth/login', { email: targetEmail, password: targetPassword });
      localStorage.setItem('cp_token', res.data.data.token);
      setUser(res.data.data.user);
      await loadData(res.data.data.user);
    } catch (err) {
      setAuthError(err.response?.data?.message || 'Login failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('cp_token');
    setUser(null);
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
          <h1 className="text-xl font-bold text-slate-900">Clinic Pipeline System</h1>
          <p className="text-xs text-slate-500">Ethiopia (+251 / ETB) • Real-Time RBAC</p>
          {authError && <div className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">{authError}</div>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loginAs(email, password);
            }}
            className="space-y-3"
          >
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full rounded-lg border px-3 py-2 text-sm" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-lg border px-3 py-2 text-sm" />
            <button type="submit" className="w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              Sign In
            </button>
          </form>
          <div className="border-t pt-4">
            <p className="mb-2 text-xs font-semibold text-slate-500">Quick Role Switcher (Demo):</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  onClick={() => loginAs(acc.email)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-6 py-3">
        <div>
          <span className="font-bold text-slate-900">Clinic Pipeline</span>
          <span className="ml-2 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
            {user.role}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              onClick={() => loginAs(acc.email)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                user.role === acc.role ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {acc.label}
            </button>
          ))}
          <button onClick={logout} className="ml-2 flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100">
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-6">
        {user.role === 'RECEPTION' && (
          <ReceptionModule
            encounters={encounters}
            patients={patients}
            doctors={doctors}
            catalog={catalog}
            onRefresh={() => loadData(user)}
          />
        )}

        {user.role === 'CASHIER' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Banknote className="h-5 w-5 text-emerald-600" /> Cashier Payment Queue</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {invoices.filter((i) => i.paymentStatus === 'UNPAID').map((inv) => (
                <div key={inv._id} className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
                  <div className="flex justify-between">
                    <span className="font-mono text-xs font-bold">{inv.receiptNumber}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{inv.invoiceType}</span>
                  </div>
                  <p className="mt-1 font-bold">{inv.patientId?.firstName} {inv.patientId?.lastName} ({inv.patientId?.mrn})</p>
                  <p className="mt-2 text-lg font-bold text-blue-700">Payable: {inv.totalPayableETB} ETB</p>
                  <div className="mt-3 flex gap-2">
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="rounded-lg border px-2 py-1.5 text-xs">
                      <option value="CASH">CASH</option>
                      <option value="TELEBIRR">TELEBIRR</option>
                      <option value="CBE_BIRR">CBE_BIRR</option>
                      <option value="POS_CARD">POS_CARD</option>
                      <option value="INSURANCE">INSURANCE</option>
                    </select>
                    <input placeholder="Tx Ref (optional)" value={txRef} onChange={(e) => setTxRef(e.target.value)} className="flex-1 rounded-lg border px-2 py-1.5 text-xs" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={async () => {
                        await api.post(`/invoices/${inv._id}/pay`, { method: payMethod, transactionRef: txRef });
                        setTxRef('');
                        loadData(user);
                      }}
                      className="flex-1 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Mark PAID
                    </button>
                    <button
                      onClick={() => setPinInvoice(inv)}
                      className="flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Admin PIN Override
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {user.role === 'DOCTOR' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Stethoscope className="h-5 w-5 text-blue-600" /> Doctor Queue (WAITING_FOR_DOCTOR)</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {encounters.filter((e) => e.status === 'WAITING_FOR_DOCTOR').map((enc) => (
                <div key={enc._id} className="rounded-xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
                  <p className="font-bold">{enc.patientSnapshot?.fullName} ({enc.patientSnapshot?.mrn})</p>
                  <p className="text-xs text-slate-500">Visit: {enc.visitNumber}</p>
                  <button
                    onClick={() => {
                      setActiveEnc(enc);
                      setCheckupNotes('');
                      setFollowUpDate('');
                      setSelectedLabs([]);
                    }}
                    className="mt-3 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Open Consultation
                  </button>
                </div>
              ))}
            </div>

            {activeEnc && (
              <div className="rounded-xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-3">
                <h3 className="font-bold">Consulting: {activeEnc.patientSnapshot?.fullName}</h3>
                <textarea
                  placeholder="Checkup Notes..."
                  value={checkupNotes}
                  onChange={(e) => setCheckupNotes(e.target.value)}
                  className="w-full rounded-lg border p-2 text-sm"
                  rows={3}
                />
                <div className="flex flex-wrap gap-3 items-center">
                  <input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} className="rounded-lg border px-3 py-1.5 text-sm" />
                  {catalog.filter((c) => c.category === 'LAB').map((lab) => (
                    <label key={lab.code} className="flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedLabs.includes(lab.code)}
                        onChange={(e) =>
                          setSelectedLabs((prev) =>
                            e.target.checked ? [...prev, lab.code] : prev.filter((x) => x !== lab.code)
                          )
                        }
                      />
                      {lab.name} ({lab.basePriceETB} ETB)
                    </label>
                  ))}
                </div>
                <button
                  onClick={async () => {
                    await api.post(`/encounters/${activeEnc._id}/consult`, {
                      checkupNotes,
                      followUpDate: followUpDate || null,
                      labTests: selectedLabs,
                    });
                    setActiveEnc(null);
                    loadData(user);
                  }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Save Consultation
                </button>
              </div>
            )}
          </div>
        )}

        {user.role === 'LAB_TECH' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><FlaskConical className="h-5 w-5 text-cyan-600" /> Laboratory Queue (IN_LAB)</h2>
            {encounters.filter((e) => e.status === 'IN_LAB').map((enc) => (
              <div key={enc._id} className="flex items-center justify-between rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
                <div>
                  <p className="font-bold">{enc.patientSnapshot?.fullName} ({enc.patientSnapshot?.mrn})</p>
                  <p className="text-xs text-slate-500">Tests: {enc.doctorOrders?.labTests?.join(', ') || 'General'}</p>
                </div>
                <button
                  onClick={async () => {
                    await api.post(`/encounters/${enc._id}/lab-complete`);
                    loadData(user);
                  }}
                  className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Complete Lab & Send to Pharmacy
                </button>
              </div>
            ))}
          </div>
        )}

        {user.role === 'PHARMACIST' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Pill className="h-5 w-5 text-indigo-600" /> Pharmacy Queue (AT_PHARMACY)</h2>
            {encounters.filter((e) => e.status === 'AT_PHARMACY').map((enc) => (
              <div key={enc._id} className="flex items-center justify-between rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
                <div>
                  <p className="font-bold">{enc.patientSnapshot?.fullName} ({enc.patientSnapshot?.mrn})</p>
                  <p className="text-xs text-slate-500">Visit: {enc.visitNumber}</p>
                </div>
                <button
                  onClick={async () => {
                    await api.post(`/encounters/${enc._id}/pharmacy-complete`, { dispensedNotes: 'Dispensed' });
                    loadData(user);
                  }}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Complete Dispensing
                </button>
              </div>
            ))}
          </div>
        )}

        {user.role === 'ADMIN' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Settings className="h-5 w-5 text-slate-700" /> Admin Service Catalog (ETB)</h2>
            <div className="rounded-xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Code</th>
                    <th className="py-2">Service</th>
                    <th className="py-2">Category</th>
                    <th className="py-2">Price (ETB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {catalog.map((s) => (
                    <tr key={s._id}>
                      <td className="py-2 font-mono text-xs">{s.code}</td>
                      <td className="py-2 font-medium">{s.name}</td>
                      <td className="py-2 text-xs">{s.category}</td>
                      <td className="py-2 font-bold">{s.basePriceETB} ETB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {pinInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-bold text-slate-900">Admin 4-Digit PIN Override</h3>
            <input
              type="password"
              maxLength={4}
              placeholder="Admin PIN (1234)"
              value={adminPin}
              onChange={(e) => setAdminPin(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Discount (ETB)"
              value={discountETB}
              onChange={(e) => setDiscountETB(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <input
              placeholder="Reason"
              value={discountReason}
              onChange={(e) => setDiscountReason(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  await api.post(`/invoices/${pinInvoice._id}/override`, {
                    adminPin,
                    discountETB: Number(discountETB),
                    reason: discountReason,
                  });
                  setPinInvoice(null);
                  setAdminPin('');
                  loadData(user);
                }}
                className="flex-1 rounded-lg bg-amber-600 py-2 text-xs font-semibold text-white"
              >
                Apply Override
              </button>
              <button onClick={() => setPinInvoice(null)} className="rounded-lg border px-4 py-2 text-xs">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
