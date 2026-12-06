import path from 'path';
import { ActionRowBuilder, APIEmbed, ButtonBuilder, ButtonStyle } from 'discord.js';
import { env } from '../config/env';

export const BANNER_FILENAME = 'ticket-center-banner.jpg';
export const BANNER_PATH = path.resolve(__dirname, '../../assets', BANNER_FILENAME);

export interface TicketCardInput {
  ticketId: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  category: string;
  authorName?: string;
  authorEmail: string;
  createdAt?: string;
  updatedAt?: string;
  channelName: string;
  handlerNote?: string;
  footerNote?: string;
  includeBanner?: boolean;
}

function truncateText(value: string, maxLength = 280): string {
  const normalized = value.trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 3).trimEnd()}...`;
}

function getBlueThemeColor(status: string, priority: string): number {
  switch (status.toUpperCase()) {
    case 'RESOLVED':
      return 0x0d9488;
    case 'IN_PROGRESS':
      return 0x0284c7;
    default:
      switch (priority.toUpperCase()) {
        case 'CRITICAL':
          return 0x4338ca;
        case 'MEDIUM':
          return 0x3b82f6;
        default:
          return 0x38bdf8;
      }
  }
}

function formatSlaTarget(priority: string, status: string, createdAt?: string): string {
  if (status.toUpperCase() === 'RESOLVED') {
    return 'Completed';
  }

  const baseMs = createdAt ? Date.parse(createdAt) : Date.now();
  const validBaseMs = Number.isNaN(baseMs) ? Date.now() : baseMs;

  let slaHours = 24;
  switch (priority.toUpperCase()) {
    case 'CRITICAL':
      slaHours = 1;
      break;
    case 'MEDIUM':
      slaHours = 8;
      break;
  }

  const targetUnix = Math.floor((validBaseMs + slaHours * 3600 * 1000) / 1000);
  return `<t:${targetUnix}:R>`;
}

function formatStatusLabel(status: string): string {
  switch (status.toUpperCase()) {
    case 'IN_PROGRESS':
      return '`IN PROGRESS`';
    case 'RESOLVED':
      return '`RESOLVED`';
    default:
      return '`OPEN`';
  }
}

export function buildTicketEmbedJson(input: TicketCardInput): APIEmbed {
  const baseAppUrl = env.APP_URL.replace(/\/$/, '');
  const ticketUrl = `${baseAppUrl}/tickets/${input.ticketId}`;
  const quickLinks = `[Open Ticket](${ticketUrl}) | [Admin Board](${baseAppUrl}/admin) | [Analytics](${baseAppUrl}/analytics)`;

  const descriptionParts: string[] = [];
  if (input.description && input.description.trim().length > 0) {
    const quoted = truncateText(input.description)
      .split(/\r?\n/)
      .map((line) => `> ${line}`)
      .join('\n');
    descriptionParts.push(quoted);
  }
  descriptionParts.push(quickLinks);

  const reporterLabel = input.authorName
    ? `${input.authorName} (${input.authorEmail})`
    : input.authorEmail;

  const fields = [
    { name: 'Category', value: `\`${input.category.toUpperCase()}\``, inline: true },
    { name: 'Priority', value: `\`${input.priority.toUpperCase()}\``, inline: true },
    { name: 'Status', value: formatStatusLabel(input.status), inline: true },
    { name: 'Reporter', value: reporterLabel, inline: true },
    {
      name: 'SLA Target',
      value: formatSlaTarget(input.priority, input.status, input.createdAt),
      inline: true,
    },
    {
      name: input.handlerNote ? 'Handled By' : 'Support Channel',
      value: input.handlerNote ?? input.channelName,
      inline: true,
    },
    { name: 'Ticket Reference', value: `\`${input.ticketId}\``, inline: false },
  ];

  const embed: APIEmbed = {
    author: {
      name: 'IT HELPDESK  |  TICKET CENTER',
    },
    title: `[${input.priority.toUpperCase()}] ${input.title}`,
    url: ticketUrl,
    description: descriptionParts.join('\n\n'),
    color: getBlueThemeColor(input.status, input.priority),
    fields,
    footer: {
      text: input.footerNote ?? `Routed via RabbitMQ (${env.RABBITMQ_EXCHANGE})`,
    },
    timestamp: input.updatedAt ?? input.createdAt ?? new Date().toISOString(),
  };

  if (input.includeBanner !== false) {
    embed.image = { url: `attachment://${BANNER_FILENAME}` };
  }

  return embed;
}

export function buildStatusActionRow(
  ticketId: string,
  currentStatus: string,
): ActionRowBuilder<ButtonBuilder> {
  const normalized = currentStatus.toUpperCase();

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket_status:IN_PROGRESS:${ticketId}`)
      .setLabel('In Progress')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(normalized === 'IN_PROGRESS'),
    new ButtonBuilder()
      .setCustomId(`ticket_status:RESOLVED:${ticketId}`)
      .setLabel('Resolve')
      .setStyle(ButtonStyle.Success)
      .setDisabled(normalized === 'RESOLVED'),
    new ButtonBuilder()
      .setCustomId(`ticket_status:OPEN:${ticketId}`)
      .setLabel('Reopen')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(normalized === 'OPEN'),
  );
}
