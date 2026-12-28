import { api } from './axios';

export const dashboardApi = {
  getStats: async (date) => {
    const params = typeof date === 'string' && date.trim() ? { date: date.trim() } : undefined;
    const { data } = await api.get('/dashboard', { params });
    return data.data;
  },
};
