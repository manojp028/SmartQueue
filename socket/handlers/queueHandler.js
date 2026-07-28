import mongoose from 'mongoose';
import QueueSession from '../../models/QueueSession.js';
import logger from '../../config/logger.js';

export const registerQueueHandlers = (io, socket) => {
  
  // Handle client joining a queue room
  socket.on('joinQueue', async (payload) => {
    try {
      const { queueId } = payload;
      
      if (!mongoose.Types.ObjectId.isValid(queueId)) {
        socket.emit('error', { message: 'Invalid Queue ID format' });
        return;
      }

      const roomName = `queue:${queueId}`;
      socket.join(roomName);
      logger.info(`Socket ${socket.id} (User: ${socket.user.name}) joined room ${roomName}`);

      // If user is a staff member/admin/manager, register their active session
      if (['staff', 'manager', 'admin'].includes(socket.user.role)) {
        // Upsert active queue session for this socket connection
        await QueueSession.findOneAndUpdate(
          { queueId, staffId: socket.user._id },
          { socketId: socket.id, status: 'ACTIVE' },
          { upsert: true, new: true }
        );
        logger.info(`Registered active QueueSession for Staff ${socket.user.name} on Queue ${queueId}`);
      }

      socket.emit('joinedRoom', { room: roomName });
    } catch (error) {
      logger.error(`Error in joinQueue socket handler: ${error.message}`);
      socket.emit('error', { message: 'Failed to join queue room' });
    }
  });

  // Handle client leaving a queue room
  socket.on('leaveQueue', async (payload) => {
    try {
      const { queueId } = payload;
      
      if (!mongoose.Types.ObjectId.isValid(queueId)) {
        socket.emit('error', { message: 'Invalid Queue ID format' });
        return;
      }

      const roomName = `queue:${queueId}`;
      socket.leave(roomName);
      logger.info(`Socket ${socket.id} left room ${roomName}`);

      // If user is staff, clean up active session for this socket connection
      if (['staff', 'manager', 'admin'].includes(socket.user.role)) {
        await QueueSession.findOneAndDelete({ socketId: socket.id });
        logger.info(`Revoked active QueueSession for Staff ${socket.user.name} on Queue ${queueId}`);
      }

      socket.emit('leftRoom', { room: roomName });
    } catch (error) {
      logger.error(`Error in leaveQueue socket handler: ${error.message}`);
      socket.emit('error', { message: 'Failed to leave queue room' });
    }
  });
};
