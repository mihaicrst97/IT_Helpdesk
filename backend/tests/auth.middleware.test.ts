import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { requireAuth, requireRole } from '../src/middleware/auth.middleware';
import { AppError } from '../src/types/errors';

const VALID_USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('Auth Middleware', () => {
  const mockRes = {} as Response;

  describe('requireAuth', () => {
    it('forwards 401 AppError when Authorization header is missing', () => {
      const req = { headers: {} } as Partial<Request> as Request;
      const next = jest.fn();

      requireAuth(req, mockRes, next as NextFunction);

      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(401);
    });

    it('forwards 401 AppError when token is invalid', () => {
      const req = {
        headers: { authorization: 'Bearer invalid.jwt.token' },
      } as Partial<Request> as Request;
      const next = jest.fn();

      requireAuth(req, mockRes, next as NextFunction);

      expect(next).toHaveBeenCalledTimes(1);
      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(401);
    });

    it('attaches authenticated user and calls next() when JWT is valid', () => {
      const token = jwt.sign(
        { sub: VALID_USER_ID, email: 'user@helpdesk.local', role: Role.USER },
        env.JWT_SECRET,
        { expiresIn: '1h' },
      );
      const req = {
        headers: { authorization: `Bearer ${token}` },
      } as Partial<Request> as Request;
      const next = jest.fn();

      requireAuth(req, mockRes, next as NextFunction);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toEqual({
        id: VALID_USER_ID,
        email: 'user@helpdesk.local',
        role: Role.USER,
      });
    });
  });

  describe('requireRole', () => {
    const adminOnly = requireRole(Role.ADMIN);

    it('forwards 401 when req.user is missing', () => {
      const req = {} as Partial<Request> as Request;
      const next = jest.fn();

      adminOnly(req, mockRes, next as NextFunction);

      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(401);
    });

    it('forwards 403 when user role does not match allowed roles', () => {
      const req = {
        user: { id: VALID_USER_ID, email: 'user@helpdesk.local', role: Role.USER },
      } as Partial<Request> as Request;
      const next = jest.fn();

      adminOnly(req, mockRes, next as NextFunction);

      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).statusCode).toBe(403);
    });

    it('calls next() when user holds an allowed role', () => {
      const req = {
        user: { id: VALID_USER_ID, email: 'admin@helpdesk.local', role: Role.ADMIN },
      } as Partial<Request> as Request;
      const next = jest.fn();

      adminOnly(req, mockRes, next as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
