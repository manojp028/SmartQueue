import mongoose from 'mongoose';

const tokenSchema = new mongoose.Schema(
  {
    queueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Queue',
      required: [true, 'Queue ID is required'],
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required']
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: [50, 'Customer name cannot exceed 50 characters']
    },
    customerPhone: {
      type: String,
      required: [true, 'Customer phone number is required'],
      trim: true
    },
    tokenNumber: {
      type: String,
      required: [true, 'Token number is required'],
      index: true
    },
    sequenceNumber: {
      type: Number,
      required: [true, 'Sequence number is required']
    },
    estimatedWaitTime: {
      type: Number,
      required: [true, 'Estimated wait time (in minutes) is required'],
      min: [0, 'Estimated wait time cannot be negative']
    },
    status: {
      type: String,
      enum: {
        values: ['WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'MISSED', 'CANCELLED'],
        message: '{VALUE} is not a valid token status'
      },
      default: 'WAITING',
      index: true
    },
    bookedAt: {
      type: Date,
      default: Date.now
    },
    calledAt: {
      type: Date,
      default: null
    },
    servedAt: {
      type: Date,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Compound index to optimize queue listings
tokenSchema.index({ queueId: 1, status: 1 });

// Production-grade partial index: Enforces that a customer can have only ONE active booking (WAITING or SERVING) per queue at a time.
tokenSchema.index(
  { queueId: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['WAITING', 'SERVING'] } }
  }
);

const Token = mongoose.model('Token', tokenSchema);

export default Token;
