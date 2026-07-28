import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import clientIO from 'socket.io-client';
import mongoose from 'mongoose';
import { server, app } from '../server.js';
import User from '../models/User.js';
import Queue from '../models/Queue.js';
import Token from '../models/Token.js';
import QueueSession from '../models/QueueSession.js';

describe('Socket.IO Integration Tests', () => {
  let httpServerAddr;
  let adminToken;
  let staffToken;
  let customerToken;
  let customerUser;
  let queueId;

  const adminCredentials = {
    name: 'Socket Admin',
    email: 'sockadmin@smartqueue.com',
    password: 'password123',
    role: 'admin'
  };

  const staffCredentials = {
    name: 'Socket Staff',
    email: 'sockstaff@smartqueue.com',
    password: 'password123',
    role: 'staff'
  };

  const customerCredentials = {
    name: 'Socket Customer',
    email: 'sockcust@smartqueue.com',
    password: 'password123',
    role: 'customer'
  };

  // Helper to connect a socket client
  const connectSocket = (token) => {
    return new Promise((resolve, reject) => {
      const socket = clientIO(`http://localhost:${httpServerAddr.port}`, {
        auth: { token: `Bearer ${token}` },
        reconnection: false
      });
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', (err) => reject(err));
    });
  };

  beforeAll(async () => {
    // 1. Listen HTTP Server on a dynamic port
    await new Promise((resolve) => {
      server.listen(0, () => {
        httpServerAddr = server.address();
        resolve();
      });
    });
  });

  afterAll(async () => {
    // Shutdown HTTP Server
    await new Promise((resolve) => {
      server.close(resolve);
    });
  });

  beforeEach(async () => {
    // 1. Setup user accounts dynamically for each test to survive afterEach database cleanups
    // Admin
    await request(app).post('/api/v1/auth/register').send(adminCredentials);
    const loginAdmin = await request(app).post('/api/v1/auth/login').send({
      email: adminCredentials.email,
      password: adminCredentials.password
    });
    adminToken = loginAdmin.body.accessToken;

    // Staff
    await request(app).post('/api/v1/auth/register').send(staffCredentials);
    const loginStaff = await request(app).post('/api/v1/auth/login').send({
      email: staffCredentials.email,
      password: staffCredentials.password
    });
    staffToken = loginStaff.body.accessToken;

    // Customer
    await request(app).post('/api/v1/auth/register').send(customerCredentials);
    const loginCust = await request(app).post('/api/v1/auth/login').send({
      email: customerCredentials.email,
      password: customerCredentials.password
    });
    customerToken = loginCust.body.accessToken;
    customerUser = await User.findOne({ email: customerCredentials.email });

    // 2. Create an open queue for testing events
    const q = await Queue.create({
      businessId: new mongoose.Types.ObjectId(),
      queueName: 'Socket Live Queue',
      serviceType: 'Checkin',
      maximumCapacity: 10,
      averageServiceTime: 5,
      openingTime: '08:00',
      closingTime: '20:00',
      queueStatus: 'OPEN',
      createdBy: new mongoose.Types.ObjectId()
    });
    queueId = q._id.toString();
  });

  afterEach(async () => {
    // Clear collections
    await Queue.deleteMany({});
    await Token.deleteMany({});
    await QueueSession.deleteMany({});
  });

  describe('Connection & Authentication', () => {
    it('should connect successfully with a valid access token', async () => {
      const clientSocket = await connectSocket(customerToken);
      expect(clientSocket.connected).toBe(true);
      clientSocket.disconnect();
    });

    it('should reject connection with an invalid token', async () => {
      await expect(connectSocket('invalid_token_xyz')).rejects.toThrow();
    });
  });

  describe('Room Subscriptions & Events', () => {
    it('should join and leave queue rooms correctly, managing staff session states', async () => {
      const staffSocket = await connectSocket(staffToken);

      // Join Queue Room
      await new Promise((resolve) => {
        staffSocket.emit('joinQueue', { queueId });
        staffSocket.on('joinedRoom', (res) => {
          expect(res.room).toBe(`queue:${queueId}`);
          resolve();
        });
      });

      // Verify active QueueSession was recorded in database for the staff connection
      const activeSession = await QueueSession.findOne({ queueId, staffId: staffSocket.io.opts.auth.token.slice(7) ? (await User.findOne({ email: staffCredentials.email }))._id : null });
      expect(activeSession).toBeDefined();
      expect(activeSession.socketId).toBe(staffSocket.id);

      // Leave Queue Room
      await new Promise((resolve) => {
        staffSocket.emit('leaveQueue', { queueId });
        staffSocket.on('leftRoom', (res) => {
          expect(res.room).toBe(`queue:${queueId}`);
          resolve();
        });
      });

      // Verify QueueSession was cleared
      const sessionAfter = await QueueSession.findOne({ socketId: staffSocket.id });
      expect(sessionAfter).toBeNull();

      staffSocket.disconnect();
    });
  });

  describe('Real-Time Broadcasts & Notifications', () => {
    it('should broadcast queue updates to clients when a new token is booked via REST', async () => {
      const clientSocket = await connectSocket(customerToken);
      
      // Join Room
      await new Promise((resolve) => {
        clientSocket.emit('joinQueue', { queueId });
        clientSocket.on('joinedRoom', () => resolve());
      });

      // Listen for queueUpdated broadcast event
      const broadcastPromise = new Promise((resolve) => {
        clientSocket.on('queueUpdated', (data) => {
          expect(data.queueId).toBe(queueId);
          expect(data.currentWaitingCount).toBe(1);
          resolve();
        });
      });

      // Make REST call to book a token
      const bookRes = await request(app)
        .post(`/api/v1/queues/${queueId}/tokens`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerName: 'Alice Tester',
          customerPhone: '+10000000000'
        });

      expect(bookRes.statusCode).toBe(201);
      
      // Wait for broadcast to capture
      await broadcastPromise;
      clientSocket.disconnect();
    });

    it('should push direct notifications to a customer when their ticket is CALLED', async () => {
      const clientSocket = await connectSocket(customerToken);
      const staffSocket = await connectSocket(staffToken);

      // Connect client and register private room
      await new Promise((resolve) => {
        clientSocket.emit('joinQueue', { queueId });
        clientSocket.on('joinedRoom', () => resolve());
      });

      // Connect staff and join queue room
      await new Promise((resolve) => {
        staffSocket.emit('joinQueue', { queueId });
        staffSocket.on('joinedRoom', () => resolve());
      });

      // Customer books token
      const bookRes = await request(app)
        .post(`/api/v1/queues/${queueId}/tokens`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerName: 'Alice Tester',
          customerPhone: '+10000000000'
        });

      const tokenId = bookRes.body.data._id;

      // Listen for notification event on client socket
      const notificationPromise = new Promise((resolve) => {
        clientSocket.on('notification', (notif) => {
          expect(notif.type).toBe('TOKEN_CALLED');
          expect(notif.title).toContain('called');
          resolve();
        });
      });

      // Staff calls customer (WAITING -> CALLED)
      const callRes = await request(app)
        .patch(`/api/v1/tokens/${tokenId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'CALLED' });

      expect(callRes.statusCode).toBe(200);

      // Verify client receives notification
      await notificationPromise;

      clientSocket.disconnect();
      staffSocket.disconnect();
    });
  });

  describe('Lifecycle Cleanup', () => {
    it('should drop active QueueSession records automatically on client disconnect', async () => {
      const staffSocket = await connectSocket(staffToken);

      // Join Queue Room (triggers database Session insertion)
      await new Promise((resolve) => {
        staffSocket.emit('joinQueue', { queueId });
        staffSocket.on('joinedRoom', () => resolve());
      });

      // Verify session exists
      const sessionBefore = await QueueSession.findOne({ socketId: staffSocket.id });
      expect(sessionBefore).not.toBeNull();

      // Disconnect socket client
      await new Promise((resolve) => {
        staffSocket.on('disconnect', () => resolve());
        staffSocket.disconnect();
      });

      // Wait a moment for async DB operation
      await new Promise(resolve => setTimeout(resolve, 100));

      // Verify session was destroyed
      const sessionAfter = await QueueSession.findOne({ socketId: staffSocket.id });
      expect(sessionAfter).toBeNull();
    });
  });
});
