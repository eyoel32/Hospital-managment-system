import { api } from './axios';

export const dashboardApi = {
  getStats: async () => {
    const { data } = await api.get('/dashboard');
    return data.data;
  },
};
