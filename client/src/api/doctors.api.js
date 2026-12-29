import { api } from './axios';

export const doctorsApi = {
  list: async (params) => {
    const { data } = await api.get('/doctors', { params });
    return data.data;
  },
  create: async (payload) => {
    const { data } = await api.post('/doctors', payload);
    return data.data.doctor;
  },
  update: async ({ id, ...payload }) => {
    const { data } = await api.patch(`/doctors/${id}`, payload);
    return data.data.doctor;
  },
  delete: async (id) => {
    const { data } = await api.delete(`/doctors/${id}`);
    return data.data;
  },
};
