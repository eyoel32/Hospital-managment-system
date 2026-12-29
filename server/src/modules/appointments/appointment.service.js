
import mongoose from 'mongoose';
import { Appointment } from '../../models/Appointment.js';
import { Doctor } from '../../models/Doctor.js';
import { Patient } from '../../models/Patient.js';
import { Invoice } from '../../models/Invoice.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import { createInvoice, notifyCashierOfUnpaidInvoice } from '../billing/billing.service.js';
import { emitToAdmin, emitToCashier, emitToReception } from '../../socket/index.js';

function normalizeDate(dateInput) {
  const d = new Date(dateInput);

  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate()
    )
  );
}

export async function bookAppointment({
  patientId,
  doctorId,
  appointmentDate,
  startTime,
  endTime,
  reason,
  consultationPrice,
  actorId,
  skipPayment = false,
}) {
  if (startTime >= endTime) {
    throw new ApiError(400, 'End time must be after start time');
  }
  if (!skipPayment && (!Number.isInteger(consultationPrice) || consultationPrice <= 0)) {
    throw new ApiError(400, 'Consultation price must be a positive integer (minor units)');
  }

  const [patient, doctor] = await Promise.all([
    Patient.findById(patientId),
    Doctor.findById(doctorId).populate('user', 'fullName'),
  ]);

  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  if (!doctor || !doctor.isActive) {
    throw new ApiError(404, 'Active doctor profile not found');
  }

  const dayStart = normalizeDate(appointmentDate);
  const dayEnd = new Date(dayStart);
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

  const overlapping = await Appointment.findOne({
    doctor: doctorId,
    appointmentDate: {
      $gte: dayStart,
      $lt: dayEnd,
    },
    status: {
      $nin: ['cancelled', 'no_show'],
    },
    startTime: {
      $lt: endTime,
    },
    endTime: {
      $gt: startTime,
    },
  });

  if (overlapping) {
    throw new ApiError(
      409,
      `Doctor already has an appointment from ${overlapping.startTime} to ${overlapping.endTime}`
    );
  }

  const session = await mongoose.startSession();
  let createdAppointment;
  let createdInvoice;

  try {
    await session.withTransaction(async () => {
      const [appointment] = await Appointment.create(
        [
          {
            patient: patientId,
            doctor: doctorId,
            appointmentDate: dayStart,
            startTime,
            endTime,
            reason,
            bookedAt: new Date(),
            status: skipPayment ? 'confirmed' : 'pending_payment',
            ...(skipPayment ? { confirmedAt: new Date() } : {}),
            createdBy: actorId,
          },
        ],
        { session }
      );

      let invoice = null;
      if (!skipPayment) {
        invoice = await Invoice.findOne({
          sourceType: 'appointment',
          sourceId: appointment._id,
        }).session(session);

        if (!invoice) {
          invoice = await createInvoice(
            {
              patientId,
              sourceType: 'appointment',
              sourceId: appointment._id,
              items: [
                {
                  description: `Consultation - Dr. ${doctor.user?.fullName || doctor.fullName || doctor.specialization}`,
                  quantity: 1,
                  unitPrice: consultationPrice,
                },
              ],
              actorId,
            },
            session
          );
        }

        appointment.invoice = invoice._id;
        await appointment.save({ session });
      }

      await recordAudit(
        {
          userId: actorId,
          action: 'BOOK_APPOINTMENT',
          resourceType: 'Appointment',
          resourceId: appointment._id,
          changes: {
            doctorId,
            patientId,
            appointmentDate: dayStart,
            startTime,
            endTime,
            reason,
            ...(skipPayment
              ? { skipPayment: true }
              : { consultationPrice, invoiceId: invoice._id }),
          },
        },
        session
      );

      createdAppointment = appointment;
      createdInvoice = invoice;
    });
  } finally {
    await session.endSession();
  }

  if (createdInvoice && createdInvoice.status === 'unpaid') {
    try {
      await notifyCashierOfUnpaidInvoice(createdInvoice._id);
    } catch (notifyError) {
      console.error(
        `Failed to notify cashier for invoice ${createdInvoice._id}:`,
        notifyError?.message || notifyError
      );
    }
  }

  try {
    const apptPayload = {
      type: 'appointment_created',
      appointmentId: createdAppointment._id,
    };
    emitToAdmin('dashboard:update', apptPayload);
    emitToReception('dashboard:update', apptPayload);

    if (createdInvoice) {
      const invPayload = {
        type: 'invoice_created',
        invoiceId: createdInvoice._id,
      };
      emitToAdmin('dashboard:update', invPayload);
      emitToCashier('dashboard:update', invPayload);
    }
  } catch (socketError) {
    console.error(
      `Failed to emit registration socket updates for appointment ${createdAppointment._id}:`,
      socketError?.message || socketError
    );
  }

  return Appointment.findById(createdAppointment._id)
    .populate(
      'patient',
      'patientNumber firstName lastName phone'
    )
    .populate({
      path: 'doctor',
      populate: {
        path: 'user',
        select: 'fullName',
      },
    })
    .populate('invoice', 'invoiceNumber totalAmount status');
}

