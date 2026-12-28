import { api } from './axios';

export const authApi = {
  login: async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    return data.data;
  },
  logout: async () => {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data.data.user;
  },
  changePassword: async (payload) => {
    const { data } = await api.post('/auth/change-password', payload);
    return data.data;
  },
};
