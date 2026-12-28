import { api } from './axios';

export const patientsApi = {
  list: async (params) => {
    const { data } = await api.get('/patients', { params });
    return data.data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/patients/${id}`);
    return data.data.patient;
  },
  create: async (payload) => {
    const { data } = await api.post('/patients', payload);
    return data.data.patient;
  },
  update: async ({ id, ...payload }) => {
    const { data } = await api.patch(`/patients/${id}`, payload);
    return data.data.patient;
  },
  getClinicalHistory: async (id) => {
    const { data } = await api.get(`/patients/${id}/clinical-history`);
    return data.data;
  },
};
