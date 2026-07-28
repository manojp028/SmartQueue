import mongoose from 'mongoose';

const queueEventSchema = new mongoose.Schema(
  {
    queueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Queue',
      required: [true, 'Queue ID is required'],
      index: true
    },
    tokenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Token',
      default: null
    },
    eventType: {
      type: String,
      enum: {
        values: ['BOOKED', 'CALLED', 'SERVING', 'COMPLETED', 'MISSED', 'CANCELLED', 'PAUSED', 'RESUMED'],
        message: '{VALUE} is not a valid queue event type'
      },
      required: [true, 'Event type is required']
    },
    payload: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {}
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Triggering user ID is required']
    }
  },
  {
    timestamps: { createdAt: true, updatedAt: false } // Only need creation time for event ledger
  }
);

// Compound index for audit logging and time-series analytical searches
queueEventSchema.index({ queueId: 1, eventType: 1, createdAt: 1 });

const QueueEvent = mongoose.model('QueueEvent', queueEventSchema);

export default QueueEvent;