export async function listAppointments({
  doctorId,
  patientId,
  status,
  date,
  page = 1,
  limit = 20,
}) {
  const filter = {};

  if (doctorId) filter.doctor = doctorId;
  if (patientId) filter.patient = patientId;
  if (status) filter.status = status;

  if (date) {
    const dayStart = normalizeDate(date);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

    filter.appointmentDate = {
      $gte: dayStart,
      $lt: dayEnd,
    };
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Appointment.find(filter)
      .populate(
        'patient',
        'patientNumber firstName lastName phone'
      )
      .populate({
        path: 'doctor',
        populate: {
          path: 'user',
          select: 'fullName',
        },
      })
      .populate('invoice', 'invoiceNumber totalAmount status')
      .sort({
        appointmentDate: -1,
        bookedAt: 1,
      })
      .skip(skip)
      .limit(limit),

    Appointment.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getDoctorQueue({ user, doctorId }) {
  const filter = {
    status: {
      $in: ['confirmed', 'waiting'],
    },
  };

  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({
      user: user._id,
    });

    if (!doctorProfile) {
      throw new ApiError(
        404,
        'Doctor profile not found for current user'
      );
    }

    filter.doctor = doctorProfile._id;
  } else if (doctorId) {
    filter.doctor = doctorId;
  }

  return Appointment.find(filter)
    .populate(
      'patient',
      'patientNumber firstName lastName phone gender dateOfBirth'
    )
    .populate({
      path: 'doctor',
      populate: {
        path: 'user',
        select: 'fullName',
      },
    })
    .sort({
      bookedAt: 1,
      _id: 1,
    });
}

export async function getAppointmentById(id) {
  const appointment = await Appointment.findById(id)
    .populate(
      'patient',
      'patientNumber firstName lastName phone gender dateOfBirth'
    )
    .populate({
      path: 'doctor',
      populate: {
        path: 'user',
        select: 'fullName',
      },
    })
    .populate('invoice', 'invoiceNumber totalAmount status');

  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  return appointment;
}

export async function sendToDoctor(id, actorId) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid appointment ID');
  }

  const appointment = await Appointment.findById(id);

  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  if (
    ['waiting', 'in_consultation', 'completed'].includes(
      appointment.status
    )
  ) {
    throw new ApiError(
      409,
      'Patient has already been sent to the doctor queue'
    );
  }

  if (appointment.status !== 'confirmed') {
    throw new ApiError(
      400,
      `Cannot send patient to doctor from status "${appointment.status}"`
    );
  }

  const updated = await Appointment.findOneAndUpdate(
    {
      _id: id,
      status: 'confirmed',
    },
    {
      $set: {
        status: 'waiting',
        checkedInAt: new Date(),
      },
    },
    {
      new: true,
    }
  );

  if (!updated) {
    throw new ApiError(
      409,
      'Patient has already been sent to the doctor queue'
    );
  }

  await recordAudit({
    userId: actorId,
    action: 'SEND_TO_DOCTOR',
    resourceType: 'Appointment',
    resourceId: updated._id,
    changes: {
      status: 'waiting',
      sentBy: actorId,
    },
  });

  emitToAdmin('dashboard:update', { type: 'appointment_updated', appointmentId: updated._id });

  return updated;
}

export async function checkInAppointment(id, actorId) {
  const appointment = await Appointment.findById(id);

  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  if (appointment.status !== 'confirmed') {
    throw new ApiError(
      400,
      `Only confirmed appointments can check in (current: ${appointment.status})`
    );
  }

  appointment.status = 'waiting';
  appointment.checkedInAt = new Date();

  await appointment.save();

  await recordAudit({
    userId: actorId,
    action: 'CHECK_IN_APPOINTMENT',
    resourceType: 'Appointment',
    resourceId: appointment._id,
    changes: {
      status: 'waiting',
    },
  });

  emitToAdmin('dashboard:update', { type: 'appointment_updated', appointmentId: appointment._id });

  return appointment;
}

export async function cancelAppointment(id, actorId) {
  const appointment = await Appointment.findById(id);

  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  if (!['pending_payment', 'confirmed'].includes(appointment.status)) {
    throw new ApiError(
      400,
      `Cannot cancel appointment with status "${appointment.status}"`
    );
  }

  appointment.status = 'cancelled';

  await appointment.save();

  await recordAudit({
    userId: actorId,
    action: 'CANCEL_APPOINTMENT',
    resourceType: 'Appointment',
    resourceId: appointment._id,
    changes: {
      status: 'cancelled',
    },
  });

  emitToAdmin('dashboard:update', { type: 'appointment_cancelled', appointmentId: appointment._id });

  return appointment;
}
