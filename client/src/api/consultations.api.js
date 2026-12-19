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
};
