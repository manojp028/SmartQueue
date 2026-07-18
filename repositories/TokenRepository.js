import Token from '../models/Token.js';

class TokenRepository {
  async create(data, session) {
    const token = new Token(data);
    return await token.save({ session });
  }

  async findById(id, session) {
    return await Token.findById(id).populate('queueId').session(session);
  }

  async findByQueueIdAndStatus(queueId, status) {
    return await Token.find({ queueId, status }).sort({ sequenceNumber: 1 });
  }

  async update(id, data, session) {
    return await Token.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
      session
    });
  }

  async countWaitingTokensBefore(queueId, sequenceNumber) {
    return await Token.countDocuments({
      queueId,
      status: 'WAITING',
      sequenceNumber: { $lt: sequenceNumber }
    });
  }

  async findActiveTokensForUser(queueId, userId) {
    return await Token.find({
      queueId,
      userId,
      status: { $in: ['WAITING', 'SERVING'] }
    });
  }

  async findWaitingTokensForQueue(queueId) {
    return await Token.find({ queueId, status: 'WAITING' }).sort({ sequenceNumber: 1 });
  }

  async bulkUpdateWaitTimes(tokenUpdates, session) {
    if (!tokenUpdates || tokenUpdates.length === 0) return;
    
    const ops = tokenUpdates.map(({ tokenId, estimatedWaitTime }) => ({
      updateOne: {
        filter: { _id: tokenId },
        update: { $set: { estimatedWaitTime } }
      }
    }));
    
    return await Token.bulkWrite(ops, { session });
  }
}

export default new TokenRepository();
