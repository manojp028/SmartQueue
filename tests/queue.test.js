import { describe, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../server.js';
import Queue from '../models/Queue.js';
import Token from '../models/Token.js';

describe('Queue and Token Integration Tests', () => {
  const adminUser = {
    name: 'Admin User',
    email: 'admin@smartqueue.com',
    password: 'adminpassword123',
    role: 'admin'
  };

  const staffUser = {
    name: 'Staff User',
    email: 'staff@smartqueue.com',
    password: 'staffpassword123',
    role: 'staff'
  };

  const customerUser1 = {
    name: 'Customer One',
    email: 'customer1@gmail.com',
    password: 'customerpassword123',
    role: 'customer'
  };

  const customerUser2 = {
    name: 'Customer Two',
    email: 'customer2@gmail.com',
    password: 'customerpassword123',
    role: 'customer'
  };

  const registerAndLogin = async (user) => {
    await request(app).post('/api/v1/auth/register').send(user);
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: user.email,
      password: user.password
    });
    return loginRes.body.accessToken;
  };

  describe('Queue CRUD Operations', () => {
    it('should create a queue successfully when requested by admin', async () => {
      const adminToken = await registerAndLogin(adminUser);

      const queuePayload = {
        businessId: new mongoose.Types.ObjectId().toString(),
        queueName: 'General Cardiology Clinic',
        description: 'First floor cardiology consulting desk',
        serviceType: 'Cardiology',
        maximumCapacity: 50,
        averageServiceTime: 10,
        openingTime: '09:00',
        closingTime: '17:00'
      };

      const res = await request(app)
        .post('/api/v1/queues')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(queuePayload);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.queueName).toBe(queuePayload.queueName);
      expect(res.body.data.queueStatus).toBe('CLOSED'); // Default
    });

    it('should block non-admin users from creating a queue', async () => {
      const customerToken = await registerAndLogin(customerUser1);

      const queuePayload = {
        businessId: new mongoose.Types.ObjectId().toString(),
        queueName: 'General OPD',
        serviceType: 'General',
        maximumCapacity: 100,
        averageServiceTime: 5,
        openingTime: '08:00',
        closingTime: '20:00'
      };

      const res = await request(app)
        .post('/api/v1/queues')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(queuePayload);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('not authorized');
    });

    it('should update queue details and status', async () => {
      const adminToken = await registerAndLogin(adminUser);
      
      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'Billing Queue',
        serviceType: 'Billing',
        maximumCapacity: 20,
        averageServiceTime: 4,
        openingTime: '10:00',
        closingTime: '16:00',
        createdBy: new mongoose.Types.ObjectId()
      });

      const updatePayload = {
        queueName: 'Billing Desk Updated',
        queueStatus: 'OPEN'
      };

      const res = await request(app)
        .patch(`/api/v1/queues/${q._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updatePayload);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.queueName).toBe('Billing Desk Updated');
      expect(res.body.data.queueStatus).toBe('OPEN');
    });
  });

  describe('Token Booking & Status Transitions', () => {
    it('should block token bookings if queue is CLOSED or PAUSED', async () => {
      const adminToken = await registerAndLogin(adminUser);
      const customerToken = await registerAndLogin(customerUser1);

      // Create a closed queue
      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'Closed Dental Line',
        serviceType: 'Dental',
        maximumCapacity: 10,
        averageServiceTime: 15,
        openingTime: '09:00',
        closingTime: '18:00',
        queueStatus: 'CLOSED',
        createdBy: new mongoose.Types.ObjectId()
      });

      // Try booking (CLOSED)
      const resClosed = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerName: 'Jack Customer',
          customerPhone: '+11234567890'
        });

      expect(resClosed.statusCode).toBe(400);
      expect(resClosed.body.message).toContain('closed');

      // Pause queue
      await Queue.findByIdAndUpdate(q._id, { queueStatus: 'PAUSED' });

      // Try booking (PAUSED)
      const resPaused = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerName: 'Jack Customer',
          customerPhone: '+11234567890'
        });

      expect(resPaused.statusCode).toBe(400);
      expect(resPaused.body.message).toContain('paused');
    });

    it('should allow token booking when queue is OPEN and calculate correct estimated wait time', async () => {
      const adminToken = await registerAndLogin(adminUser);
      const customerToken1 = await registerAndLogin(customerUser1);
      const customerToken2 = await registerAndLogin(customerUser2);

      // Create open queue
      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'Open Pediatrics Line',
        serviceType: 'Pediatrics',
        maximumCapacity: 3,
        averageServiceTime: 12,
        openingTime: '09:00',
        closingTime: '18:00',
        queueStatus: 'OPEN',
        createdBy: new mongoose.Types.ObjectId()
      });

      // Book first token
      const res1 = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken1}`)
        .send({
          customerName: 'Alice Customer',
          customerPhone: '+19876543210'
        });

      expect(res1.statusCode).toBe(201);
      expect(res1.body.data.tokenNumber).toBe('Q001');
      expect(res1.body.data.estimatedWaitTime).toBe(0); // First person waits 0 mins

      // Book second token
      const res2 = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken2}`)
        .send({
          customerName: 'Bob Customer',
          customerPhone: '+19876543211'
        });

      expect(res2.statusCode).toBe(201);
      expect(res2.body.data.tokenNumber).toBe('Q002');
      expect(res2.body.data.estimatedWaitTime).toBe(12); // Second person waits 1 * 12 mins
    });

    it('should enforce double booking validation and capacity rules', async () => {
      const customerToken = await registerAndLogin(customerUser1);

      // Create open queue
      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'Small Orthopedic Line',
        serviceType: 'Orthopedic',
        maximumCapacity: 1, // Only 1 allowed
        averageServiceTime: 10,
        openingTime: '09:00',
        closingTime: '18:00',
        queueStatus: 'OPEN',
        createdBy: new mongoose.Types.ObjectId()
      });

      // 1. Book first token successfully
      const res1 = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerName: 'Alice Customer',
          customerPhone: '+19876543210'
        });
      expect(res1.statusCode).toBe(201);

      // 2. Try booking again (User duplicate booking error)
      const resDup = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          customerName: 'Alice Duplicate',
          customerPhone: '+19876543210'
        });
      expect(resDup.statusCode).toBe(409);
      expect(resDup.body.message).toContain('already booked');

      // 3. Register another customer and try booking (Queue full error)
      const customerToken2 = await registerAndLogin(customerUser2);
      const resFull = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken2}`)
        .send({
          customerName: 'Bob Customer',
          customerPhone: '+19876543211'
        });
      expect(resFull.statusCode).toBe(409);
      expect(resFull.body.message).toContain('capacity');
    });

    it('should allow staff/admin to advance token statuses and recalculate wait times', async () => {
      const adminToken = await registerAndLogin(adminUser);
      const staffToken = await registerAndLogin(staffUser);
      const customerToken1 = await registerAndLogin(customerUser1);
      const customerToken2 = await registerAndLogin(customerUser2);

      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'General Consultation Line',
        serviceType: 'Consultation',
        maximumCapacity: 10,
        averageServiceTime: 10,
        openingTime: '09:00',
        closingTime: '18:00',
        queueStatus: 'OPEN',
        createdBy: new mongoose.Types.ObjectId()
      });

      // Book 2 tokens
      const t1Res = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken1}`)
        .send({ customerName: 'Alice', customerPhone: '+10000000001' });
      
      const t2Res = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken2}`)
        .send({ customerName: 'Bob', customerPhone: '+10000000002' });

      const t1Id = t1Res.body.data._id;
      const t2Id = t2Res.body.data._id;

      // 1. Staff calls Alice (WAITING -> CALLED)
      const resCall = await request(app)
        .patch(`/api/v1/tokens/${t1Id}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'CALLED' });

      expect(resCall.statusCode).toBe(200);
      expect(resCall.body.data.status).toBe('CALLED');
      expect(resCall.body.data.calledAt).toBeDefined();

      // Parent queue serving token number updated
      const qUpdate = await Queue.findById(q._id);
      expect(qUpdate.currentServingNumber).toBe('Q001');

      // 2. Staff starts serving Alice (CALLED -> SERVING)
      const resServe = await request(app)
        .patch(`/api/v1/tokens/${t1Id}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'SERVING' });

      expect(resServe.statusCode).toBe(200);
      expect(resServe.body.data.status).toBe('SERVING');
      expect(resServe.body.data.servedAt).toBeDefined();

      // Recalculation check: Bob is now position 0 in wait list. His wait time should update from 10 to 0.
      const bobToken = await Token.findById(t2Id);
      expect(bobToken.estimatedWaitTime).toBe(0);
    });

    it('should prevent invalid transitions and non-owner customer cancellations', async () => {
      const customerToken1 = await registerAndLogin(customerUser1);
      const customerToken2 = await registerAndLogin(customerUser2);

      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'General Consultation Line 2',
        serviceType: 'Consultation',
        maximumCapacity: 10,
        averageServiceTime: 10,
        openingTime: '09:00',
        closingTime: '18:00',
        queueStatus: 'OPEN',
        createdBy: new mongoose.Types.ObjectId()
      });

      const t1Res = await request(app)
        .post(`/api/v1/queues/${q._id}/tokens`)
        .set('Authorization', `Bearer ${customerToken1}`)
        .send({ customerName: 'Alice', customerPhone: '+10000000001' });
      
      const t1Id = t1Res.body.data._id;

      // 1. Try transitioning directly WAITING -> SERVING (Invalid Transition)
      const resInvalid = await request(app)
        .patch(`/api/v1/tokens/${t1Id}/status`)
        .set('Authorization', `Bearer ${customerToken1}`)
        .send({ status: 'SERVING' });

      // First check: customer is not allowed to transition to SERVING regardless
      expect(resInvalid.statusCode).toBe(403);

      // 2. Customer 2 attempts to cancel Customer 1's token
      const resTheft = await request(app)
        .patch(`/api/v1/tokens/${t1Id}/status`)
        .set('Authorization', `Bearer ${customerToken2}`)
        .send({ status: 'CANCELLED' });

      expect(resTheft.statusCode).toBe(403);
      expect(resTheft.body.message).toContain('not authorized');

      // 3. Customer 1 successfully cancels their own token
      const resCancel = await request(app)
        .patch(`/api/v1/tokens/${t1Id}/status`)
        .set('Authorization', `Bearer ${customerToken1}`)
        .send({ status: 'CANCELLED' });

      expect(resCancel.statusCode).toBe(200);
      expect(resCancel.body.data.status).toBe('CANCELLED');
    });
  });

  describe('High Concurrency Booking Simulation', () => {
    it('should generate unique sequential tokens under concurrent bookings', async () => {
      const adminToken = await registerAndLogin(adminUser);

      const q = await Queue.create({
        businessId: new mongoose.Types.ObjectId(),
        queueName: 'Concurrent OPD Desk',
        serviceType: 'General',
        maximumCapacity: 10,
        averageServiceTime: 5,
        openingTime: '09:00',
        closingTime: '18:00',
        queueStatus: 'OPEN',
        createdBy: new mongoose.Types.ObjectId()
      });

      // Create 5 different customer sessions to prevent user duplicate active token errors
      const customers = [];
      for (let i = 1; i <= 5; i++) {
        const cust = {
          name: `Concurrent Cust ${i}`,
          email: `concur${i}@smartqueue.com`,
          password: 'passwords123',
          role: 'customer'
        };
        const token = await registerAndLogin(cust);
        customers.push({ user: cust, token });
      }

      // Execute concurrent bookings
      const bookingPromises = customers.map(({ user, token }) => {
        return request(app)
          .post(`/api/v1/queues/${q._id}/tokens`)
          .set('Authorization', `Bearer ${token}`)
          .send({
            customerName: user.name,
            customerPhone: '+10000000000'
          });
      });

      const results = await Promise.all(bookingPromises);
      
      // Collect statuses and token numbers
      const statuses = results.map(r => r.statusCode);
      const tokenNumbers = results.map(r => r.body.data?.tokenNumber).filter(Boolean);

      // Verify all bookings succeeded
      expect(statuses.every(s => s === 201)).toBe(true);

      // Verify token numbers are unique and match sequentially
      const sortedTokens = [...tokenNumbers].sort();
      expect(sortedTokens.length).toBe(5);
      expect(new Set(sortedTokens).size).toBe(5); // No duplicates!
      expect(sortedTokens).toEqual(['Q001', 'Q002', 'Q003', 'Q004', 'Q005']);
    });
  });
});
