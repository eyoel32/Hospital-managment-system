# PROJECT MASTER PROMPT — HOSPITAL MANAGEMENT SYSTEM

Act as a senior full-stack MERN developer and software architect.

I want to build a professional, simplified Hospital Management System using the MERN stack.

Your responsibility is to design and develop this project with clean architecture, maintainable code, proper database relationships, secure authentication, and clear business logic.

**IMPORTANT:** Follow the requirements and architecture below exactly. Do not introduce unnecessary services, databases, frameworks, or features. Do not change the hospital workflow without asking me first.

---

# 1. PROJECT OVERVIEW

Build a Hospital Management System for a small hospital.

The system manages the complete patient journey:

1. Patient registration.
2. Appointment booking.
3. Appointment payment.
4. Doctor queue management.
5. Doctor consultation.
6. Laboratory test requests.
7. Laboratory payment.
8. Laboratory processing and results.
9. Final diagnosis.
10. Doctor prescription.
11. Pharmacy processing.
12. Pharmacy payment.
13. Medicine dispensing.

The application is used by hospital staff.

Do not implement a patient portal in version one. Keep the database design compatible with adding one later.

# 2. TECHNOLOGY STACK

## Frontend
- React
- Vite
- JavaScript
- Tailwind CSS
- React Router
- Axios
- TanStack Query
- React Hook Form
- Zod

## Backend
- Node.js
- Express.js
- JavaScript
- MongoDB
- Mongoose
- JWT authentication
- bcrypt
- cookie-parser
- Zod validation

## Architecture
Use a modular monolith.

- One React application.
- One Express backend.
- One MongoDB database.
- One Node.js HTTP server.
- REST API communication.
- Axios for frontend/backend communication.

Do not use:
- Microservices.
- Socket.IO.
- Redis.
- GraphQL.
- Multiple databases.
- Unnecessary third-party services.

# 3. USER ROLES AND PERMISSIONS

Implement role-based access control.

The system has six staff roles:

1. Admin
2. Receptionist
3. Doctor
4. Lab Technician
5. Cashier
6. Pharmacist

## Admin
- Manage staff accounts.
- Create and manage doctor profiles.
- Activate and deactivate staff accounts.
- View hospital activities.
- Manage system-level settings.

## Receptionist
- Register patients.
- Search patients.
- View patient information.
- Book appointments.
- Select available doctors.
- View appointment status.

## Doctor
- View their own appointment queue.
- View assigned patient information.
- Start consultations.
- Record symptoms and clinical findings.
- Record initial diagnosis.
- Request laboratory tests.
- Review released laboratory results.
- Record final diagnosis.
- Create prescriptions.

## Lab Technician
- View paid laboratory requests.
- Process requested tests.
- Enter laboratory results.
- Submit results for verification.
- Cannot release unverified results.

## Cashier
- View invoices.
- Collect payments.
- Record payment methods.
- View payment history.
- Confirm successful payments.

## Pharmacist
- View prescriptions sent by doctors.
- Accept prescriptions.
- Check medicine inventory.
- Prepare medicines.
- Generate pharmacy bills through the billing workflow.
- Dispense medicines after successful payment.
- Update medicine stock.

All permissions must be enforced on the backend. Hiding frontend buttons is not sufficient security.

# 4. EXACT HOSPITAL WORKFLOW

Implement this workflow in the following order.

## Step 1: Patient Registration
The receptionist registers a new patient.

The backend generates a unique patient number.

Prevent duplicate patient registration where appropriate, using validated identifying information.

## Step 2: Appointment Booking
The receptionist:
- Searches for a patient.
- Selects a doctor.
- Selects an available appointment date.
- Selects a time slot.
- Enters the appointment reason.

The system creates an appointment with status `pending_payment`.

The appointment must reference the selected doctor and patient.

Support multiple doctors. Each doctor must have an independent appointment schedule and queue.

Prevent overlapping appointments for the same doctor.

Different doctors can have appointments at the same time.

## Step 3: Appointment Payment
The system creates an appointment invoice.

The cashier records the patient's payment.

Only after successful full payment:
- Mark the invoice as paid.
- Mark the appointment as confirmed.
- Make the appointment eligible for the selected doctor's queue.

