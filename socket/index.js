import { Server } from 'socket.io';
import socketAuth from './middleware/socketAuth.js';
import connectionHandler from './handlers/connectionHandler.js';
import socketService from './services/socketService.js';
import logger from '../config/logger.js';

export const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST']
    },
    pingTimeout: 60000,   // Wait 60s before assuming connection lost
    pingInterval: 25000   // Send heartbeat every 25s
  });

  // 1. Guard socket connections with JWT Handshake Auth Middleware
  io.use(socketAuth);

  // 2. Map connection lifecycle handlers
  io.on('connection', connectionHandler(io));

  // 3. Register server instance in decoupled SocketService
  socketService.init(io);

  logger.info('Socket.IO Server successfully initialized and bound to HTTP server');
  return io;
};
