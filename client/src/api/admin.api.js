import { api } from './axios';

export const adminApi = {
  getReports: async () => {
    const { data } = await api.get('/admin/reports');
    return data.data;
  },
  getAuditLogs: async (params = {}) => {
    const { data } = await api.get('/admin/audit-logs', { params });
    return data.data;
  },
  getSettings: async () => {
    const { data } = await api.get('/admin/settings');
    return data.data;
  },
  updateSettings: async (payload) => {
    const { data } = await api.patch('/admin/settings', payload);
    return data.data;
  },
};
