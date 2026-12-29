import { api } from './axios';

export const usersApi = {
  list: async (params) => {
    const { data } = await api.get('/users', { params });
    return data.data;
  },
  create: async (payload) => {
    const { data } = await api.post('/users', payload);
    return data.data.user;
  },
  update: async ({ id, ...payload }) => {
    const { data } = await api.patch(`/users/${id}`, payload);
    return data.data.user;
  },
  resetPassword: async (id) => {
    const { data } = await api.post(`/users/${id}/reset-password`);
    return data.data;
  },
  delete: async (id) => {
    const { data } = await api.delete(`/users/${id}`);
    return data.data;
  },
};
