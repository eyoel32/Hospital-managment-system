import { api } from './axios';

export const consultationsApi = {
  start: async (appointmentId) => {
    const { data } = await api.post('/consultations', { appointmentId });
    return data.data.consultation;
  },
  getById: async (id) => {
    const { data } = await api.get(`/consultations/${id}`);
    return data.data.consultation;
  },
  update: async ({ id, ...payload }) => {
    const { data } = await api.patch(`/consultations/${id}`, payload);
    return data.data.consultation;
  },
  getAwaitingReview: async () => {
    const { data } = await api.get('/consultations/awaiting-review');
    return data.data.consultations;
  },
  listFollowUps: async () => {
    const { data } = await api.get('/consultations/follow-ups');
    return data.data.followUpPlans;
  },
  createFollowUp: async ({ consultationId, ...payload }) => {
    const { data } = await api.post(`/consultations/${consultationId}/follow-up`, payload);
    return data.data.followUpPlan;
  },
  scheduleFollowUp: async ({ followUpPlanId, ...payload }) => {
    const { data } = await api.post(`/consultations/follow-ups/${followUpPlanId}/schedule`, payload);
    return data.data;
  },
  rejectFollowUp: async ({ followUpPlanId, reason }) => {
    const { data } = await api.patch(`/consultations/follow-ups/${followUpPlanId}/reject`, { reason });
    return data.data.followUpPlan;
  },
  cancelFollowUp: async ({ followUpPlanId, reason }) => {
    const { data } = await api.patch(`/consultations/follow-ups/${followUpPlanId}/cancel`, { reason });
    return data.data.followUpPlan;
  },
};
