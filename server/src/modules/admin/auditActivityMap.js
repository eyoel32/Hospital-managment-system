export const AUDIT_DEPARTMENTS = [
  { key: 'reception', label: 'Reception' },
  { key: 'doctor', label: 'Doctor' },
  { key: 'laboratory', label: 'Laboratory' },
  { key: 'pharmacy', label: 'Pharmacy' },
  { key: 'cashier', label: 'Cashier' },
  { key: 'administration', label: 'Administration' },
];

const DEPARTMENT_LABEL_MAP = Object.fromEntries(
  AUDIT_DEPARTMENTS.map((d) => [d.key, d.label])
);

/**
 * Verified mapping of actual AuditLog action codes recorded across server/src/modules.
 * Do not add speculative or unrecorded action codes here.
 */
export const AUDIT_ACTION_MAP = {
  // Reception
  CREATE_PATIENT: { department: 'reception', description: 'New patient registered' },
  UPDATE_PATIENT: { department: 'reception', description: 'Patient profile updated' },
  BOOK_APPOINTMENT: { department: 'reception', description: 'Appointment booked' },
  SEND_TO_DOCTOR: { department: 'reception', description: 'Patient sent to doctor queue' },
  CHECK_IN_APPOINTMENT: { department: 'reception', description: 'Appointment checked in' },
  CANCEL_APPOINTMENT: { department: 'reception', description: 'Appointment cancelled' },
  SCHEDULE_FOLLOW_UP_PLAN: {
    department: 'reception',
    description: 'Follow-up appointment scheduled',
  },
  REJECT_FOLLOW_UP_PLAN: {
    department: 'reception',
    description: 'Follow-up request rejected',
  },
  CANCEL_FOLLOW_UP_PLAN: {
    department: 'reception',
    description: 'Follow-up request cancelled',
  },

  // Doctor
  START_CONSULTATION: { department: 'doctor', description: 'Consultation started' },
  UPDATE_CONSULTATION: { department: 'doctor', description: 'Consultation updated' },
  CREATE_FOLLOW_UP_PLAN: {
    department: 'doctor',
    description: 'Follow-up check-up request submitted',
  },
  CREATE_PRESCRIPTION: {
    department: 'doctor',
    description: 'Prescription submitted to pharmacy',
  },
  CREATE_LAB_REQUEST: { department: 'doctor', description: 'Laboratory request created' },

  // Laboratory
  CREATE_LAB_TEST: {
    department: 'laboratory',
    description: 'Laboratory test added to catalog',
  },
  ENTER_LAB_RESULTS: {
    department: 'laboratory',
    description: 'Laboratory test results entered',
  },
  VERIFY_LAB_RESULTS: {
    department: 'laboratory',
    description: 'Laboratory test results verified',
  },
  RELEASE_LAB_RESULTS: {
    department: 'laboratory',
    description: 'Laboratory test results released',
  },

  // Pharmacy
  CREATE_MEDICINE: { department: 'pharmacy', description: 'Medicine added to catalog' },
  ADD_MEDICINE_BATCH: { department: 'pharmacy', description: 'Medicine batch added' },
  START_PRESCRIPTION_REVIEW: {
    department: 'pharmacy',
    description: 'Prescription review started',
  },
  REVIEW_PRESCRIPTION: {
    department: 'pharmacy',
    description: 'Prescription availability reviewed',
  },
  COMPLETE_PHARMACY_SALE: {
    department: 'pharmacy',
    description: 'Medicine dispensed (pharmacy sale completed)',
  },

  // Cashier
  PRICE_LAB_REQUEST: {
    department: 'cashier',
    description: 'Laboratory request priced for payment',
  },
  RECORD_PAYMENT: { department: 'cashier', description: 'Payment recorded' },

  // Administration
  CREATE_USER: { department: 'administration', description: 'Staff account created' },
  UPDATE_USER: { department: 'administration', description: 'Staff account updated' },
  RESET_STAFF_PASSWORD: {
    department: 'administration',
    description: 'Staff password reset by administrator',
  },
  CHANGE_PASSWORD: {
    department: 'administration',
    description: 'Staff password changed',
  },
  CREATE_DOCTOR: { department: 'administration', description: 'Doctor profile created' },
  UPDATE_DOCTOR: { department: 'administration', description: 'Doctor profile updated' },
  UPDATE_CLINIC_SETTINGS: {
    department: 'administration',
    description: 'Clinic settings updated',
  },
  REVIEW_UNAVAILABLE_MEDICINE_REPORT: {
    department: 'administration',
    description: 'Unavailable medicine report reviewed',
  },
  RESOLVE_UNAVAILABLE_MEDICINE_REPORT: {
    department: 'administration',
    description: 'Unavailable medicine report resolved',
  },
};

export const VALID_DEPARTMENT_KEYS = AUDIT_DEPARTMENTS.map((d) => d.key);
export const VALID_ACTION_CODES = Object.keys(AUDIT_ACTION_MAP);

export function getActionsForDepartment(department) {
  return Object.entries(AUDIT_ACTION_MAP)
    .filter(([, meta]) => meta.department === department)
    .map(([code]) => code);
}

export function getSupportedActivityFilters() {
  return {
    departments: AUDIT_DEPARTMENTS,
    actions: Object.entries(AUDIT_ACTION_MAP).map(([code, meta]) => ({
      code,
      label: meta.description,
      department: meta.department,
    })),
  };
}

export function formatAuditActivity(doc) {
  const meta = AUDIT_ACTION_MAP[doc.action] || {
    department: 'administration',
    description: 'System activity recorded',
  };
  const staff = doc.user && typeof doc.user === 'object' ? doc.user : null;

  return {
    id: String(doc._id),
    action: doc.action,
    description: meta.description,
    department: meta.department,
    departmentLabel: DEPARTMENT_LABEL_MAP[meta.department] || 'Administration',
    staffName: staff?.fullName || 'Unknown Staff',
    userRole: staff?.role || 'unknown',
    createdAt: doc.createdAt,
  };
}
