import { api } from './axios';

export const adminApi = {
  getReports: async (date) => {
    const params = typeof date === 'string' && date.trim() ? { date: date.trim() } : undefined;
    const { data } = await api.get('/admin/reports', { params });
    return data.data;
  },
  getFinancialPerformance: async (range = 'monthly', date) => {
    const params = { range };
    if (typeof date === 'string' && date.trim()) {
      params.date = date.trim();
    }
    const { data } = await api.get('/admin/financial-performance', { params });
    return data.data;
  },
  getDepartmentOverview: async (date) => {
    const params = typeof date === 'string' && date.trim() ? { date: date.trim() } : undefined;
    const { data } = await api.get('/admin/department-overview', { params });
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
  getAttentionSummary: async () => {
    const { data } = await api.get('/admin/attention/summary');
    return data.data;
  },
  listUnavailableMedicineReports: async (params = {}) => {
    const { data } = await api.get('/admin/attention/unavailable-reports', { params });
    return data.data;
  },
  getUnavailableMedicineReport: async (id) => {
    const { data } = await api.get(`/admin/attention/unavailable-reports/${id}`);
    return data.data.report;
  },
  updateUnavailableMedicineReportStatus: async ({ id, status }) => {
    const { data } = await api.patch(`/admin/attention/unavailable-reports/${id}/status`, {
      status,
    });
    return data.data;
  },
  getRecentActivities: async (params = {}) => {
    const { data } = await api.get('/admin/recent-activities', { params });
    return data.data;
  },
};
