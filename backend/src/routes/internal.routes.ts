import { Router } from 'express';
import { updateTicketStatusInternalHandler } from '../controllers/ticket.controller';
import { requireInternalApiKey } from '../middleware/internal.middleware';

export const internalRouter = Router();

internalRouter.use(requireInternalApiKey);

internalRouter.patch('/tickets/:id/status', updateTicketStatusInternalHandler);
