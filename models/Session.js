import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true
    },
    userAgent: {
      type: String,
      trim: true
    },
    ipAddress: {
      type: String,
      trim: true
    },
    expiresAt: {
      type: Date,
      required: true,
      expires: 0 // MongoDB TTL index to delete document when expiresAt is reached
    }
  },
  {
    timestamps: true
  }
);

// Create compound index for querying user sessions
sessionSchema.index({ userId: 1, createdAt: -1 });

const Session = mongoose.model('Session', sessionSchema);

export default Session;
