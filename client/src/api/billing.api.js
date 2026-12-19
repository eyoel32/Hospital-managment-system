import { api } from './axios';

export const billingApi = {
  listInvoices: async (params) => {
    const { data } = await api.get('/billing/invoices', { params });
    return data.data;
  },
  getInvoiceById: async (id) => {
    const { data } = await api.get(`/billing/invoices/${id}`);
    return data.data;
  },
  recordPayment: async (payload) => {
    const { data } = await api.post('/billing/payments', payload);
    return data.data;
  },
  listPayments: async (params) => {
    const { data } = await api.get('/billing/payments', { params });
    return data.data;
  },
};
