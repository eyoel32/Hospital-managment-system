/**
 * Centralized TanStack React Query cache policies for the HMS client.
 * Mutations always explicitly invalidate affected keys so updates remain immediate.
 */
export const STALE_TIME = {
  REFERENCE: 30 * 60 * 1000,    // 30 min — clinic settings, lab test catalog
  DOCTORS: 5 * 60 * 1000,       // 5 min  — doctors, departments, medicine catalog
  PATIENTS: 60 * 1000,          // 1 min  — patient lists
  APPOINTMENTS: 30 * 1000,      // 30 sec — appointment lists & default
  FINANCIAL: 30 * 1000,         // 30 sec — billing, invoices, payments, financial reports
  LAB: 30 * 1000,               // 30 sec — laboratory requests
  QUEUE: 15 * 1000,             // 15 sec — doctor & follow-up queues
};

export const GC_TIME = 10 * 60 * 1000; // 10 min garbage-collection retention
