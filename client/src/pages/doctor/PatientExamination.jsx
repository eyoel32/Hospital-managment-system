import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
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
  });
  const { data: prescriptions } = useQuery({
    queryKey: ['prescriptions', id],
    queryFn: () => pharmacyApi.listPrescriptions({ consultationId: id }),
  });
  const [selectedTestIds, setSelectedTestIds] = useState([]);

  const [rxMedicineName, setRxMedicineName] = useState('');
  const [rxQuantity, setRxQuantity] = useState(1);
  const [rxItems, setRxItems] = useState([]);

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
      queryClient.invalidateQueries({ queryKey: ['lab-requests', id] });
      queryClient.invalidateQueries({ queryKey: ['consultation', id] });
      queryClient.invalidateQueries({ queryKey: ['doctor', 'queue'] });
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

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Consultation — {consultation.patient?.firstName} {consultation.patient?.lastName}
          </h1>
          <p className="text-sm text-slate-500">
            Patient #{consultation.patient?.patientNumber} • Reason: {consultation.appointment?.reason}
          </p>
        </div>
        <StatusBadge status={consultation.status} />
      </div>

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

      <div className="space-y-4 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold text-slate-900">Laboratory Requests</h2>
        {!isCompleted && labTests?.length > 0 && (
          <div className="space-y-3 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap gap-2">
              {labTests.map((test) => {
                const checked = selectedTestIds.includes(test._id);
                return (
                  <label
                    key={test._id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${checked ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200'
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
                    {test.name} ({(test.price / 100).toFixed(2)})
                  </label>
                );
              })}
            </div>
            <button
              type="button"
              disabled={selectedTestIds.length === 0 || requestLabMutation.isPending}
              onClick={() => requestLabMutation.mutate()}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {requestLabMutation.isPending ? 'Requesting...' : 'Request Selected Tests'}
            </button>
          </div>
        )}

        {labRequests?.length ? (
          <div className="space-y-3">
            {labRequests.map((req) => (
              <div key={req._id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {req.tests.map((t) => t.testName).join(', ')}
                  </span>
                  <StatusBadge status={req.status} />
                </div>
                {req.status === 'released' && (
                  <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-700">
                    {req.tests.map((t) => (
                      <div key={t.labTest}>
                        <span className="font-semibold">{t.testName}:</span> {t.result} {t.unit}{' '}
                        {t.referenceRange ? `(Ref: ${t.referenceRange})` : ''}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No laboratory requests for this consultation.</p>
        )}
      </div>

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
    </div>
  );
}
