import mongoose from 'mongoose';

const queueSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Business ID is required'],
      index: true
    },
    queueName: {
      type: String,
      required: [true, 'Queue name is required'],
      trim: true,
      maxlength: [100, 'Queue name cannot exceed 100 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters']
    },
    serviceType: {
      type: String,
      required: [true, 'Service type is required'],
      trim: true
    },
    maximumCapacity: {
      type: Number,
      required: [true, 'Maximum capacity is required'],
      min: [1, 'Maximum capacity must be at least 1']
    },
    averageServiceTime: {
      type: Number,
      required: [true, 'Average service time (in minutes) is required'],
      min: [1, 'Average service time must be at least 1 minute']
    },
    currentServingNumber: {
      type: String,
      default: null
    },
    currentWaitingCount: {
      type: Number,
      default: 0,
      min: [0, 'Current waiting count cannot be negative']
    },
    lastSequenceNumber: {
      type: Number,
      default: 0,
      min: [0, 'Last sequence number cannot be negative']
    },
    queueStatus: {
      type: String,
      enum: {
        values: ['OPEN', 'PAUSED', 'CLOSED'],
        message: '{VALUE} is not a valid queue status'
      },
      default: 'CLOSED',
      index: true
    },
    openingTime: {
      type: String,
      required: [true, 'Opening time is required (format HH:MM)'],
      index: true
    },
    closingTime: {
      type: String,
      required: [true, 'Closing time is required (format HH:MM)']
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

// Create compound index for listing open queues for a business
queueSchema.index({ businessId: 1, queueStatus: 1 });

const Queue = mongoose.model('Queue', queueSchema);

export default Queue;
