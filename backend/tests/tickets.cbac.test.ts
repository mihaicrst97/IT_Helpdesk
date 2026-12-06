import { Role, TicketPriority, TicketStatus } from '@prisma/client';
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
import { publishTicketCreated, publishTicketStatusUpdated } from '../src/services/rabbitmq.service';

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ADMIN_HW_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ADMIN_LIC_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const CAT_HW_ID = '11111111-1111-4111-8111-111111111111';
const CAT_LIC_ID = '22222222-2222-4222-8222-222222222222';
const TICKET_HW_ID = '33333333-3333-4333-8333-333333333333';
const COMMENT_ID = '44444444-4444-4444-8444-444444444444';

function makeToken(id: string, email: string, role: Role): string {
  return jwt.sign({ sub: id, email, role }, env.JWT_SECRET, { expiresIn: '1h' });
}

describe('Tickets, Comments & Strict CBAC API', () => {
  const userToken = makeToken(USER_ID, 'user@helpdesk.local', Role.USER);
  const otherUserToken = makeToken(OTHER_USER_ID, 'other@helpdesk.local', Role.USER);
  const hwAdminToken = makeToken(ADMIN_HW_ID, 'admin.hw@helpdesk.local', Role.ADMIN);
  const licAdminToken = makeToken(ADMIN_LIC_ID, 'admin.lic@helpdesk.local', Role.ADMIN);

  describe('POST /api/tickets & GET /api/tickets', () => {
    it('returns 400 on invalid ticket payload', async () => {
      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Hi',
          description: 'Bad',
          priority: 'CRITICAL',
          categoryId: 'not-a-uuid',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
    });

    it('returns 400 when selected category does not exist', async () => {
      mockPrisma.category.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Monitor dead on desk',
          description: 'Primary workstation display has no power.',
          priority: TicketPriority.CRITICAL,
          categoryId: CAT_HW_ID,
        });

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Selected category does not exist' });
      expect(publishTicketCreated).not.toHaveBeenCalled();
    });

    it('creates ticket and publishes AMQP event on valid request', async () => {
      const createdAt = new Date('2026-01-03T10:00:00.000Z');
      mockPrisma.category.findUnique.mockResolvedValueOnce({ id: CAT_HW_ID });
      mockPrisma.ticket.create.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        title: 'Monitor dead on desk',
        description: 'Primary workstation display has no power.',
        status: TicketStatus.OPEN,
        priority: TicketPriority.CRITICAL,
        categoryId: CAT_HW_ID,
        authorId: USER_ID,
        assignedAdminId: null,
        createdAt,
        updatedAt: createdAt,
        category: { id: CAT_HW_ID, name: 'HARDWARE' },
        author: {
          id: USER_ID,
          email: 'user@helpdesk.local',
          fullName: 'Alex Employee',
          role: Role.USER,
        },
        assignedAdmin: null,
        _count: { comments: 0 },
      });

      const res = await request(app)
        .post('/api/tickets')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Monitor dead on desk',
          description: 'Primary workstation display has no power.',
          priority: TicketPriority.CRITICAL,
          categoryId: CAT_HW_ID,
        });

      expect(res.status).toBe(201);
      expect(res.body.ticket.id).toBe(TICKET_HW_ID);
      expect(publishTicketCreated).toHaveBeenCalledWith({
        ticketId: TICKET_HW_ID,
        title: 'Monitor dead on desk',
        description: 'Primary workstation display has no power.',
        priority: TicketPriority.CRITICAL,
        category: 'HARDWARE',
        authorName: 'Alex Employee',
        authorEmail: 'user@helpdesk.local',
        createdAt: createdAt.toISOString(),
      });
    });

    it('lists user tickets scoped strictly to authenticated authorId', async () => {
      mockPrisma.ticket.findMany.mockResolvedValueOnce([]);
      mockPrisma.ticket.count.mockResolvedValueOnce(0);

      const res = await request(app)
        .get('/api/tickets?page=1&limit=10')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(mockPrisma.ticket.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { AND: [{ authorId: USER_ID }] },
        }),
      );
    });
  });

  describe('GET /api/admin/tickets (Strict CBAC)', () => {
    it('rejects standard users with 403', async () => {
      const res = await request(app)
        .get('/api/admin/tickets')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: 'Insufficient permissions' });
    });

    it('returns empty list without querying tickets when admin has no certifications', async () => {
      mockPrisma.adminCertification.findMany.mockResolvedValueOnce([]);

      const res = await request(app)
        .get('/api/admin/tickets')
        .set('Authorization', `Bearer ${licAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.tickets).toEqual([]);
      expect(res.body.pagination.total).toBe(0);
      expect(mockPrisma.ticket.findMany).not.toHaveBeenCalled();
    });

    it('enforces certified category intersection in Prisma query', async () => {
      mockPrisma.adminCertification.findMany.mockResolvedValueOnce([{ categoryId: CAT_LIC_ID }]);
      mockPrisma.ticket.findMany.mockResolvedValueOnce([]);
      mockPrisma.ticket.count.mockResolvedValueOnce(0);

      const res = await request(app)
        .get(`/api/admin/tickets?categoryId=${CAT_HW_ID}`)
        .set('Authorization', `Bearer ${licAdminToken}`);

      expect(res.status).toBe(200);
      expect(mockPrisma.ticket.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [{ categoryId: { in: [CAT_LIC_ID] } }, { categoryId: CAT_HW_ID }],
          },
        }),
      );
    });
  });

  describe('GET /api/tickets/:id, PATCH /status & POST /comments', () => {
    const hwTicketRecord = {
      id: TICKET_HW_ID,
      title: 'Monitor dead on desk',
      description: 'No power.',
      status: TicketStatus.OPEN,
      priority: TicketPriority.CRITICAL,
      categoryId: CAT_HW_ID,
      authorId: USER_ID,
      assignedAdminId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: { id: CAT_HW_ID, name: 'HARDWARE' },
      author: {
        id: USER_ID,
        email: 'user@helpdesk.local',
        fullName: 'Alex Employee',
        role: Role.USER,
      },
      assignedAdmin: null,
      comments: [],
    };

    it('returns 400 on invalid UUID param and 404 when ticket does not exist', async () => {
      const badIdRes = await request(app)
        .get('/api/tickets/not-a-uuid')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badIdRes.status).toBe(400);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(null);
      const notFoundRes = await request(app)
        .get(`/api/tickets/${TICKET_HW_ID}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(notFoundRes.status).toBe(404);
    });

    it('allows ticket owner and blocks unrelated user on GET /api/tickets/:id', async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(hwTicketRecord);
      const ownerRes = await request(app)
        .get(`/api/tickets/${TICKET_HW_ID}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(ownerRes.status).toBe(200);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(hwTicketRecord);
      const otherRes = await request(app)
        .get(`/api/tickets/${TICKET_HW_ID}`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherRes.status).toBe(403);
    });

    it('blocks uncertified admin and allows certified admin on GET /api/tickets/:id', async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(hwTicketRecord);
      mockPrisma.adminCertification.findUnique.mockResolvedValueOnce(null);
      const deniedRes = await request(app)
        .get(`/api/tickets/${TICKET_HW_ID}`)
        .set('Authorization', `Bearer ${licAdminToken}`);
      expect(deniedRes.status).toBe(403);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce(hwTicketRecord);
      mockPrisma.adminCertification.findUnique.mockResolvedValueOnce({ categoryId: CAT_HW_ID });
      const allowedRes = await request(app)
        .get(`/api/tickets/${TICKET_HW_ID}`)
        .set('Authorization', `Bearer ${hwAdminToken}`);
      expect(allowedRes.status).toBe(200);
    });

    it('enforces role and certification on PATCH /api/tickets/:id/status', async () => {
      const userRes = await request(app)
        .patch(`/api/tickets/${TICKET_HW_ID}/status`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ status: TicketStatus.RESOLVED });
      expect(userRes.status).toBe(403);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        categoryId: CAT_HW_ID,
      });
      mockPrisma.adminCertification.findUnique.mockResolvedValueOnce(null);
      const uncertifiedRes = await request(app)
        .patch(`/api/tickets/${TICKET_HW_ID}/status`)
        .set('Authorization', `Bearer ${licAdminToken}`)
        .send({ status: TicketStatus.RESOLVED });
      expect(uncertifiedRes.status).toBe(403);
      expect(mockPrisma.ticket.update).not.toHaveBeenCalled();

      mockPrisma.ticket.findUnique.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        categoryId: CAT_HW_ID,
        status: TicketStatus.OPEN,
      });
      mockPrisma.adminCertification.findUnique.mockResolvedValueOnce({ categoryId: CAT_HW_ID });
      mockPrisma.ticket.update.mockResolvedValueOnce({
        ...hwTicketRecord,
        status: TicketStatus.RESOLVED,
        assignedAdminId: ADMIN_HW_ID,
        assignedAdmin: {
          id: ADMIN_HW_ID,
          email: 'admin.hw@helpdesk.local',
          fullName: 'Jordan Hardware Admin',
          role: Role.ADMIN,
        },
      });
      const certifiedRes = await request(app)
        .patch(`/api/tickets/${TICKET_HW_ID}/status`)
        .set('Authorization', `Bearer ${hwAdminToken}`)
        .send({ status: TicketStatus.RESOLVED });
      expect(certifiedRes.status).toBe(200);
      expect(certifiedRes.body.ticket.status).toBe(TicketStatus.RESOLVED);
      expect(publishTicketStatusUpdated).toHaveBeenCalledTimes(1);
      expect(mockPrisma.ticket.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: TICKET_HW_ID },
          data: { status: TicketStatus.RESOLVED, assignedAdminId: ADMIN_HW_ID },
        }),
      );
    });

    it('enforces CBAC on POST /api/tickets/:id/comments', async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        authorId: USER_ID,
        categoryId: CAT_HW_ID,
      });
      mockPrisma.adminCertification.findUnique.mockResolvedValueOnce(null);

      const deniedRes = await request(app)
        .post(`/api/tickets/${TICKET_HW_ID}/comments`)
        .set('Authorization', `Bearer ${licAdminToken}`)
        .send({ content: 'Should be blocked' });
      expect(deniedRes.status).toBe(403);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        authorId: USER_ID,
        categoryId: CAT_HW_ID,
      });
      mockPrisma.adminCertification.findUnique.mockResolvedValueOnce({ categoryId: CAT_HW_ID });
      mockPrisma.comment.create.mockResolvedValueOnce({
        id: COMMENT_ID,
        content: 'Replaced power supply.',
        ticketId: TICKET_HW_ID,
        authorId: ADMIN_HW_ID,
        createdAt: new Date(),
        author: {
          id: ADMIN_HW_ID,
          email: 'admin.hw@helpdesk.local',
          fullName: 'Jordan Hardware Admin',
          role: Role.ADMIN,
        },
      });

      const allowedRes = await request(app)
        .post(`/api/tickets/${TICKET_HW_ID}/comments`)
        .set('Authorization', `Bearer ${hwAdminToken}`)
        .send({ content: 'Replaced power supply.' });
      expect(allowedRes.status).toBe(201);
      expect(allowedRes.body.comment.id).toBe(COMMENT_ID);
    });
  });

  describe('GET /api/admin/analytics', () => {
    it('rejects non-admin users with 403 and returns scoped analytics for certified admin', async () => {
      const userRes = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${userToken}`);
      expect(userRes.status).toBe(403);

      const certifiedAt = new Date('2026-01-01T00:00:00.000Z');
      mockPrisma.adminCertification.findMany.mockResolvedValueOnce([
        {
          certifiedAt,
          category: { id: CAT_HW_ID, name: 'HARDWARE' },
        },
      ]);
      mockPrisma.ticket.count.mockResolvedValueOnce(3);
      mockPrisma.ticket.groupBy
        .mockResolvedValueOnce([{ categoryId: CAT_HW_ID, _count: { _all: 3 } }])
        .mockResolvedValueOnce([
          { priority: TicketPriority.CRITICAL, _count: { _all: 2 } },
          { priority: TicketPriority.LOW, _count: { _all: 1 } },
        ])
        .mockResolvedValueOnce([
          { status: TicketStatus.OPEN, _count: { _all: 1 } },
          { status: TicketStatus.RESOLVED, _count: { _all: 2 } },
        ]);

      const adminRes = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${hwAdminToken}`);

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.totalTickets).toBe(3);
      expect(adminRes.body.byCategory).toEqual([
        { categoryId: CAT_HW_ID, categoryName: 'HARDWARE', count: 3 },
      ]);
      expect(adminRes.body.byPriority).toEqual([
        { priority: TicketPriority.LOW, count: 1 },
        { priority: TicketPriority.MEDIUM, count: 0 },
        { priority: TicketPriority.CRITICAL, count: 2 },
      ]);
      expect(adminRes.body.byStatus).toEqual([
        { status: TicketStatus.OPEN, count: 1 },
        { status: TicketStatus.IN_PROGRESS, count: 0 },
        { status: TicketStatus.RESOLVED, count: 2 },
      ]);
    });
  });

  describe('PATCH /api/internal/tickets/:id/status', () => {
    it('rejects requests without a valid x-internal-api-key', async () => {
      const missingRes = await request(app)
        .patch(`/api/internal/tickets/${TICKET_HW_ID}/status`)
        .send({ status: TicketStatus.IN_PROGRESS });
      expect(missingRes.status).toBe(401);

      const wrongRes = await request(app)
        .patch(`/api/internal/tickets/${TICKET_HW_ID}/status`)
        .set('x-internal-api-key', 'wrong-key')
        .send({ status: TicketStatus.IN_PROGRESS });
      expect(wrongRes.status).toBe(401);
    });

    it('enforces category isolation and updates status on valid internal sync', async () => {
      mockPrisma.ticket.findUnique.mockResolvedValueOnce(null);
      const notFoundRes = await request(app)
        .patch(`/api/internal/tickets/${TICKET_HW_ID}/status`)
        .set('x-internal-api-key', env.INTERNAL_API_KEY)
        .send({ status: TicketStatus.IN_PROGRESS, expectedCategory: 'HARDWARE' });
      expect(notFoundRes.status).toBe(404);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        category: { name: 'HARDWARE' },
      });
      const mismatchRes = await request(app)
        .patch(`/api/internal/tickets/${TICKET_HW_ID}/status`)
        .set('x-internal-api-key', env.INTERNAL_API_KEY)
        .send({ status: TicketStatus.IN_PROGRESS, expectedCategory: 'LICENSES' });
      expect(mismatchRes.status).toBe(403);

      mockPrisma.ticket.findUnique.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        category: { name: 'HARDWARE' },
      });
      mockPrisma.ticket.update.mockResolvedValueOnce({
        id: TICKET_HW_ID,
        title: 'Monitor dead on desk',
        description: 'No power.',
        status: TicketStatus.IN_PROGRESS,
        priority: TicketPriority.CRITICAL,
        categoryId: CAT_HW_ID,
        authorId: USER_ID,
        assignedAdminId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        category: { id: CAT_HW_ID, name: 'HARDWARE' },
        author: {
          id: USER_ID,
          email: 'user@helpdesk.local',
          fullName: 'Alex Employee',
          role: Role.USER,
        },
        assignedAdmin: null,
      });
      const okRes = await request(app)
        .patch(`/api/internal/tickets/${TICKET_HW_ID}/status`)
        .set('x-internal-api-key', env.INTERNAL_API_KEY)
        .send({ status: TicketStatus.IN_PROGRESS, expectedCategory: 'HARDWARE' });
      expect(okRes.status).toBe(200);
      expect(okRes.body.ticket.status).toBe(TicketStatus.IN_PROGRESS);
      expect(publishTicketStatusUpdated).not.toHaveBeenCalled();
    });
  });
});
