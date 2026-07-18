import mongoose from 'mongoose';
import logger from './logger.js';

const connectDB = async () => {
  const connUri = process.env.MONGODB_URI;
  if (!connUri) {
    logger.error('MONGODB_URI environment variable is not defined.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(connUri);

    logger.info(`MongoDB Connected: ${conn.connection.host}`);

    // Handle connection errors after initial connection
    mongoose.connection.on('error', (err) => {
      logger.error(`MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB connection lost. Reconnecting...');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected successfully.');
    });

  } catch (error) {
    logger.error(`Error connecting to MongoDB: ${error.message}`);
    process.exit(1);
  }
};

// Graceful shutdown on app termination
const closeDB = async () => {
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed through app termination.');
  } catch (err) {
    logger.error(`Error closing MongoDB connection: ${err.message}`);
  }
};

// Listen for termination signals
process.on('SIGINT', async () => {
  await closeDB();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await closeDB();
  process.exit(0);
});

export { connectDB, closeDB };
