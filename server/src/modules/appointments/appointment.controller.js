import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as appointmentService from './appointment.service.js';

export const bookAppointmentSchema = z.object({
  patientId: z.string().min(1, 'Patient is required'),
  doctorId: z.string().min(1, 'Doctor is required'),
  appointmentDate: z.string().min(1, 'Appointment date is required'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Start time must be HH:mm'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'End time must be HH:mm'),
  reason: z.string().min(2, 'Reason is required'),
  consultationPrice: z.number().int().positive('Consultation price must be a positive integer (minor units)'),
});

export async function bookAppointment(req, res, next) {
  try {
    const appointment = await appointmentService.bookAppointment({
      ...req.body,
      actorId: req.user._id,
    });
    res.status(201).json(new ApiResponse(201, { appointment }, 'Appointment booked'));
  } catch (error) {
    next(error);
  }
}

export async function listAppointments(req, res, next) {
  try {
    const { doctorId, patientId, status, date, page, limit } = req.query;
    const result = await appointmentService.listAppointments({
      doctorId,
      patientId,
      status,
      date,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.status(200).json(new ApiResponse(200, result, 'Appointments fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getDoctorQueue(req, res, next) {
  try {
    const queue = await appointmentService.getDoctorQueue({
      user: req.user,
      doctorId: req.query.doctorId,
    });
    res.status(200).json(new ApiResponse(200, { queue }, 'Queue fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getAppointmentById(req, res, next) {
  try {
    const appointment = await appointmentService.getAppointmentById(req.params.id);
    res.status(200).json(new ApiResponse(200, { appointment }, 'Appointment fetched'));
  } catch (error) {
    next(error);
  }
}

export async function checkInAppointment(req, res, next) {
  try {
    const appointment = await appointmentService.checkInAppointment(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, { appointment }, 'Patient checked in'));
  } catch (error) {
    next(error);
  }
}

export async function sendToDoctor(req, res, next) {
  try {
    const appointment = await appointmentService.sendToDoctor(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, { appointment }, 'Patient sent to doctor queue'));
  } catch (error) {
    next(error);
  }
}

export async function cancelAppointment(req, res, next) {
  try {
    const appointment = await appointmentService.cancelAppointment(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, { appointment }, 'Appointment cancelled'));
  } catch (error) {
    next(error);
  }
}
