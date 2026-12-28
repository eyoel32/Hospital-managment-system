import { api } from './axios';

export const appointmentsApi = {
  list: async (params) => {
    const { data } = await api.get('/appointments', { params });
    return data.data;
  },
  getQueue: async (params) => {
    const { data } = await api.get('/appointments/queue', { params });
    return data.data.queue;
  },
  book: async (payload) => {
    const { data } = await api.post('/appointments', payload);
    return data.data.appointment;
  },
  checkIn: async (id) => {
    const { data } = await api.patch(`/appointments/${id}/check-in`);
    return data.data.appointment;
  },
  sendToDoctor: async (id) => {
    const { data } = await api.patch(`/appointments/${id}/send-to-doctor`);
    return data.data.appointment;
  },
  cancel: async (id) => {
    const { data } = await api.patch(`/appointments/${id}/cancel`);
    return data.data.appointment;
  },
};
