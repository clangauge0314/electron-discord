require('dotenv').config();
const express = require('express');
const socketIO = require('socket.io');
const http = require('http');
const cors = require('cors');
const config = require('./config');
const { createWorker } = require('./services/mediasoup');
const { createSocketConnection } = require('./socket');
const { cleanupInactivePresence } = require('./socket/handlers/presence');
const { startCleanupService } = require('./services/cleanup');

const app = express();
app.use(cors());
const server = http.createServer(app);

const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const rooms = new Map();
const userPresence = new Map();
const socketToUser = new Map();

(async () => {
  try {
    await createWorker();
    
    createSocketConnection(io, rooms, userPresence, socketToUser);
    
    cleanupInactivePresence(userPresence, io, 10);
    
    startCleanupService(5);
    
    server.listen(config.listenPort, () => {
      console.log(`🚀 Server listening on port ${config.listenPort}`);
    });
  } catch (err) {
    console.error('❌ Server startup error:', err);
    process.exit(1);
  }
})();

process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});
