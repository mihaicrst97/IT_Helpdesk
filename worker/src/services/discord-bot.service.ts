import fs from 'fs';
import axios from 'axios';
import {
  AttachmentBuilder,
  ButtonInteraction,
  Client,
  Events,
  GatewayIntentBits,
} from 'discord.js';
import { env } from '../config/env';
import {
  BANNER_FILENAME,
  BANNER_PATH,
  buildStatusActionRow,
  buildTicketEmbedJson,
  TicketCardInput,
} from './embed.builder';

interface InternalUpdatedTicket {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
  };
  author: {
    fullName: string;
    email: string;
  };
}

let client: Client | null = null;
let ready = false;

const BUTTON_ID_PATTERN = /^ticket_status:(OPEN|IN_PROGRESS|RESOLVED):([0-9a-f-]{36})$/i;

function getChannelIdForCategory(category: string): string {
  switch (category.toUpperCase()) {
    case 'HARDWARE':
      return env.DISCORD_CHANNEL_HW.trim();
    case 'SOFTWARE':
      return env.DISCORD_CHANNEL_SW.trim();
    case 'LICENSES':
      return env.DISCORD_CHANNEL_LIC.trim();
    case 'NETWORK':
      return env.DISCORD_CHANNEL_NET.trim();
    default:
      return '';
  }
}

function getCategoryByChannelId(channelId: string): string | undefined {
  const entries: Array<[string, string]> = [
    [env.DISCORD_CHANNEL_HW.trim(), 'HARDWARE'],
    [env.DISCORD_CHANNEL_SW.trim(), 'SOFTWARE'],
    [env.DISCORD_CHANNEL_LIC.trim(), 'LICENSES'],
    [env.DISCORD_CHANNEL_NET.trim(), 'NETWORK'],
  ];
  for (const [configuredId, category] of entries) {
    if (configuredId && configuredId === channelId) {
      return category;
    }
  }
  return undefined;
}

function getChannelLabel(category: string): string {
  switch (category.toUpperCase()) {
    case 'HARDWARE':
      return '#hw-support';
    case 'SOFTWARE':
      return '#sw-support';
    case 'LICENSES':
      return '#licensing';
    case 'NETWORK':
      return '#net-support';
    default:
      return '#it-support';
  }
}

function extractAxiosError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: unknown } | undefined;
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error;
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unexpected error';
}

async function handleStatusButton(interaction: ButtonInteraction): Promise<void> {
  const match = BUTTON_ID_PATTERN.exec(interaction.customId);
  if (!match) {
    return;
  }

  const targetStatus = match[1].toUpperCase();
  const ticketId = match[2];
  const expectedCategory = getCategoryByChannelId(interaction.channelId);

  try {
    await interaction.deferUpdate();

    const response = await axios.patch<{ ticket: InternalUpdatedTicket }>(
      `${env.BACKEND_INTERNAL_URL.replace(/\/$/, '')}/api/internal/tickets/${ticketId}/status`,
      {
        status: targetStatus,
        ...(expectedCategory ? { expectedCategory } : {}),
      },
      {
        headers: {
          'x-internal-api-key': env.INTERNAL_API_KEY,
        },
        timeout: 10000,
      },
    );

    const updated = response.data.ticket;
    const hasBanner = fs.existsSync(BANNER_PATH);
    const updatedEmbed = buildTicketEmbedJson({
      ticketId: updated.id,
      title: updated.title,
      description: updated.description,
      priority: updated.priority,
      status: updated.status,
      category: updated.category.name,
      authorName: updated.author.fullName,
      authorEmail: updated.author.email,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      channelName: getChannelLabel(updated.category.name),
      handlerNote: `Discord: ${interaction.user.username}`,
      footerNote: `Status updated via Discord by ${interaction.user.username}`,
      includeBanner: hasBanner,
    });
    const updatedRow = buildStatusActionRow(updated.id, updated.status);

    await interaction.editReply({
      embeds: [updatedEmbed],
      components: [updatedRow],
    });
  } catch (error: unknown) {
    const reason = extractAxiosError(error);
    console.error(`Discord status button failed for ticket ${ticketId}: ${reason}`);
    try {
      await interaction.followUp({
        content: `Could not update ticket status: ${reason}`,
        ephemeral: true,
      });
    } catch (followUpError: unknown) {
      console.error('Failed to send Discord error follow-up:', followUpError);
    }
  }
}

export async function startDiscordBot(): Promise<void> {
  const token = env.DISCORD_BOT_TOKEN.trim();
  if (!token) {
    console.log('DISCORD_BOT_TOKEN is not set; running in webhook notification mode');
    return;
  }

  const botClient = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  botClient.once(Events.ClientReady, (readyClient) => {
    ready = true;
    console.log(`Discord interactive bot connected as ${readyClient.user.tag}`);
  });

  botClient.on(Events.InteractionCreate, (interaction) => {
    if (!interaction.isButton()) {
      return;
    }
    void handleStatusButton(interaction);
  });

  botClient.on('error', (error: unknown) => {
    console.error('Discord bot client error:', error);
  });

  client = botClient;

  try {
    await botClient.login(token);
  } catch (error: unknown) {
    ready = false;
    client = null;
    console.error('Failed to authenticate Discord bot; falling back to webhooks:', error);
  }
}

export async function stopDiscordBot(): Promise<void> {
  ready = false;
  if (client) {
    const activeClient = client;
    client = null;
    await activeClient.destroy();
  }
}

export async function sendBotTicketCard(
  category: string,
  input: TicketCardInput,
): Promise<boolean> {
  const channelId = getChannelIdForCategory(category);
  if (!client || !ready || !channelId) {
    return false;
  }

  const fetchedChannel = await client.channels.fetch(channelId);
  if (!fetchedChannel || !fetchedChannel.isTextBased() || !('send' in fetchedChannel)) {
    throw new Error(`Configured Discord channel ${channelId} is not a sendable text channel`);
  }

  const hasBanner = fs.existsSync(BANNER_PATH);
  const embed = buildTicketEmbedJson({ ...input, includeBanner: hasBanner });
  const actionRow = buildStatusActionRow(input.ticketId, input.status);
  const files = hasBanner
    ? [new AttachmentBuilder(BANNER_PATH, { name: BANNER_FILENAME })]
    : undefined;

  await fetchedChannel.send({
    embeds: [embed],
    components: [actionRow],
    files,
  });

  return true;
}