Never trust the frontend to confirm payment.

## Step 4: Doctor Queue
Each doctor sees only their own queue.

Queue ordering rule:

**First booked, first served.**

Sort eligible appointments by:
1. Original appointment booking time (`bookedAt`), ascending.
2. A stable tie-breaker such as appointment ID.

Do not use patient arrival time as the primary queue-ordering rule.

A patient must check in before moving to the `waiting` state.

The admin can view all doctors' queues.

## Step 5: Doctor Consultation
The doctor starts the consultation.

Record:
- Symptoms.
- Examination findings.
- Clinical notes.
- Initial diagnosis.
- Treatment plan where appropriate.

The consultation must reference the appointment, patient, and doctor.

## Step 6: Laboratory Request
If further investigation is needed, the doctor selects one or more laboratory tests from the test catalog.

Create a laboratory request.

The system creates a laboratory invoice.

Laboratory payment is required BEFORE laboratory processing begins.

## Step 7: Laboratory Payment
The cashier records successful payment.

Only fully paid requests can enter laboratory processing.

The backend must enforce this rule.

## Step 8: Laboratory Processing
The lab technician:
- Views paid laboratory requests.
- Starts processing.
- Enters test results.
- Submits results for verification.

Results must not become available to the doctor as released results until verified.

## Step 9: Laboratory Verification and Release
An authorized laboratory staff member verifies the results.

After successful verification:
- Mark results as verified.
- Release results.
- Make released results available to the requesting doctor.

The doctor reviews the results and records the final diagnosis.

## Step 10: Prescription
The doctor creates a prescription containing:
- Medicine.
- Dosage.
- Frequency.
- Duration.
- Quantity.
- Instructions.

Send the prescription to the pharmacy.

## Step 11: Pharmacy Processing
The pharmacist:
- Receives the prescription.
- Accepts it.
- Checks available medicine stock.
- Checks medicine batch expiry.
- Prepares the prescribed medicines.
- Creates a pharmacy invoice through the billing module.

## Step 12: Pharmacy Payment
The cashier records the pharmacy payment.

The system must confirm full payment before final dispensing.

## Step 13: Medicine Dispensing
The pharmacist hands over the medicine.

The system:
- Creates a dispensing record.
- Records actual quantities supplied.
- Records the medicine batches used.
- Deducts stock.
- Marks dispensing as completed.

Do not mark an unpaid medicine order as fully dispensed.

# 5. DATABASE ARCHITECTURE

Use Mongoose schemas.

Create these MongoDB collections.

## 5.1 User

Collection: `users`

Fields:
- fullName
- email (unique)
- passwordHash
- role
- isActive
- createdAt
- updatedAt

Roles:
- admin
- receptionist
- doctor
- lab_technician
- cashier
- pharmacist

A user account is separate from a patient record.

## 5.2 Patient

Collection: `patients`

Fields:
- patientNumber (unique, generated by backend)
- firstName
- lastName
- dateOfBirth
- gender
- phone
- address
- emergencyContact:
  - name
  - phone
  - relationship
- createdBy (User reference)
- createdAt
- updatedAt

Patients do not need login accounts in version one.

## 5.3 Doctor

Collection: `doctors`

Fields:
- user (User reference, unique)
- specialization
- department
- consultationFee
- isActive
- createdAt
- updatedAt

Every doctor must have a corresponding staff user account with role `doctor`.

Support multiple doctor profiles.

Each appointment must reference a specific Doctor document.

## 5.4 Appointment

Collection: `appointments`

Fields:
- patient (Patient reference)
- doctor (Doctor reference)
- appointmentDate
- startTime
- endTime
- reason
- bookedAt
- queueNumber (optional; only if queue numbering can be maintained consistently)
- status
- invoice (Invoice reference)
- confirmedAt
- checkedInAt
- createdBy (User reference)
- createdAt
- updatedAt

Appointment statuses:
- pending_payment
- confirmed
- waiting
- in_consultation
- completed
- cancelled
- no_show

Queue ordering must use `bookedAt`, not arrival time.

## 5.5 Consultation

Collection: `consultations`

