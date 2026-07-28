import mongoose from 'mongoose';
import QueueRepository from '../repositories/QueueRepository.js';
import TokenRepository from '../repositories/TokenRepository.js';
import socketService from '../socket/services/socketService.js';
import {
  QueueClosedError,
  QueuePausedError,
  QueueFullError,
  DuplicateTokenError,
  ResourceNotFoundError,
  InvalidTransitionError
} from '../utils/errors.js';

class TokenService {
  async bookToken(queueId, userId, customerName, customerPhone) {
    const session = await mongoose.startSession();
    let token;

    try {
      // Use withTransaction to automatically handle WriteConflicts and retries under load
      await session.withTransaction(async () => {
        // 1. Fetch queue with session lock
        const queue = await QueueRepository.findById(queueId, session);
        if (!queue) {
          throw new ResourceNotFoundError('Queue');
        }

        // 2. Prevent duplicate active tokens for the same user in this queue
        // Run this check FIRST to prioritize double booking checks over capacity limits
        const activeTokens = await TokenRepository.findActiveTokensForUser(queueId, userId);
        if (activeTokens.length > 0) {
          throw new DuplicateTokenError();
        }

        // 3. Enforce queue status business rules
        if (queue.queueStatus === 'CLOSED') {
          throw new QueueClosedError();
        }
        if (queue.queueStatus === 'PAUSED') {
          throw new QueuePausedError();
        }

        // 4. Validate maximum capacity
        if (queue.currentWaitingCount >= queue.maximumCapacity) {
          throw new QueueFullError();
        }

        // 5. Atomic increment of queue counters
        const updatedQueue = await QueueRepository.incrementSequenceAndWaiting(queueId, session);
        const sequenceNumber = updatedQueue.lastSequenceNumber;

        // 6. Generate sequential token number (e.g. Q001)
        const tokenNumber = `Q${sequenceNumber.toString().padStart(3, '0')}`;

        // 7. Calculate estimated wait time: (current waiting list count - 1) * average service time
        const estimatedWaitTime = (updatedQueue.currentWaitingCount - 1) * queue.averageServiceTime;

        // 8. Create token document
        token = await TokenRepository.create(
          {
            queueId,
            userId,
            customerName,
            customerPhone,
            tokenNumber,
            sequenceNumber,
            estimatedWaitTime,
            status: 'WAITING'
          },
          session
        );
      });

      // Post-transaction success: Broadcast real-time queue update to all clients in the room
      const updatedQueue = await QueueRepository.findById(queueId);
      socketService.toRoom(`queue:${queueId}`, 'queueUpdated', {
        queueId,
        currentWaitingCount: updatedQueue.currentWaitingCount,
        lastSequenceNumber: updatedQueue.lastSequenceNumber,
        currentServingNumber: updatedQueue.currentServingNumber
      });

      // Log database audit ledger event
      await socketService.logQueueEvent(queueId, token._id, 'BOOKED', { tokenNumber: token.tokenNumber }, userId);

      return token;
    } finally {
      session.endSession();
    }
  }

