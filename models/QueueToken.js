// QueueToken Schema - Future Phase Placeholder
// Will be implemented in Phase 2

import mongoose from 'mongoose';

const queueTokenSchema = new mongoose.Schema(
  {
    tokenNumber: { type: String, required: true },
    queueId: { type: mongoose.Schema.Types.ObjectId, ref: 'Queue', required: true },
    status: { type: String, enum: ['waiting', 'serving', 'completed', 'skipped'], default: 'waiting' }
  },
  { timestamps: true }
);

const QueueToken = mongoose.model('QueueToken', queueTokenSchema);

export default QueueToken;
