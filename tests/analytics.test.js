import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../server.js';
import User from '../models/User.js';
import Queue from '../models/Queue.js';
import Token from '../models/Token.js';
import QueueEvent from '../models/QueueEvent.js';

describe('Analytics Integration Tests (MongoDB Aggregation Pipelines)', () => {
  let adminToken;
  let customerToken;
  let testQueue;
  let adminUser;

  beforeEach(async () => {
    // 1. Create Admin User & obtain Access Token
    const adminRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Admin Analytics',
      email: 'admin.analytics@example.com',
      password: 'password123',
      role: 'admin'
    });
    adminToken = adminRes.body.accessToken;
    adminUser = adminRes.body.user;

    // 2. Create Customer User
    const customerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Customer Analytics',
      email: 'customer.analytics@example.com',
      password: 'password123',
      role: 'customer'
    });
    customerToken = customerRes.body.accessToken;

    // 3. Create a Test Queue
    const queueRes = await request(app)
      .post('/api/v1/queues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        businessId: new mongoose.Types.ObjectId().toString(),
        queueName: 'Analytics Test Queue',
        serviceType: 'GENERAL',
        openingTime: '08:00',
        closingTime: '20:00',
        maximumCapacity: 50,
        averageServiceTime: 10
      });
    testQueue = queueRes.body.data;

    // 4. Seed Token Records
    const bookedTime = new Date(Date.now() - 30 * 60 * 1000); // 30 mins ago
    const servedTime = new Date(Date.now() - 15 * 60 * 1000); // 15 mins ago
    const completedTime = new Date();

    const t1 = await Token.create({
      queueId: testQueue._id,
      userId: customerRes.body.user.id,
      customerName: 'Customer One',
      customerPhone: '9999999999',
      tokenNumber: 'A001',
      sequenceNumber: 1,
      estimatedWaitTime: 10,
      status: 'COMPLETED',
      bookedAt: bookedTime,
      servedAt: servedTime,
      completedAt: completedTime
    });

    await QueueEvent.create({
      queueId: testQueue._id,
      tokenId: t1._id,
      eventType: 'COMPLETED',
      triggeredBy: adminUser.id
    });
  });

  describe('GET /api/v1/analytics/summary', () => {
    it('should calculate KPI summary metrics correctly using MongoDB aggregation', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/summary')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.summary).toHaveProperty('totalTokens');
      expect(res.body.summary).toHaveProperty('completedTokens', 1);
      expect(res.body.summary.completionRate).toBe(100);
      expect(res.body.summary.avgWaitTimeMins).toBe(15);
      expect(res.body.summary.avgServiceTimeMins).toBe(15);
    });

    it('should block non-staff/admin users (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/summary')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/analytics/peak-hours', () => {
    it('should detect peak arrival hours correctly', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/peak-hours')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.peakHours).toHaveProperty('rushHour');
      expect(res.body.peakHours.hourlyBreakdown.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/v1/analytics/staff', () => {
    it('should aggregate staff performance and efficiency scores', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/staff')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.staff)).toBe(true);
      expect(res.body.staff[0]).toHaveProperty('completedCount', 1);
    });
  });

  describe('GET /api/v1/analytics/export', () => {
    it('should generate and export a CSV analytics report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/export?format=csv')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text).toContain('Total Tokens Issued');
      expect(res.text).toContain('Completed Tokens');
    });
  });
});
