import { api } from './axios';

export const laboratoryApi = {
  listTests: async (params) => {
    const { data } = await api.get('/laboratory/tests', { params });
    return data.data.tests;
  },
  createTest: async (payload) => {
    const { data } = await api.post('/laboratory/tests', payload);
    return data.data.test;
  },
  createRequest: async (payload) => {
    const { data } = await api.post('/laboratory/requests', payload);
    return data.data.labRequest;
  },
  listRequests: async (params) => {
    const { data } = await api.get('/laboratory/requests', { params });
    return data.data.requests;
  },
  enterResults: async ({ id, results }) => {
    const { data } = await api.patch(`/laboratory/requests/${id}/results`, { results });
    return data.data.labRequest;
  },
  verifyResults: async (id) => {
    const { data } = await api.patch(`/laboratory/requests/${id}/verify`);
    return data.data.labRequest;
  },
  releaseResults: async (id) => {
    const { data } = await api.patch(`/laboratory/requests/${id}/release`);
    return data.data.labRequest;
  },
  priceRequest: async ({ id, prices }) => {
    const { data } = await api.patch(`/laboratory/requests/${id}/pricing`, { prices });
    return data.data;
  },
};