Fields:
- appointment (Appointment reference, unique)
- patient (Patient reference)
- doctor (Doctor reference)
- symptoms
- examination
- clinicalNotes
- initialDiagnosis
- finalDiagnosis
- treatmentPlan
- status
- startedAt
- completedAt
- createdAt
- updatedAt

Consultation statuses:
- in_progress
- awaiting_results
- completed

A consultation can have multiple laboratory requests and prescriptions.

## 5.6 LabTest

Collection: `labTests`

Fields:
- name
- description
- sampleType
- price
- isActive
- createdAt
- updatedAt

Examples:
- CBC
- Blood Glucose
- Urinalysis

## 5.7 LabRequest

Collection: `labRequests`

Fields:
- patient (Patient reference)
- doctor (Doctor reference)
- consultation (Consultation reference)
- tests (embedded array):
  - labTest (LabTest reference)
  - testName (price/name snapshot)
  - price (price snapshot)
  - result
  - unit
  - referenceRange
  - resultStatus
- status
- paymentStatus
- invoice (Invoice reference)
- requestedAt
- paidAt
- processedBy (User reference)
- verifiedBy (User reference)
- verifiedAt
- releasedAt
- createdAt
- updatedAt

Lab request statuses:
- awaiting_payment
- paid
- processing
- result_entered
- verified
- released
- cancelled

Payment statuses:
- unpaid
- paid
- partially_paid
- refunded

For version one, laboratory processing requires a fully paid invoice.

Keep laboratory result entry, verification, and release as separate actions.

## 5.8 Medicine

Collection: `medicines`

Fields:
- name
- genericName
- strength
- dosageForm
- unitPrice
- reorderLevel
- isActive
- createdAt
- updatedAt

## 5.9 MedicineBatch

Collection: `medicineBatches`

Fields:
- medicine (Medicine reference)
- batchNumber
- quantity
- purchasePrice
- sellingPrice
- expiryDate
- createdAt
- updatedAt

Track stock by batch.

Prefer FEFO (first expiry, first out) when selecting stock for dispensing.

Do not allow stock quantities to become negative.

## 5.10 Prescription

Collection: `prescriptions`

Fields:
- patient (Patient reference)
- doctor (Doctor reference)
- consultation (Consultation reference)
- items (embedded array):
  - medicine (Medicine reference)
  - medicineName (snapshot)
  - dosage
  - frequency
  - duration
  - quantity
  - instructions
- status
- acceptedBy (User reference)
- acceptedAt
- createdAt
- updatedAt

Prescription statuses:
- sent_to_pharmacy
- accepted
- preparing
- ready_for_payment
- paid
- dispensed
- rejected
- cancelled

## 5.11 Dispensing

Collection: `dispensings`

Fields:
- prescription (Prescription reference)
- patient (Patient reference)
- pharmacist (User reference)
- items (embedded array):
  - medicine (Medicine reference)
  - batch (MedicineBatch reference)
  - quantity
  - unitPrice
- invoice (Invoice reference)
- dispensedAt
- createdAt

Record actual supplied quantities and the exact stock batches used.

## 5.12 Invoice

Collection: `invoices`

Fields:
- invoiceNumber (unique)
- patient (Patient reference)
- sourceType
- sourceId
- items (embedded array):
  - description
  - quantity
  - unitPrice
  - total
- subtotal
- discount
- totalAmount
- status
- createdBy (User reference)
- createdAt
- updatedAt

Invoice source types:
- appointment
- lab_request
- pharmacy

Invoice statuses:
- unpaid
- partially_paid
- paid
- void
- refunded

The backend must calculate all totals. Never accept trusted totals from the frontend.

Store monetary amounts as integer minor units to avoid floating-point calculation errors. For example, 300 ETB is stored as 30,000 cents.

## 5.13 Payment

Collection: `payments`

Fields:
- invoice (Invoice reference)
- patient (Patient reference)
- amount
- method
- transactionReference
- receivedBy (User reference)
- paidAt
- status
- createdAt

Payment methods:
- cash
- bank_transfer
- mobile_money

Payment statuses:
- successful
- failed
- refunded

Support multiple payment records against one invoice.

