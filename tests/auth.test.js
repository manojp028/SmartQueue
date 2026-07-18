import { describe, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../server.js';
import User from '../models/User.js';
import Session from '../models/Session.js';

describe('Auth Integration Tests', () => {
  const registerData = {
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: 'securepassword123'
  };

  const adminRegisterData = {
    name: 'Bob Admin',
    email: 'admin@example.com',
    password: 'adminpassword123',
    role: 'admin'
  };

  describe('POST /api/v1/auth/register', () => {
    it('should register a new user successfully and hash the password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(registerData);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('accessToken');
      expect(res.body.user).toHaveProperty('id');
      expect(res.body.user.name).toBe(registerData.name);
      expect(res.body.user.email).toBe(registerData.email);
      expect(res.body.user.role).toBe('customer'); // Default role
      
      // Verify refresh token cookie is set
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain('refreshToken=');
      expect(cookies[0]).toContain('HttpOnly');

      // Verify user is in database and password is encrypted
      const user = await User.findOne({ email: registerData.email }).select('+password');
      expect(user).toBeDefined();
      expect(user.password).not.toBe(registerData.password);
      expect(user.password.startsWith('$2a$')).toBe(true); // bcrypt prefix
    });

    it('should reject registration if email is already registered', async () => {
      // First registration
      await request(app).post('/api/v1/auth/register').send(registerData);

      // Duplicate registration
      const res = await request(app).post('/api/v1/auth/register').send(registerData);

      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Email is already registered');
    });

    it('should reject registration if email is invalid or password is too short', async () => {
      const invalidData = {
        name: 'John Doe',
        email: 'invalid-email',
        password: '123' // too short
      };

      const res = await request(app).post('/api/v1/auth/register').send(invalidData);
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('should authenticate user with valid credentials and return tokens', async () => {
      // Seed user
      await request(app).post('/api/v1/auth/register').send(registerData);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: registerData.email,
          password: registerData.password
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('accessToken');
      expect(res.body.user.email).toBe(registerData.email);

      // Verify cookie is set
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain('refreshToken');
    });

    it('should deny login with invalid password', async () => {
      await request(app).post('/api/v1/auth/register').send(registerData);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: registerData.email,
          password: 'wrongpassword'
        });

      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid credentials');
    });
  });

  describe('Protected Routes & RBAC (GET /api/v1/auth/me & admin-only)', () => {
    it('should allow access to /me with valid Access Token and block when token is missing', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send(registerData);
      const token = regRes.body.accessToken;

      // Access without token
      const resNoToken = await request(app).get('/api/v1/auth/me');
      expect(resNoToken.statusCode).toBe(401);
      expect(resNoToken.body.success).toBe(false);

      // Access with token
      const resWithToken = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);
      
      expect(resWithToken.statusCode).toBe(200);
      expect(resWithToken.body.success).toBe(true);
      expect(resWithToken.body.user.email).toBe(registerData.email);
    });

    it('should block a customer from accessing admin-only routes', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send(registerData);
      const token = regRes.body.accessToken;

      const res = await request(app)
        .get('/api/v1/auth/admin-only')
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('not authorized');
    });

    it('should allow an admin to access admin-only routes', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send(adminRegisterData);
      const token = regRes.body.accessToken;

      const res = await request(app)
        .get('/api/v1/auth/admin-only')
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('Welcome Admin');
    });
  });

  describe('POST /api/v1/auth/refresh (Token Rotation)', () => {
    it('should refresh access token using refresh cookie and rotate tokens', async () => {
      const loginRes = await request(app).post('/api/v1/auth/register').send(registerData);
      const oldCookieHeader = loginRes.headers['set-cookie'][0];
      const oldCookie = oldCookieHeader.split(';')[0]; // Extract "refreshToken=xxxx"

      // Wait a moment so creation timestamp changes slightly if needed
      await new Promise(resolve => setTimeout(resolve, 100));

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [oldCookie]);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('accessToken');

      // Verify that a new refresh token cookie has been issued (rotation)
      const newCookies = res.headers['set-cookie'];
      expect(newCookies).toBeDefined();
      expect(newCookies[0]).toContain('refreshToken');
      expect(newCookies[0]).not.toBe(oldCookieHeader);

      // Verify old session hash has been deleted from the database
      const oldHash = oldCookieHeader.split('=')[1].split(';')[0];
      // Note: we can verify that Session count for user is still 1, but the old session hash is gone.
      const oldSession = await Session.findOne({ tokenHash: oldHash });
      expect(oldSession).toBeNull();
    });

    it('should detect reuse and reject request when an invalidated refresh token is presented', async () => {
      const loginRes = await request(app).post('/api/v1/auth/register').send(registerData);
      const oldCookie = loginRes.headers['set-cookie'][0].split(';')[0];

      // Refresh first time (successfully uses and invalidates old token)
      const refreshRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [oldCookie]);
      expect(refreshRes.statusCode).toBe(200);

      // Re-use same old cookie (should trigger reuse rejection)
      const reuseRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [oldCookie]);

      expect(reuseRes.statusCode).toBe(401);
      expect(reuseRes.body.success).toBe(false);
      expect(reuseRes.body.message).toContain('reuse detected');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('should log out user, revoke session, and clear cookies', async () => {
      const loginRes = await request(app).post('/api/v1/auth/register').send(registerData);
      const cookie = loginRes.headers['set-cookie'][0].split(';')[0];

      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', [cookie]);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('Logged out successfully');

      // Verify database session is removed
      const tokenVal = cookie.split('=')[1];
      const crypto = await import('crypto');
      const hash = crypto.createHash('sha256').update(tokenVal).digest('hex');
      const session = await Session.findOne({ tokenHash: hash });
      expect(session).toBeNull();

      // Verify client-side cookie is cleared
      const setCookies = res.headers['set-cookie'][0];
      expect(setCookies).toContain('refreshToken=;');
    });
  });
});
