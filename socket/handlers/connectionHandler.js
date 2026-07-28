import { registerQueueHandlers } from './queueHandler.js';
import QueueSession from '../../models/QueueSession.js';
import logger from '../../config/logger.js';

const connectionHandler = (io) => {
  return (socket) => {
    logger.info(`New real-time client connected: SocketId ${socket.id} (User: ${socket.user.name}, Role: ${socket.user.role})`);

    // 1. Join user to a private room for targeted notification emits
    const privateUserRoom = `user:${socket.user._id}`;
    socket.join(privateUserRoom);
    logger.debug(`Socket ${socket.id} mapped to private room ${privateUserRoom}`);

    // 2. Register queue event handlers (joinQueue, leaveQueue)
    registerQueueHandlers(io, socket);

    // 3. Handle disconnect lifecycle cleanup
    socket.on('disconnect', async (reason) => {
      logger.info(`Client disconnected: SocketId ${socket.id} (User: ${socket.user.name}, Reason: ${reason})`);
      
      try {
        // Automatically drop active staff sessions associated with this socket
        const deletedSession = await QueueSession.findOneAndDelete({ socketId: socket.id });
        if (deletedSession) {
          logger.info(`Cleaned up active staff session for SocketId ${socket.id} on Queue ${deletedSession.queueId}`);
        }
      } catch (error) {
        logger.error(`Error cleaning up QueueSession on socket disconnect: ${error.message}`);
      }
    });
  };
};

export default connectionHandler;