## 5.14 AuditLog

Collection: `auditLogs`

Fields:
- user (User reference)
- action
- resourceType
- resourceId
- changes
- createdAt

Record important actions involving:
- Patient records.
- Appointments.
- Clinical records.
- Laboratory results.
- Payments.
- Medicine stock.
- Dispensing.

Medical records must not be silently deleted.

# 6. DATABASE RELATIONSHIPS

Implement these relationships:

- One User can have one Doctor profile.
- One Doctor has many Appointments.
- One Patient has many Appointments.
- One Appointment belongs to one Patient.
- One Appointment belongs to one Doctor.
- One Appointment normally has one Consultation.
- One Consultation belongs to one Doctor and one Patient.
- One Consultation can have multiple LabRequests.
- One LabRequest belongs to one Consultation.
- One LabRequest can contain multiple tests.
- One Patient can have many Invoices.
- One Invoice can have multiple Payments.
- One Consultation can have multiple Prescriptions.
- One Prescription contains multiple medicine items.
- One Prescription can have one or more Dispensing records as a future-compatible design.
- One Medicine has multiple MedicineBatches.
- One Dispensing records the actual supplied medicine quantities and batches.

Use ObjectId references and appropriate indexes.

# 7. EXACT STATUS TRANSITIONS

Keep business status and payment status separate.

## Appointment

pending_payment
→ confirmed (after successful full payment)
→ waiting (after patient check-in)
→ in_consultation (doctor starts)
→ completed (consultation finished)

Alternative transitions:
- pending_payment → cancelled
- confirmed → cancelled
- waiting → no_show

## Laboratory

awaiting_payment
→ paid
→ processing
→ result_entered
→ verified
→ released

Alternative:
- awaiting_payment → cancelled

Payment must be completed before `processing`.

Only verified results can be released.

## Consultation

in_progress
→ awaiting_results (if lab tests are requested)
→ in_progress (after doctor reviews results)
→ completed

Consultation may also go directly from `in_progress` to `completed` when no lab test is needed.

## Prescription

sent_to_pharmacy
→ accepted
→ preparing
→ ready_for_payment
→ paid
→ dispensed

Alternative:
- sent_to_pharmacy → cancelled
- accepted → rejected

## Invoice

unpaid → partially_paid → paid

Or:

unpaid → paid

Other statuses:
- void
- refunded

Validate all status transitions on the backend. Do not allow arbitrary status changes through generic update endpoints.

# 8. BACKEND FOLDER STRUCTURE

Use this architecture:

server/
  src/
    config/
      database.js
      env.js

    models/
      User.js
      Patient.js
      Doctor.js
      Appointment.js
      Consultation.js
      LabTest.js
      LabRequest.js
      Medicine.js
      MedicineBatch.js
      Prescription.js
      Dispensing.js
      Invoice.js
      Payment.js
      AuditLog.js

    modules/
      auth/
        auth.routes.js
        auth.controller.js
        auth.service.js

      users/
        user.routes.js
        user.controller.js
        user.service.js

      patients/
        patient.routes.js
        patient.controller.js
        patient.service.js

      doctors/
        doctor.routes.js
        doctor.controller.js
        doctor.service.js

      appointments/
        appointment.routes.js
        appointment.controller.js
        appointment.service.js

      consultations/
        consultation.routes.js
        consultation.controller.js
        consultation.service.js

      laboratory/
        laboratory.routes.js
        laboratory.controller.js
        laboratory.service.js

      pharmacy/
        pharmacy.routes.js
        pharmacy.controller.js
        pharmacy.service.js

      billing/
        billing.routes.js
        billing.controller.js
        billing.service.js

    middleware/
      auth.middleware.js
      role.middleware.js
      validate.middleware.js
      error.middleware.js

    utils/
      ApiError.js
      ApiResponse.js
      generateId.js

    app.js
    server.js

  .env
  package.json

Every module should separate:
- Routes: API endpoint definitions.
- Controller: HTTP request and response handling.
- Service: Business logic.
- Model: Mongoose database schema.

Do not put all business logic inside controllers.

# 9. FRONTEND FOLDER STRUCTURE

