import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export const RECEPTION_ROOM = 'role:receptionist';
export const CASHIER_ROOM = 'role:cashier';
export const LAB_ROOM = 'role:lab_technician';
export const PHARMACIST_ROOM = 'role:pharmacist';
export const ADMIN_ROOM = 'role:admin';

export function getDoctorRoom(userId) {
  return `doctor:${userId}`;
}

let io = null;

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) acc[key] = decodeURIComponent(val);
    return acc;
  }, {});
}

export function initSocket(httpServer) {
  if (io) return io;

  io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token = cookies.accessToken;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(decoded.sub)
        .select('_id role fullName isActive tokenVersion mustChangePassword')
        .lean();
      if (!user || !user.isActive) {
        return next(new Error('User account is inactive or not found'));
      }
      if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        return next(new Error('Invalid or expired authentication token'));
      }
      if (user.mustChangePassword) {
        return next(new Error('Password change required'));
      }

      socket.user = {
        _id: user._id.toString(),
        role: user.role,
        fullName: user.fullName,
      };
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.user?.role === 'receptionist') {
      socket.join(RECEPTION_ROOM);
    } else if (socket.user?.role === 'doctor') {
      socket.join(getDoctorRoom(socket.user._id));
    } else if (socket.user?.role === 'cashier') {
      socket.join(CASHIER_ROOM);
    } else if (socket.user?.role === 'lab_technician') {
      socket.join(LAB_ROOM);
    } else if (socket.user?.role === 'pharmacist') {
      socket.join(PHARMACIST_ROOM);
    } else if (socket.user?.role === 'admin') {
      socket.join(ADMIN_ROOM);
    }
  });

  return io;
}

export function getIO() {
  return io;
}

export function emitToReception(event, payload) {
  if (!io) return;
  io.to(RECEPTION_ROOM).emit(event, payload);
}

export function emitToCashier(event, payload) {
  if (!io) return;
  io.to(CASHIER_ROOM).emit(event, payload);
}

export function emitToLabTechnicians(event, payload) {
  if (!io) return;
  io.to(LAB_ROOM).emit(event, payload);
}

export function emitToPharmacists(event, payload) {
  if (!io) return;
  io.to(PHARMACIST_ROOM).emit(event, payload);
}

export function emitToAdmin(event, payload) {
  if (!io) return;
  io.to(ADMIN_ROOM).emit(event, payload);
}

export function emitToDoctor(userId, event, payload) {
  if (!io || !userId) return;
  io.to(getDoctorRoom(userId)).emit(event, payload);
}
