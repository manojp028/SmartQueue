import { beforeAll, afterAll, afterEach } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let mongoServer;

beforeAll(async () => {
  // Start the in-memory MongoDB replica set to support transactions
  mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = mongoServer.getUri();

  // Set the environment variables for testing
  process.env.MONGODB_URI = uri;
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_123456789_abcdef';
  process.env.JWT_ACCESS_EXPIRY = '10m';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_123456789_abcdef';
  process.env.JWT_REFRESH_EXPIRY = '1d';
  process.env.NODE_ENV = 'test';

  // Connect to the in-memory database
  await mongoose.connect(uri);
});

afterAll(async () => {
  // Close database connection and stop memory server
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  // Clear all database collections between test runs to ensure state isolation
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    const collection = collections[key];
    await collection.deleteMany({});
  }
});