  async updateTokenStatus(tokenId, newStatus, triggeredById) {
    const session = await mongoose.startSession();
    let updatedToken;

    try {
      // Use withTransaction to handle concurrent status updates safely
      await session.withTransaction(async () => {
        const token = await TokenRepository.findById(tokenId, session);
        if (!token) {
          throw new ResourceNotFoundError('Token');
        }

        const oldStatus = token.status;
        if (oldStatus === newStatus) {
          updatedToken = token;
          return;
        }

        // Validate transitions
        this.validateTransition(oldStatus, newStatus);

        const updateData = { status: newStatus };
        let decrementWaiting = false;
        let updateServingNumber = false;

        // Map transition metadata
        if (newStatus === 'CALLED') {
          updateData.calledAt = new Date();
          updateServingNumber = true;
        } else if (newStatus === 'SERVING') {
          updateData.servedAt = new Date();
          decrementWaiting = true;
        } else if (newStatus === 'COMPLETED') {
          updateData.completedAt = new Date();
          if (oldStatus === 'CALLED') {
            decrementWaiting = true;
          }
        } else if (newStatus === 'MISSED' || newStatus === 'CANCELLED') {
          if (oldStatus === 'WAITING' || oldStatus === 'CALLED') {
            decrementWaiting = true;
          }
        }

        // Perform update on token
        updatedToken = await TokenRepository.update(tokenId, updateData, session);

        // Perform state updates on parent queue if necessary
        if (updateServingNumber) {
          await QueueRepository.update(
            token.queueId,
            { currentServingNumber: token.tokenNumber },
            session
          );
        }

        if (decrementWaiting) {
          await QueueRepository.updateWaitingCount(token.queueId, -1, session);
          // Recalculate remaining waiting tokens
          await this.recalculateWaitTimes(token.queueId, session);
        }
      });

      // Post-transaction success: Broadcast real-time queue update
      const updatedQueue = await QueueRepository.findById(updatedToken.queueId);
      socketService.toRoom(`queue:${updatedToken.queueId}`, 'queueUpdated', {
        queueId: updatedToken.queueId,
        currentWaitingCount: updatedQueue.currentWaitingCount,
        lastSequenceNumber: updatedQueue.lastSequenceNumber,
        currentServingNumber: updatedQueue.currentServingNumber
      });

      // Log database audit ledger event
      await socketService.logQueueEvent(
        updatedToken.queueId,
        updatedToken._id,
        newStatus,
        { tokenNumber: updatedToken.tokenNumber },
        triggeredById
      );

      // Issue targeted user notifications
      if (newStatus === 'CALLED') {
        await socketService.sendNotification(updatedToken.userId, {
          title: 'Your turn has been called!',
          message: `Ticket ${updatedToken.tokenNumber} is now being called. Please proceed immediately.`,
          type: 'TOKEN_CALLED'
        });
      } else if (newStatus === 'MISSED') {
        await socketService.sendNotification(updatedToken.userId, {
          title: 'Ticket Marked Missed',
          message: `You missed the call for ticket ${updatedToken.tokenNumber}.`,
          type: 'TOKEN_MISSED'
        });
      } else if (newStatus === 'CANCELLED') {
        await socketService.sendNotification(updatedToken.userId, {
          title: 'Ticket Cancelled',
          message: `Your ticket ${updatedToken.tokenNumber} was successfully cancelled.`,
          type: 'SYSTEM_ALERT'
        });
      }

      return updatedToken;
    } finally {
      session.endSession();
    }
  }

  async getTokenById(id) {
    const token = await TokenRepository.findById(id);
    if (!token) {
      throw new ResourceNotFoundError('Token');
    }
    return token;
  }

  async getTokensByQueueId(queueId) {
    return await TokenRepository.findByQueueIdAndStatus(queueId, 'WAITING');
  }

  validateTransition(from, to) {
    const allowed = {
      WAITING: ['CALLED', 'CANCELLED'],
      CALLED: ['SERVING', 'MISSED', 'CANCELLED'],
      SERVING: ['COMPLETED'],
      COMPLETED: [],
      MISSED: [],
      CANCELLED: []
    };

    if (!allowed[from] || !allowed[from].includes(to)) {
      throw new InvalidTransitionError(from, to);
    }
  }

  async recalculateWaitTimes(queueId, session) {
    const queue = await QueueRepository.findById(queueId, session);
    if (!queue) return;

    const waitingTokens = await TokenRepository.findWaitingTokensForQueue(queueId);
    const updates = waitingTokens.map((token, index) => ({
      tokenId: token._id,
      estimatedWaitTime: index * queue.averageServiceTime
    }));

    if (updates.length > 0) {
      await TokenRepository.bulkUpdateWaitTimes(updates, session);
    }
  }
}

export default new TokenService();
