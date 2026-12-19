import { api } from './axios';

export const pharmacyApi = {
  listMedicines: async () => {
    const { data } = await api.get('/pharmacy/medicines');
    return data.data.medicines;
  },
  createMedicine: async (payload) => {
    const { data } = await api.post('/pharmacy/medicines', payload);
    return data.data.medicine;
  },
  addBatch: async ({ medicineId, ...payload }) => {
    const { data } = await api.post(`/pharmacy/medicines/${medicineId}/batches`, payload);
    return data.data.batch;
  },
  listPrescriptions: async (params) => {
    const { data } = await api.get('/pharmacy/prescriptions', { params });
    return data.data.prescriptions;
  },
  createPrescription: async (payload) => {
    const { data } = await api.post('/pharmacy/prescriptions', payload);
    return data.data.prescription;
  },
  acceptPrescription: async (id) => {
    const { data } = await api.patch(`/pharmacy/prescriptions/${id}/accept`);
    return data.data.prescription;
  },
  dispense: async (prescriptionId) => {
    const { data } = await api.post('/pharmacy/dispensings', { prescriptionId });
    return data.data.dispensing;
  },
  listDispensings: async () => {
    const { data } = await api.get('/pharmacy/dispensings');
    return data.data.dispensings;
  },
};
