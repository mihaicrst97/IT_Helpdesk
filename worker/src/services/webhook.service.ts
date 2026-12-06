import fs from 'fs';
import axios from 'axios';
import { z } from 'zod';
import { env } from '../config/env';
import { sendBotTicketCard } from './discord-bot.service';
import {
  BANNER_FILENAME,
  BANNER_PATH,
  buildTicketEmbedJson,
  TicketCardInput,
} from './embed.builder';

export const ticketCreatedEventSchema = z.object({
  ticketId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.string().min(1),
  category: z.string().min(1),
  authorName: z.string().optional(),
  authorEmail: z.string().email(),
  createdAt: z.string().optional(),
});

export const ticketStatusUpdatedEventSchema = z.object({
  ticketId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.string().min(1),
  status: z.string().min(1),
  previousStatus: z.string().min(1),
  category: z.string().min(1),
  authorName: z.string().optional(),
  authorEmail: z.string().email(),
  updatedByName: z.string().min(1),
  updatedByEmail: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type TicketCreatedEvent = z.infer<typeof ticketCreatedEventSchema>;
export type TicketStatusUpdatedEvent = z.infer<typeof ticketStatusUpdatedEventSchema>;

interface WebhookTarget {
  envKey: string;
  url: string;
  channelName: string;
}

function getWebhookTarget(category: string): WebhookTarget | null {
  switch (category.toUpperCase()) {
    case 'HARDWARE':
      return {
        envKey: 'DISCORD_WEBHOOK_HW',
        url: env.DISCORD_WEBHOOK_HW.trim(),
        channelName: '#hw-support',
      };
    case 'SOFTWARE':
      return {
        envKey: 'DISCORD_WEBHOOK_SW',
        url: env.DISCORD_WEBHOOK_SW.trim(),
        channelName: '#sw-support',
      };
    case 'LICENSES':
      return {
        envKey: 'DISCORD_WEBHOOK_LIC',
        url: env.DISCORD_WEBHOOK_LIC.trim(),
        channelName: '#licensing',
      };
    case 'NETWORK':
      return {
        envKey: 'DISCORD_WEBHOOK_NET',
        url: env.DISCORD_WEBHOOK_NET.trim(),
        channelName: '#net-support',
      };
    default:
      return null;
  }
}

async function sendWebhookCard(target: WebhookTarget, cardInput: TicketCardInput): Promise<void> {
  const hasBanner = fs.existsSync(BANNER_PATH);
  const embed = buildTicketEmbedJson({ ...cardInput, includeBanner: hasBanner });
  const payloadJson = JSON.stringify({
    username: 'IT Helpdesk',
    embeds: [embed],
  });

  if (hasBanner) {
    const fileBuffer = await fs.promises.readFile(BANNER_PATH);
    const formData = new FormData();
    formData.append('payload_json', payloadJson);
    formData.append('files[0]', new Blob([fileBuffer], { type: 'image/jpeg' }), BANNER_FILENAME);

    const response = await axios.post(target.url, formData, { timeout: 10000 });
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`Discord webhook responded with unexpected status ${response.status}`);
    }
    return;
  }

  const response = await axios.post(
    target.url,
    { username: 'IT Helpdesk', embeds: [embed] },
    { timeout: 10000 },
  );
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Discord webhook responded with unexpected status ${response.status}`);
  }
}

async function dispatchCard(category: string, ticketId: string, cardInput: TicketCardInput) {
  const sentViaBot = await sendBotTicketCard(category, cardInput);
  if (sentViaBot) {
    return 'sent-bot' as const;
  }

  const target = getWebhookTarget(category);
  if (!target) {
    console.warn(`No webhook mapping exists for category ${category}; skipping ticket ${ticketId}`);
    return 'skipped' as const;
  }

  if (!target.url) {
    console.log(
      `Webhook ${target.envKey} is not configured; skipped Discord dispatch for ticket ${ticketId} (${category} -> ${target.channelName})`,
    );
    return 'skipped' as const;
  }

  await sendWebhookCard(target, cardInput);
  return 'sent-webhook' as const;
}

export async function dispatchTicketCreated(
  event: TicketCreatedEvent,
): Promise<'sent-bot' | 'sent-webhook' | 'skipped'> {
  const target = getWebhookTarget(event.category);
  const channelName = target?.channelName ?? '#it-support';

  return dispatchCard(event.category, event.ticketId, {
    ticketId: event.ticketId,
    title: event.title,
    description: event.description,
    priority: event.priority,
    status: 'OPEN',
    category: event.category,
    authorName: event.authorName,
    authorEmail: event.authorEmail,
    createdAt: event.createdAt,
    channelName,
  });
}

export async function dispatchTicketStatusUpdated(
  event: TicketStatusUpdatedEvent,
): Promise<'sent-bot' | 'sent-webhook' | 'skipped'> {
  const target = getWebhookTarget(event.category);
  const channelName = target?.channelName ?? '#it-support';

  return dispatchCard(event.category, event.ticketId, {
    ticketId: event.ticketId,
    title: event.title,
    description: event.description,
    priority: event.priority,
    status: event.status,
    category: event.category,
    authorName: event.authorName,
    authorEmail: event.authorEmail,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
    channelName,
    handlerNote: `${event.updatedByName} (${event.previousStatus} -> ${event.status})`,
    footerNote: `Status updated in Web App by ${event.updatedByName}`,
  });
}
