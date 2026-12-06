import { Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';

const mockPrisma = {
  $queryRaw: jest.fn(),
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  category: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
  adminCertification: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
  ticket: {
    create: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    groupBy: jest.fn(),
  },
  comment: {
    create: jest.fn(),
  },
};

jest.mock('../src/config/prisma', () => ({ prisma: mockPrisma }));
jest.mock('../src/services/rabbitmq.service', () => ({
  publishTicketCreated: jest.fn(),
  publishTicketStatusUpdated: jest.fn(),
  connectRabbitMQ: jest.fn(),
  closeRabbitMQ: jest.fn(),
}));

import { app } from '../src/app';
import { env } from '../src/config/env';

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADMIN_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CAT_HW_ID = '11111111-1111-4111-8111-111111111111';

describe('Health, Auth & Categories API', () => {
  describe('GET /api/health', () => {
    it('returns 200 when PostgreSQL responds', async () => {
      mockPrisma.$queryRaw.mockResolvedValueOnce([1]);

      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database).toBe('connected');
    });

    it('returns 503 when PostgreSQL is unavailable', async () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      mockPrisma.$queryRaw.mockRejectedValueOnce(new Error('Connection refused'));

      const res = await request(app).get('/api/health');

      expect(res.status).toBe(503);
      expect(res.body).toEqual({ error: 'Database unavailable' });
      errorSpy.mockRestore();
    });
  });

  describe('POST /api/auth/register', () => {
    it('returns 400 on invalid registration payload', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'not-an-email',
        password: '123',
        fullName: 'A',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
    });

    it('returns 409 when email is already registered', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: USER_ID });

      const res = await request(app).post('/api/auth/register').send({
        email: 'user@helpdesk.local',
        password: 'Password123!',
        fullName: 'Alex Employee',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({ error: 'Email is already registered' });
    });

    it('returns 201 with token and safe user payload on success', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({
        id: USER_ID,
        email: 'new.user@helpdesk.local',
        fullName: 'New Employee',
        role: Role.USER,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        certifications: [],
      });

      const res = await request(app).post('/api/auth/register').send({
        email: 'New.User@helpdesk.local',
        password: 'Password123!',
        fullName: 'New Employee',
      });

      expect(res.status).toBe(201);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toMatchObject({
        id: USER_ID,
        email: 'new.user@helpdesk.local',
        fullName: 'New Employee',
        role: Role.USER,
        certifications: [],
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns 401 when password does not match', async () => {
      const hash = await bcrypt.hash('Password123!', 4);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: USER_ID,
        email: 'user@helpdesk.local',
        fullName: 'Alex Employee',
        passwordHash: hash,
        role: Role.USER,
        createdAt: new Date(),
        certifications: [],
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'user@helpdesk.local',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body).toEqual({ error: 'Invalid email or password' });
    });

    it('returns 200 with JWT and mapped certifications for certified admin', async () => {
      const hash = await bcrypt.hash('Admin123!', 4);
      const certifiedAt = new Date('2026-01-02T00:00:00.000Z');
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: ADMIN_ID,
        email: 'admin.hw@helpdesk.local',
        fullName: 'Jordan Hardware Admin',
        passwordHash: hash,
        role: Role.ADMIN,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        certifications: [
          {
            certifiedAt,
            category: { id: CAT_HW_ID, name: 'HARDWARE' },
          },
        ],
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'admin.hw@helpdesk.local',
        password: 'Admin123!',
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user.certifications).toEqual([
        { id: CAT_HW_ID, name: 'HARDWARE', certifiedAt: certifiedAt.toISOString() },
      ]);
    });
  });

  describe('GET /api/auth/me & GET /api/categories', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const meRes = await request(app).get('/api/auth/me');
      const catRes = await request(app).get('/api/categories');

      expect(meRes.status).toBe(401);
      expect(catRes.status).toBe(401);
    });

    it('returns user profile and ordered categories when authenticated', async () => {
      const token = jwt.sign(
        { sub: USER_ID, email: 'user@helpdesk.local', role: Role.USER },
        env.JWT_SECRET,
      );

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: USER_ID,
        email: 'user@helpdesk.local',
        fullName: 'Alex Employee',
        role: Role.USER,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        certifications: [],
      });
      mockPrisma.category.findMany.mockResolvedValueOnce([
        { id: CAT_HW_ID, name: 'HARDWARE', discordChannelKey: 'DISCORD_WEBHOOK_HW' },
      ]);

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      const catRes = await request(app)
        .get('/api/categories')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user.email).toBe('user@helpdesk.local');
      expect(catRes.status).toBe(200);
      expect(catRes.body.categories).toHaveLength(1);
    });
  });
});
