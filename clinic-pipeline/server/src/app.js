import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import patientsRoutes from './routes/patients.routes.js';
import invoicesRoutes from './routes/invoices.routes.js';
import encountersRoutes from './routes/encounters.routes.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ success: true, message: 'Clinic Pipeline API OK' }));
app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/patients', patientsRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/encounters', encountersRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

export default app;
