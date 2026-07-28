import QueueRepository from '../repositories/QueueRepository.js';
import socketService from '../socket/services/socketService.js';
import { ResourceNotFoundError } from '../utils/errors.js';

class QueueService {
  async createQueue(data, creatorId) {
    const openingParts = data.openingTime.split(':').map(Number);
    const closingParts = data.closingTime.split(':').map(Number);
    const openMinutes = openingParts[0] * 60 + openingParts[1];
    const closeMinutes = closingParts[0] * 60 + closingParts[1];

    if (closeMinutes <= openMinutes) {
      throw new Error('Closing time must be after opening time');
    }

    const queueData = {
      ...data,
      createdBy: creatorId
    };

    return await QueueRepository.create(queueData);
  }

  async getQueues() {
    return await QueueRepository.findAll();
  }

  async getQueueById(id) {
    const queue = await QueueRepository.findById(id);
    if (!queue) {
      throw new ResourceNotFoundError('Queue');
    }
    return queue;
  }

  async updateQueue(id, data, triggeredById) {
    // If times are being updated, validate opening vs closing
    if (data.openingTime || data.closingTime) {
      const queue = await QueueRepository.findById(id);
      if (!queue) {
        throw new ResourceNotFoundError('Queue');
      }
      
      const opening = data.openingTime || queue.openingTime;
      const closing = data.closingTime || queue.closingTime;

      const openingParts = opening.split(':').map(Number);
      const closingParts = closing.split(':').map(Number);
      const openMinutes = openingParts[0] * 60 + openingParts[1];
      const closeMinutes = closingParts[0] * 60 + closingParts[1];

      if (closeMinutes <= openMinutes) {
        throw new Error('Closing time must be after opening time');
      }
    }

    const updatedQueue = await QueueRepository.update(id, data);
    if (!updatedQueue) {
      throw new ResourceNotFoundError('Queue');
    }

    // Post-update success: If status was mutated, broadcast to room and log audit event
    if (data.queueStatus) {
      socketService.toRoom(`queue:${id}`, 'queueStatusChanged', {
        queueId: id,
        status: data.queueStatus
      });

      if (data.queueStatus === 'PAUSED') {
        await socketService.logQueueEvent(id, null, 'PAUSED', {}, triggeredById);
      } else if (data.queueStatus === 'OPEN') {
        await socketService.logQueueEvent(id, null, 'RESUMED', {}, triggeredById);
      }
    }

    return updatedQueue;
  }

  async deleteQueue(id) {
    const deletedQueue = await QueueRepository.delete(id);
    if (!deletedQueue) {
      throw new ResourceNotFoundError('Queue');
    }
    return deletedQueue;
  }
}

export default new QueueService();
