import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { ArrowLeft, FlaskConical, FileText, Pill, CalendarCheck } from 'lucide-react';
import { consultationsApi } from '../../api/consultations.api';
import { laboratoryApi } from '../../api/laboratory.api';
import { pharmacyApi } from '../../api/pharmacy.api';
import { StatusBadge } from '../../components/common/StatusBadge';

export function PatientExamination() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  const { data: consultation, isLoading } = useQuery({
    queryKey: ['consultation', id],
    queryFn: () => consultationsApi.getById(id),
  });

  const { data: labTests } = useQuery({
    queryKey: ['lab-tests'],
    queryFn: () => laboratoryApi.listTests(),
  });

  const { data: labRequests } = useQuery({
    queryKey: ['lab-requests', id],
    queryFn: () => laboratoryApi.listRequests({ consultationId: id }),
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  const { data: prescriptions } = useQuery({
    queryKey: ['prescriptions', id],
    queryFn: () => pharmacyApi.listPrescriptions({ consultationId: id }),
  });
  const [selectedTestIds, setSelectedTestIds] = useState([]);
  const [labSearch, setLabSearch] = useState('');

  const [rxMedicineName, setRxMedicineName] = useState('');
  const [rxQuantity, setRxQuantity] = useState(1);
  const [rxItems, setRxItems] = useState([]);

  const [fuRequired, setFuRequired] = useState('no');
  const [fuReason, setFuReason] = useState('');
  const [fuDate, setFuDate] = useState('');
  const [fuTimeframe, setFuTimeframe] = useState('');
  const [fuPriority, setFuPriority] = useState('normal');
  const [fuInstructions, setFuInstructions] = useState('');
  const [fuPrep, setFuPrep] = useState('');
  const [savedFollowUp, setSavedFollowUp] = useState(null);
  const [activeTab, setActiveTab] = useState('notes');

  const followUpMutation = useMutation({
    mutationFn: () =>
      consultationsApi.createFollowUp({
        consultationId: id,
        recommendedDate: fuDate || undefined,
        timeframe: fuTimeframe,
        priority: fuPriority,
        reason: fuReason,
        instructions: fuInstructions,
        preparationInstructions: fuPrep,
      }),
    onSuccess: (plan) => {
      setSavedFollowUp(plan);
      setFuReason('');
      setFuInstructions('');
      setFuPrep('');
      queryClient.invalidateQueries({ queryKey: ['doctor', 'follow-ups'] });
    },
  });

  const handleAddMedicine = () => {
    const trimmed = rxMedicineName.trim();
    const qty = Number(rxQuantity);
    if (!trimmed || !Number.isFinite(qty) || qty < 1) return;
    setRxItems((prev) => [...prev, { medicineName: trimmed, quantity: Math.floor(qty) }]);
    setRxMedicineName('');
    setRxQuantity(1);
  };

  const createRxMutation = useMutation({
    mutationFn: () =>
      pharmacyApi.createPrescription({
        consultationId: id,
        items: rxItems,
      }),
    onSuccess: () => {
      setRxItems([]);
      queryClient.invalidateQueries({ queryKey: ['prescriptions', id] });
    },
  });

  const requestLabMutation = useMutation({
    mutationFn: async () => {
      const currentValues = getValues();
      await consultationsApi.update({ id, ...currentValues });
      return laboratoryApi.createRequest({ consultationId: id, testIds: selectedTestIds });
    },
    onSuccess: () => {
      setSelectedTestIds([]);
      setServerError('');
      setSavedMessage('Laboratory request submitted successfully.');
      queryClient.invalidateQueries({ queryKey: ['lab-requests', id] });
      queryClient.invalidateQueries({ queryKey: ['consultation', id] });
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Failed to submit laboratory request.');
    },
  });

  const { register, handleSubmit, reset, getValues } = useForm();

  useEffect(() => {
    if (consultation) {
      reset({
        symptoms: consultation.symptoms || '',
        examination: consultation.examination || '',
        clinicalNotes: consultation.clinicalNotes || '',
        initialDiagnosis: consultation.initialDiagnosis || '',
        finalDiagnosis: consultation.finalDiagnosis || '',
        treatmentPlan: consultation.treatmentPlan || '',
      });
    }
  }, [consultation, reset]);

  const updateMutation = useMutation({
    mutationFn: (payload) => consultationsApi.update({ id, ...payload }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['consultation', id], updated);
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
      setSavedMessage('Consultation saved.');
      if (updated.status === 'completed') {
        navigate('/doctor/queue');
      }
    },
    onError: (err) => {
      setServerError(err.response?.data?.message || 'Failed to save consultation');
    },
  });

  if (isLoading) {
    return <div className="p-6 text-sm text-slate-500">Loading consultation...</div>;
  }

  if (!consultation) {
    return <div className="p-6 text-sm text-red-600">Consultation not found.</div>;
  }

  const isCompleted = consultation.status === 'completed';
  const tabs = [
    { id: 'notes', label: 'Clinical Notes', icon: FileText },
    { id: 'lab', label: 'Laboratory', icon: FlaskConical, count: labRequests?.length || 0 },
    { id: 'rx', label: 'Prescriptions', icon: Pill, count: prescriptions?.length || 0 },
    { id: 'followup', label: 'Follow-Up', icon: CalendarCheck },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/70 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate('/doctor/queue')}
            className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1677F2] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to queue
          </button>
          <h1 className="text-2xl font-bold text-slate-900">
            Consultation — {consultation.patient?.firstName} {consultation.patient?.lastName}
          </h1>
          <p className="text-sm text-slate-500">
            Patient #{consultation.patient?.patientNumber} • Reason: {consultation.appointment?.reason}
          </p>
        </div>
        <StatusBadge status={consultation.status} />
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-[#1677F2] text-white shadow-sm'
                  : 'bg-white text-[#64748B] ring-1 ring-slate-200 hover:text-[#142B55]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    activeTab === tab.id ? 'bg-white/20' : 'bg-slate-100'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'notes' && (
      <form
        onSubmit={handleSubmit((vals) => {
          setServerError('');
          setSavedMessage('');
          updateMutation.mutate(vals);
        })}
        className="space-y-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
      >
        {serverError && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{serverError}</div>
        )}
        {savedMessage && (
          <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{savedMessage}</div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Symptoms</label>
            <textarea
              rows={3}
              disabled={isCompleted}
              {...register('symptoms')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Examination Findings</label>
            <textarea
              rows={3}
              disabled={isCompleted}
              {...register('examination')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Initial Diagnosis</label>
            <input
              disabled={isCompleted}
              {...register('initialDiagnosis')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Final Diagnosis</label>
            <input
              disabled={isCompleted}
              {...register('finalDiagnosis')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Clinical Notes</label>
          <textarea
            rows={2}
            disabled={isCompleted}
            {...register('clinicalNotes')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Treatment Plan</label>
          <textarea
            rows={2}
            disabled={isCompleted}
            {...register('treatmentPlan')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {!isCompleted && (
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Save Notes
            </button>
            <button
              type="button"
              disabled={updateMutation.isPending}
              onClick={handleSubmit((vals) =>
                updateMutation.mutate({ ...vals, status: 'completed' })
              )}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              Complete Consultation
            </button>
          </div>
        )}
      </form>
      )}

      {activeTab === 'lab' && (
      <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        {!isCompleted && (
          <div className="space-y-3 border-b border-slate-200 pb-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Request Laboratory Tests</h2>
              <input
                type="text"
                value={labSearch}
                onChange={(e) => setLabSearch(e.target.value)}
                placeholder="Search laboratory tests..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm sm:w-64"
              />
            </div>

            {!labTests ? (
              <p className="text-sm text-slate-500">Loading available laboratory tests...</p>
            ) : labTests.length === 0 ? (
              <p className="text-sm text-slate-500">No active laboratory tests available.</p>
            ) : (
              <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {labTests
                  .filter((t) =>
                    !labSearch.trim() ||
                    t.name.toLowerCase().includes(labSearch.trim().toLowerCase())
                  )
                  .map((test) => {
                    const checked = selectedTestIds.includes(test._id);
                    return (
                      <label
                        key={test._id}
                        className={`flex cursor-pointer items-center gap-3 px-3 py-2 text-sm transition-colors ${
                          checked ? 'bg-teal-50 text-teal-900 font-medium' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedTestIds((prev) =>
                              checked ? prev.filter((x) => x !== test._id) : [...prev, test._id]
                            )
                          }
                        />
                        <span>{test.name}</span>
                      </label>
                    );
                  })}
              </div>
            )}

            {selectedTestIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-600">Selected:</span>
                {selectedTestIds.map((tid) => {
                  const t = labTests?.find((x) => x._id === tid);
                  return (
                    <span
                      key={tid}
                      className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 font-medium text-teal-800"
                    >
                      {t?.name || tid}
                      <button
                        type="button"
                        onClick={() => setSelectedTestIds((prev) => prev.filter((x) => x !== tid))}
                        className="ml-1 text-teal-600 hover:text-teal-900"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={selectedTestIds.length === 0 || requestLabMutation.isPending}
              onClick={() => requestLabMutation.mutate()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {requestLabMutation.isPending ? 'Submitting...' : 'Submit Laboratory Request'}
            </button>
          </div>
        )}

        <h3 className="text-base font-semibold text-slate-900">Laboratory Requests</h3>

        {labRequests?.length ? (
          <div className="space-y-3">
            {labRequests.map((req) => (
              <div key={req._id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium">
                      {req.tests.map((t) => t.testName).join(', ')}
                    </span>
                    <p className="text-xs text-slate-500">
                      Requested: {req.createdAt ? new Date(req.createdAt).toLocaleString() : '—'} • Payment: {req.paymentStatus || 'unpaid'}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
                {req.status === 'released' && (
                  <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-700">
                    {req.tests.map((t) => (
                      <div key={t.labTest} className="flex justify-between">
                        <span className="font-semibold">{t.testName}:</span>
                        <span>
                          {t.result || '—'} {t.unit || ''}{' '}
                          {t.referenceRange ? `(Ref: ${t.referenceRange})` : ''}
                        </span>
                      </div>
                    ))}
                    {req.releasedAt && (
                      <p className="pt-1 text-[11px] text-slate-400">
                        Released: {new Date(req.releasedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No laboratory requests for this consultation.</p>
        )}
      </div>
      )}

      {activeTab === 'rx' && (
      <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">Prescriptions</h2>
        {!isCompleted && (
          <div className="space-y-4 border-b border-slate-200 pb-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600">Medicine Name</label>
                <input
                  type="text"
                  placeholder="Type medicine name..."
                  value={rxMedicineName}
                  onChange={(e) => setRxMedicineName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  Amount / Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  value={rxQuantity}
                  onChange={(e) => setRxQuantity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleAddMedicine}
                  disabled={!rxMedicineName.trim() || Number(rxQuantity) < 1}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Add Medicine
                </button>
              </div>
            </div>

            {rxItems.length > 0 && (
              <div className="space-y-2 rounded-lg bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Prescription Draft ({rxItems.length})
                </p>
                {rxItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded bg-white px-3 py-2 text-sm ring-1 ring-slate-200"
                  >
                    <span>
                      <span className="font-medium text-slate-900">{item.medicineName}</span> — Qty:{' '}
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs font-medium text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={createRxMutation.isPending}
                    onClick={() => createRxMutation.mutate()}
                    className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {createRxMutation.isPending ? 'Sending...' : 'Send to Pharmacist'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {prescriptions?.length ? (
          <div className="space-y-2">
            {prescriptions.map((rx) => (
              <div key={rx._id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                <span>{rx.items.map((i) => `${i.medicineName} x${i.quantity}`).join(', ')}</span>
                <StatusBadge status={rx.status} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No prescriptions for this consultation.</p>
        )}
      </div>
      )}

      {activeTab === 'followup' && (
      <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Follow-Up Care Plan</h2>
          <select
            value={fuRequired}
            onChange={(e) => setFuRequired(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="no">Follow-Up Required: No</option>
            <option value="yes">Follow-Up Required: Yes</option>
          </select>
        </div>

        {fuRequired === 'yes' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="date"
                value={fuDate}
                onChange={(e) => setFuDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Timeframe (e.g. In 2 weeks)"
                value={fuTimeframe}
                onChange={(e) => setFuTimeframe(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={fuPriority}
                onChange={(e) => setFuPriority(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="normal">Priority: Normal</option>
                <option value="urgent">Priority: Urgent</option>
              </select>
            </div>
            <input
              placeholder="Clinical reason for follow-up..."
              value={fuReason}
              onChange={(e) => setFuReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              placeholder="Clinical & patient preparation instructions..."
              value={fuInstructions}
              onChange={(e) => setFuInstructions(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!fuReason.trim() || followUpMutation.isPending}
                onClick={() => followUpMutation.mutate()}
                className="rounded-lg bg-[#1677F2] px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50"
              >
                {followUpMutation.isPending ? 'Saving...' : 'Save Follow-Up Care Plan'}
              </button>
              {savedFollowUp && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Print Care Plan
                </button>
              )}
            </div>
            {savedFollowUp && (
              <p className="text-xs font-medium text-emerald-700">
                Clinical Follow-Up Recommendation saved (not a confirmed appointment). Sent to Reception for scheduling.
              </p>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
