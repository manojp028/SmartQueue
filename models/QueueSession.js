import mongoose from 'mongoose';

const queueSessionSchema = new mongoose.Schema(
  {
    queueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Queue',
      required: [true, 'Queue ID is required'],
      index: true
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Staff ID is required'],
      index: true
    },
    socketId: {
      type: String,
      required: [true, 'Socket ID is required'],
      unique: true // Ensures we can locate sessions by socketId rapidly on disconnect
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE'
    },
    connectedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// Compound index to look up active staff members for a specific queue
queueSessionSchema.index({ queueId: 1, staffId: 1 });

const QueueSession = mongoose.model('QueueSession', queueSessionSchema);

export default QueueSession;
