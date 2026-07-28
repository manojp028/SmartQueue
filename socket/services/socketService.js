import Notification from '../../models/Notification.js';
import QueueEvent from '../../models/QueueEvent.js';
import logger from '../../config/logger.js';

class SocketService {
  constructor() {
    this.io = null;
  }

  // Bind the initialized Socket.IO server instance during bootstrap
  init(io) {
    this.io = io;
    logger.info('SocketService initialized with Socket.IO server instance');
  }

  // Emit event to a specific Socket room (e.g. queue:OPD)
  toRoom(roomName, eventName, payload) {
    if (!this.io) {
      logger.warn(`Cannot emit event '${eventName}' to room '${roomName}': Socket.IO is not initialized.`);
      return;
    }
    this.io.to(roomName).emit(eventName, payload);
    logger.debug(`Real-time emit: Room [${roomName}], Event [${eventName}]`);
  }

  // Emit event to a specific user's private room
  toUser(userId, eventName, payload) {
    const roomName = `user:${userId}`;
    this.toRoom(roomName, eventName, payload);
  }

  // Broadcast event to all connected clients
  broadcast(eventName, payload) {
    if (!this.io) {
      logger.warn(`Cannot broadcast event '${eventName}': Socket.IO is not initialized.`);
      return;
    }
    this.io.emit(eventName, payload);
    logger.debug(`Real-time broadcast: Event [${eventName}]`);
  }

  // Create persistent database Notification AND push in real-time
  async sendNotification(userId, notificationData) {
    try {
      const { title, message, type } = notificationData;

      // 1. Persist notification in database
      const notification = await Notification.create({
        userId,
        title,
        message,
        type
      });

      // 2. Push real-time alert to user's private room
      this.toUser(userId, 'notification', {
        id: notification._id,
        title,
        message,
        type,
        isRead: false,
        createdAt: notification.createdAt
      });

      logger.info(`Persisted and emitted notification to User ${userId}: ${type}`);
      return notification;
    } catch (error) {
      logger.error(`Failed to send real-time notification to User ${userId}: ${error.message}`);
    }
  }

  // Log queue events in the database audit ledger
  async logQueueEvent(queueId, tokenId, eventType, payload, triggeredBy) {
    try {
      const event = await QueueEvent.create({
        queueId,
        tokenId,
        eventType,
        payload: payload || {},
        triggeredBy
      });
      logger.debug(`Logged QueueEvent in database: Queue ${queueId}, Event ${eventType}`);
      return event;
    } catch (error) {
      logger.error(`Failed to write QueueEvent to database ledger: ${error.message}`);
    }
  }
}

export default new SocketService();
