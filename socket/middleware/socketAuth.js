import jwt from 'jsonwebtoken';
import User from '../../models/User.js';
import logger from '../../config/logger.js';

// Socket.IO Connection Handshake Authorization Middleware
const socketAuth = async (socket, next) => {
  try {
    let token = socket.handshake.auth?.token || socket.handshake.headers?.authorization;

    if (!token) {
      logger.warn('Socket connection rejected: Token missing');
      return next(new Error('Authentication error: Token missing'));
    }

    // Strip "Bearer " prefix if present
    if (token.startsWith('Bearer ')) {
      token = token.slice(7, token.length).trim();
    }

    // Verify token signature
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    // Retrieve user and check status
    const user = await User.findById(decoded.id);

    if (!user) {
      logger.warn(`Socket connection rejected: User not found for ID ${decoded.id}`);
      return next(new Error('Authentication error: User not found'));
    }

    if (!user.isActive) {
      logger.warn(`Socket connection rejected: User account ${user.email} is inactive`);
      return next(new Error('Authentication error: User account is inactive'));
    }

    // Attach verified user context to the socket instance
    socket.user = user;
    next();
  } catch (error) {
    logger.error(`Socket handshake authentication failure: ${error.message}`);
    return next(new Error('Authentication error: Invalid or expired token'));
  }
};

export default socketAuth;
