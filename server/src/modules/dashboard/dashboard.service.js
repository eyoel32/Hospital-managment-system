import { User } from '../../models/User.js';
import { Doctor } from '../../models/Doctor.js';
import { Patient } from '../../models/Patient.js';
import { Appointment } from '../../models/Appointment.js';
import { Consultation } from '../../models/Consultation.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Medicine } from '../../models/Medicine.js';
import { MedicineBatch } from '../../models/MedicineBatch.js';
import { Prescription } from '../../models/Prescription.js';
import { Dispensing } from '../../models/Dispensing.js';
import { Invoice } from '../../models/Invoice.js';
import { Payment } from '../../models/Payment.js';
import { ApiError } from '../../utils/ApiError.js';
import { ADDIS_TZ, getAddisBoundaries } from '../../utils/timezone.js';

export async function getDashboardStats(user, { date } = {}) {
  const { dateStr, todayStart: start, tomorrowStart: end } = getAddisBoundaries(date);

  switch (user.role) {
    case 'admin': {
      const [
        patientsToday,
        appointmentsToday,
        totalDoctors,
        totalStaff,
        revenueAgg,
      ] = await Promise.all([
        Patient.countDocuments({ createdAt: { $gte: start, $lt: end } }),
        Appointment.countDocuments({
          appointmentDate: { $gte: start, $lt: end },
          status: { $ne: 'cancelled' },
        }),
        Doctor.countDocuments({ isActive: true }),
        User.countDocuments({ isActive: true }),
        Payment.aggregate([
          {
            $match: {
              status: 'successful',
              paidAt: { $gte: start, $lt: end },
            },
          },
          {
            $group: {
              _id: null,
              total: { $sum: '$amount' },
            },
          },
        ]),
      ]);

      const todaysRevenue = revenueAgg[0]?.total || 0;

      return {
        date: dateStr,
        timezone: ADDIS_TZ,
        patientsToday,
        appointmentsToday,
        totalDoctors,
        totalStaff,
        todaysRevenue,
      };
    }

    case 'receptionist': {
      const [
        newRegistrationsToday,
        todaysAppointmentsList,
        recentPatients,
        activeDoctors,
        consultationsToday,
        labRequestsToday,
      ] = await Promise.all([
        Patient.countDocuments({ createdAt: { $gte: start, $lt: end } }),
        Appointment.find({ appointmentDate: { $gte: start, $lt: end } })
          .sort({ startTime: 1, bookedAt: 1 })
          .populate('patient', 'patientNumber firstName lastName phone')
          .populate('doctor', 'fullName department room schedule'),
        Patient.find().sort({ createdAt: -1 }).limit(5).select('patientNumber firstName lastName phone createdAt'),
        Doctor.find({ isActive: true }).select('fullName department room schedule isActive'),
        Consultation.find({ createdAt: { $gte: start, $lt: end } }).select('appointment status updatedAt'),
        LabRequest.find({ createdAt: { $gte: start, $lt: end } }).select('consultation status updatedAt'),
      ]);

      const consultByAppt = new Map(consultationsToday.map((c) => [c.appointment?.toString(), c]));
      const labByConsult = new Map(labRequestsToday.map((l) => [l.consultation?.toString(), l]));

      const liveFlow = todaysAppointmentsList.map((appt) => {
        const consult = consultByAppt.get(appt._id.toString());
        const lab = consult ? labByConsult.get(consult._id.toString()) : null;

        let stage = 'At Cashier';
        let stageEnteredAt = appt.updatedAt || appt.createdAt;
        const paymentCleared = appt.status !== 'pending_payment';

        if (appt.status === 'pending_payment') {
          stage = 'At Cashier';
        } else if (appt.status === 'confirmed' || appt.status === 'waiting') {
          stage = 'Waiting for Doctor';
        } else if (appt.status === 'in_consultation') {
          if (consult?.status === 'awaiting_results') {
            stage = lab?.status === 'released' ? 'Awaiting Doctor Review' : 'In Lab';
            stageEnteredAt = lab?.updatedAt || consult.updatedAt;
          } else {
            stage = 'With Doctor';
            stageEnteredAt = consult?.updatedAt || appt.updatedAt;
          }
        } else if (appt.status === 'completed') {
          stage = 'Completed';
        }

        return {
          _id: appt._id,
          appointmentNumber: appt.appointmentNumber || appt._id.toString().slice(-6).toUpperCase(),
          patient: appt.patient,
          doctor: appt.doctor,
          visitType: appt.reason || 'Outpatient',
          startTime: appt.startTime,
          endTime: appt.endTime,
          appointmentStatus: appt.status,
          paymentCleared,
          stage,
          stageEnteredAt,
        };
      });

      const waitingAtCashier = liveFlow.filter((f) => f.stage === 'At Cashier').length;
      const waitingForDoctor = liveFlow.filter((f) => f.stage === 'Waiting for Doctor').length;
      const completedVisitsToday = liveFlow.filter((f) => f.stage === 'Completed').length;

      const doctorCards = activeDoctors.map((doc) => {
        const waitingCount = liveFlow.filter(
          (f) => f.doctor?._id?.toString() === doc._id.toString() && f.stage === 'Waiting for Doctor'
        ).length;
        const inConsult = liveFlow.some(
          (f) => f.doctor?._id?.toString() === doc._id.toString() && f.stage === 'With Doctor'
        );
        return {
          _id: doc._id,
          fullName: doc.fullName,
          department: doc.department,
          room: doc.room || 'Room 101',
          availability: inConsult ? 'In Consultation' : 'Available',
          waitingCount,
        };
      });

      return {
        todaysAppointments: todaysAppointmentsList.length,
        pendingAppointmentPayments: waitingAtCashier,
        recentPatients,
        kpis: {
          newRegistrationsToday,
          waitingAtCashier,
          waitingForDoctor,
          followUpsScheduledToday: todaysAppointmentsList.length,
          followUpsArrivedToday: todaysAppointmentsList.filter((a) => a.status !== 'pending_payment').length,
          completedVisitsToday,
        },
        liveFlow,
        doctors: doctorCards,
        upcomingFollowUps: liveFlow.filter((f) => f.stage === 'At Cashier' || f.stage === 'Waiting for Doctor').slice(0, 5),
      };
    }

    case 'doctor': {
      const doctor = await Doctor.findOne({ user: user._id });
      if (!doctor) throw new ApiError(404, 'Doctor profile not found');

      const [
        todaysQueue,
        waitingPatients,
        inConsultationPatients,
        pendingLabResults,
        todaysQueueList,
        awaitingReviewList,
        recentConsultations,
        upcomingFollowUps,
        pendingLabReviewsList,
      ] = await Promise.all([
        Appointment.countDocuments({
          doctor: doctor._id,
          appointmentDate: { $gte: start, $lt: end },
          status: { $in: ['confirmed', 'waiting', 'in_consultation'] },
        }),
        Appointment.countDocuments({ doctor: doctor._id, status: 'waiting' }),
        Consultation.countDocuments({ doctor: doctor._id, status: 'in_progress' }),
        LabRequest.countDocuments({
          doctor: doctor._id,
          status: { $nin: ['released', 'cancelled'] },
        }),
        Appointment.find({
          doctor: doctor._id,
          appointmentDate: { $gte: start, $lt: end },
          status: { $in: ['confirmed', 'waiting', 'in_consultation'] },
        })
          .sort({ bookedAt: 1 })
          .limit(10)
          .populate('patient', 'patientNumber firstName lastName phone'),
        Consultation.find({ doctor: doctor._id, status: 'awaiting_results' })
          .sort({ updatedAt: -1 })
          .limit(10)
          .populate('patient', 'patientNumber firstName lastName')
          .populate('appointment', 'appointmentDate startTime'),
        Consultation.find({ doctor: doctor._id })
          .sort({ updatedAt: -1 })
          .limit(8)
          .populate('patient', 'patientNumber firstName lastName')
          .populate('appointment', 'appointmentDate startTime'),
        Appointment.find({
          doctor: doctor._id,
          appointmentDate: { $gte: end },
          status: { $in: ['pending_payment', 'confirmed'] },
        })
          .sort({ appointmentDate: 1, startTime: 1 })
          .limit(8)
          .populate('patient', 'patientNumber firstName lastName phone'),
        LabRequest.find({
          doctor: doctor._id,
          status: { $ne: 'cancelled' },
        })
          .sort({ createdAt: -1 })
          .limit(8)
          .populate('patient', 'patientNumber firstName lastName'),
      ]);
      return {
        doctorProfile: {
          fullName: doctor.fullName,
          specialization: doctor.specialization || doctor.department || 'General Medicine',
          room: doctor.room || null,
          isActive: doctor.isActive,
        },
        todaysQueue,
        waitingPatients,
        inConsultationPatients,
        pendingLabResults,
        todaysQueueList,
        awaitingReviewList,
        recentConsultations,
        upcomingFollowUps,
        pendingLabReviewsList,
      };
    }

    case 'lab_technician': {
      const [paidRequests, processingRequests, awaitingVerification] = await Promise.all([
        LabRequest.countDocuments({ status: 'paid' }),
        LabRequest.countDocuments({ status: 'processing' }),
        LabRequest.countDocuments({ status: 'result_entered' }),
      ]);
      return { paidRequests, processingRequests, awaitingVerification };
    }

    case 'pharmacist': {
      const now = new Date();
      const [pendingPrescriptions, medicines, batches, recentDispensings] = await Promise.all([
        Prescription.countDocuments({ status: 'sent_to_pharmacy' }),
        Medicine.find({ isActive: true }),
        MedicineBatch.find({ quantity: { $gt: 0 }, expiryDate: { $gt: now } }),
        Dispensing.find()
          .sort({ dispensedAt: -1 })
          .limit(5)
          .populate('patient', 'patientNumber firstName lastName'),
      ]);

      const stockMap = new Map();
      for (const b of batches) {
        const key = b.medicine.toString();
        stockMap.set(key, (stockMap.get(key) || 0) + b.quantity);
      }
      const lowStockMedicines = medicines.filter(
        (m) => (stockMap.get(m._id.toString()) || 0) <= m.reorderLevel
      ).length;

      return {
        pendingPrescriptions,
        availableMedicines: medicines.length,
        lowStockMedicines,
        recentDispensings,
      };
    }

    case 'cashier': {
      const [unpaidInvoices, partiallyPaidInvoices, todaysPayments] = await Promise.all([
        Invoice.countDocuments({ status: 'unpaid' }),
        Invoice.countDocuments({ status: 'partially_paid' }),
        Payment.find({ status: 'successful', paidAt: { $gte: start, $lt: end } })
          .select('amount')
          .lean(),
      ]);
      const todaysRevenue = todaysPayments.reduce((sum, p) => sum + p.amount, 0);
      return {
        unpaidInvoices,
        partiallyPaidInvoices,
        todaysPaymentsCount: todaysPayments.length,
        todaysRevenue,
      };
    }

    default:
      throw new ApiError(403, 'Unsupported role for dashboard');
  }
}