Use this architecture:

client/
  src/
    api/
      axios.js
      auth.api.js
      users.api.js
      patients.api.js
      doctors.api.js
      appointments.api.js
      consultations.api.js
      laboratory.api.js
      pharmacy.api.js
      billing.api.js

    assets/

    components/
      common/
      layout/
      forms/

    contexts/
      AuthContext.jsx

    hooks/

    layouts/
      AuthLayout.jsx
      MainLayout.jsx

    pages/
      auth/
        Login.jsx

      admin/
        AdminDashboard.jsx
        StaffManagement.jsx
        DoctorManagement.jsx

      reception/
        ReceptionDashboard.jsx
        PatientRegistration.jsx
        PatientList.jsx
        AppointmentBooking.jsx

      doctor/
        DoctorDashboard.jsx
        DoctorQueue.jsx
        PatientExamination.jsx
        ConsultationDetails.jsx

      laboratory/
        LaboratoryDashboard.jsx
        TestCatalog.jsx
        LabRequests.jsx
        EnterResults.jsx

      pharmacy/
        PharmacyDashboard.jsx
        MedicineInventory.jsx
        Prescriptions.jsx
        Dispensing.jsx

      cashier/
        CashierDashboard.jsx
        Invoices.jsx
        Payments.jsx

    routes/
      AppRouter.jsx
      ProtectedRoute.jsx
      RoleRoute.jsx

    utils/

    App.jsx
    main.jsx

  .env
  package.json

All departments must use the same React application.

Use reusable components rather than duplicating tables, forms, modals, buttons and layouts.

# 10. API ARCHITECTURE

Use `/api/v1` as the API base path.

Main endpoints:

AUTH
- POST /auth/login
- POST /auth/logout
- GET /auth/me

USERS
- POST /users
- GET /users
- GET /users/:id
- PATCH /users/:id

PATIENTS
- POST /patients
- GET /patients
- GET /patients/:id
- PATCH /patients/:id

DOCTORS
- POST /doctors
- GET /doctors
- GET /doctors/:id
- PATCH /doctors/:id

APPOINTMENTS
- POST /appointments
- GET /appointments
- GET /appointments/queue
- GET /appointments/:id
- PATCH /appointments/:id/check-in
- PATCH /appointments/:id/cancel

CONSULTATIONS
- POST /consultations
- GET /consultations/:id
- PATCH /consultations/:id

LABORATORY
- GET /laboratory/tests
- POST /laboratory/tests
- POST /laboratory/requests
- GET /laboratory/requests
- PATCH /laboratory/requests/:id/results
- PATCH /laboratory/requests/:id/verify
- PATCH /laboratory/requests/:id/release

PHARMACY
- GET /pharmacy/medicines
- POST /pharmacy/medicines
- GET /pharmacy/prescriptions
- POST /pharmacy/prescriptions
- PATCH /pharmacy/prescriptions/:id/accept
- POST /pharmacy/dispensings

BILLING
- POST /billing/invoices
- GET /billing/invoices
- GET /billing/invoices/:id
- POST /billing/payments
- GET /billing/payments

Implement appropriate authorization, validation, pagination, filtering and error responses.

# 11. AUTHENTICATION AND SECURITY

Implement:

- Password hashing with bcrypt.
- JWT authentication.
- HTTP-only cookies for authentication.
- Secure cookie settings in production.
- SameSite cookie policy.
- CSRF protection appropriate to the cookie-based authentication design.
- Authentication middleware.
- Role-based authorization middleware.
- Request validation.
- Centralized error handling.
- Environment variables for secrets.
- Rate limiting on login.
- Safe handling of sensitive patient information.

Do not store plaintext passwords.

Do not expose password hashes in API responses.

Do not trust user IDs, roles, payment statuses, prices, totals or stock quantities supplied by the frontend.

# 12. IMPORTANT BUSINESS RULES

These rules are mandatory:

