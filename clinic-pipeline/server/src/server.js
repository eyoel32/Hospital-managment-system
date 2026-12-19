import http from 'http';
import { Server } from 'socket.io';
import app from './app.js';
import { connectDB } from './config/database.js';
import { env } from './config/env.js';

async function start() {
  await connectDB();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: env.CLIENT_URL, credentials: true },
  });

  app.set('io', io);
  io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id);
  });

  server.listen(env.PORT, () => {
    console.log(`Clinic Pipeline Server listening on http://localhost:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
