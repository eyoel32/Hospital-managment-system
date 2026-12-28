import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { initSocket } from './socket/index.js';

async function startServer() {
  await connectDatabase();
  const httpServer = http.createServer(app);
  initSocket(httpServer);
  httpServer.listen(env.PORT, () => {
    console.log(`Server running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

startServer();