1. Patient numbers must be unique and generated by the backend.
2. A doctor can have many appointments.
3. Each appointment belongs to one selected doctor.
4. Different doctors can work simultaneously.
5. The same doctor cannot have overlapping appointments.
6. Only fully paid appointments enter the eligible doctor queue.
7. Queue ordering uses original booking time.
8. Only the assigned doctor can manage their consultation unless an authorized override exists.
9. Laboratory processing requires full payment.
10. Laboratory results require verification before release.
11. Only released results are available to the requesting doctor as final results.
12. Only authorized doctors can create or finalize diagnoses and prescriptions.
13. Pharmacists cannot modify medical diagnoses or doctor prescriptions.
14. Pharmacy dispensing requires successful full payment.
15. Stock cannot become negative.
16. Medicine batches and expiry dates must be tracked.
17. Invoice totals must be calculated on the backend.
18. Payment records must be stored separately from invoices.
19. Important medical and financial actions must be audited.
20. Validate all status transitions on the backend.

Use database transactions where multiple documents must be updated atomically, especially for payments and stock deductions. The MongoDB deployment must support transactions through a replica set.

# 13. DEVELOPMENT RULES

Follow these rules while developing:

1. First inspect the existing project directory before creating or modifying files.
2. Do not overwrite existing working code without checking it.
3. Use JavaScript, not TypeScript, unless I explicitly request TypeScript.
4. Use ES modules consistently.
5. Keep code readable and beginner-friendly.
6. Use meaningful variable and function names.
7. Avoid unnecessary abstractions and dependencies.
8. Do not duplicate business logic.
9. Do not put all code in one file.
10. Keep frontend and backend separate.
11. Use centralized error handling.
12. Validate all incoming data.
13. Create reusable frontend components.
14. Use TanStack Query for API server state.
15. Use AuthContext for authentication state.
16. Use React Router for navigation.
17. Use Axios for API requests.
18. Never invent successful test results.
19. Test each module before starting the next module.
20. Explain important architectural decisions in simple language.

# 14. DEVELOPMENT PHASES

Build the project incrementally.

Do not try to implement everything at once.

PHASE 1 — FOUNDATION
- Create the frontend and backend structure.
- Configure Express.
- Connect MongoDB.
- Configure environment variables.
- Implement centralized error handling.
- Implement authentication.
- Implement role-based access control.

PHASE 2 — STAFF AND PATIENTS
- Staff management.
- Doctor profiles.
- Multiple doctor support.
- Patient registration.
- Patient search and details.

PHASE 3 — APPOINTMENTS AND BILLING
- Doctor appointment schedules.
- Appointment booking.
- Prevent overlapping appointments.
- Appointment invoices.
- Payment collection.
- Appointment confirmation.
- Independent doctor queues.

PHASE 4 — CONSULTATIONS
- Doctor dashboard.
- Doctor queue.
- Patient examination.
- Initial diagnosis.
- Clinical notes.
- Consultation status.

PHASE 5 — LABORATORY
- Test catalog.
- Laboratory requests.
- Laboratory invoices.
- Laboratory payments.
- Test processing.
- Result entry.
- Result verification.
- Result release.

PHASE 6 — PHARMACY
- Medicine catalog.
- Medicine batches.
- Stock management.
- Prescription management.
- Pharmacy invoices.
- Pharmacy payments.
- Dispensing.

PHASE 7 — INTEGRATION AND TESTING
- Test the complete patient workflow.
- Test role permissions.
- Test payment restrictions.
- Test doctor queues.
- Test appointment conflicts.
- Test laboratory result release.
- Test stock deduction.
- Test invoice calculations.
- Test error handling.

# 15. FINAL INSTRUCTIONS TO ANTIGRAVITY

Before writing implementation code:

1. Analyze this complete specification.
2. Create the final system architecture.
3. Create the frontend and backend folder structures.
4. Explain the database relationships.
5. Identify any missing or conflicting requirements.
6. Show me the implementation plan.

Do not start implementing every module immediately.

Start with PHASE 1 only after presenting the architecture.

When implementing each phase:
- Explain what you are building.
- Show which files you will create or modify.
- Implement the feature.
- Explain how the files communicate.
- Run relevant tests.
- Fix errors before moving forward.

If a requirement is unclear, ask me one direct question instead of guessing.

**The final goal:** A clean, professional, maintainable MERN Hospital Management System that follows the exact patient workflow described above.