import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import http from 'http';
import logger from './config/logger.js';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import queueRoutes from './routes/queueRoutes.js';
import tokenRoutes from './routes/tokenRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import { initializeSocket } from './socket/index.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Body parser
app.use(express.json());

// Cookie parser
app.use(cookieParser());

// CORS configuration
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true, // Allow cookies
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms - IP: ${req.ip}`);
  });
  next();
});

// Mount Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/queues', queueRoutes);
app.use('/api/v1/tokens', tokenRoutes);
app.use('/api/v1/analytics', analyticsRoutes);

// Base route for status/health check
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'SmartQueue Backend API is healthy and operational',
    timestamp: new Date()
  });
});

// Centralized error handler (Must be loaded last)
app.use(errorHandler);

// Create native HTTP Server and wrap Express app
const server = http.createServer(app);

// Initialize Socket.IO binding
const io = initializeSocket(server);

// Connect to Database & Start Server conditionally (prevents port conflicts during tests)
if (process.env.NODE_ENV !== 'test') {
  connectDB();
  server.listen(PORT, () => {
    logger.info(`SmartQueue Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

export { app, server, io };
export default app;
