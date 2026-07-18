import Queue from '../models/Queue.js';

class QueueRepository {
  async create(data, session) {
    const queue = new Queue(data);
    return await queue.save({ session });
  }

  async findById(id, session) {
    return await Queue.findById(id).session(session);
  }

  async findAll(filter = {}) {
    return await Queue.find(filter).populate('createdBy', 'name email');
  }

  async update(id, data, session) {
    return await Queue.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
      session
    });
  }

  async delete(id, session) {
    return await Queue.findByIdAndDelete(id).session(session);
  }

  // Atomically increment both the sequence number and wait count
  async incrementSequenceAndWaiting(queueId, session) {
    return await Queue.findByIdAndUpdate(
      queueId,
      {
        $inc: { lastSequenceNumber: 1, currentWaitingCount: 1 }
      },
      {
        new: true,
        session
      }
    );
  }

  // Adjust waiting count atomically (positive or negative)
  async updateWaitingCount(queueId, incrementValue, session) {
    return await Queue.findByIdAndUpdate(
      queueId,
      {
        $inc: { currentWaitingCount: incrementValue }
      },
      {
        new: true,
        session
      }
    );
  }
}

export default new QueueRepository();
