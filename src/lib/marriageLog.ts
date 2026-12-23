import { EmbedBuilder, type Client } from 'discord.js';
import { config } from '../config.js';

export type MarriageLogEvent =
  | { type: 'married'; user1Id: string; user2Id: string; marriedAt: number }
  | { type: 'divorced'; initiatorId: string; partnerId: string; divorcedAt?: number };

export async function logMarriageEvent(
  client: Client,
  event: MarriageLogEvent,
  channelId = config.marriageLogChannelId
): Promise<void> {
  if (!channelId) return;

  try {
    const channel =
      client.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId));
    if (!channel || !channel.isSendable()) {
      console.warn(`[marriageLog] Канал ${channelId} не найден или недоступен для отправки.`);
      return;
    }

    const embed =
      event.type === 'married'
        ? new EmbedBuilder()
            .setColor(0xff7fa5)
            .setTitle('💖 Заключён брак')
            .setDescription(`<@${event.user1Id}> и <@${event.user2Id}> заключили брак.`)
            .setTimestamp(event.marriedAt)
        : new EmbedBuilder()
            .setColor(0x888888)
            .setTitle('💔 Брак расторгнут')
            .setDescription(`<@${event.initiatorId}> расторг брак с <@${event.partnerId}>.`)
            .setTimestamp(event.divorcedAt ?? Date.now());
    embed.setFooter({ text: 'Браки' });

    // WHY: render user mentions in logs without pinging members
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch (err) {
    console.error(`[marriageLog] Не удалось отправить лог в канал ${channelId}:`, err);
  }
}

export type MarriageRoleReason =
  | 'married'
  | 'divorced'
  | 'startup_sync'
  | 'member_join'
  | 'manual_change';

export interface MarriageRoleLogEvent {
  action: 'granted' | 'revoked';
  userId: string;
  roleId: string;
  reason: MarriageRoleReason;
  timestamp?: number;
}

const REASON_LABELS: Record<MarriageRoleReason, string> = {
  married: 'Заключён брак',
  divorced: 'Брак расторгнут',
  startup_sync: 'Синхронизация при запуске',
  member_join: 'Возврат на сервер',
  manual_change: 'Ручное изменение роли',
};

export async function logMarriageRoleEvent(
  client: Client,
  event: MarriageRoleLogEvent,
  channelId = config.marriageRoleLogChannelId
): Promise<void> {
  if (!channelId) return;

  try {
    const channel =
      client.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId));
    if (!channel || !channel.isSendable()) {
      console.warn(`[marriageLog] Канал ${channelId} не найден или недоступен для отправки.`);
      return;
    }

    const embed =
      event.action === 'granted'
        ? new EmbedBuilder()
            .setColor(0xff7fa5)
            .setTitle('💍 Выдана брачная роль')
            .setDescription(
              `Пользователю <@${event.userId}> выдана роль <@&${event.roleId}>.\nПричина: ${REASON_LABELS[event.reason]}.`
            )
        : new EmbedBuilder()
            .setColor(0x888888)
            .setTitle('💔 Снята брачная роль')
            .setDescription(
              `У пользователя <@${event.userId}> снята роль <@&${event.roleId}>.\nПричина: ${REASON_LABELS[event.reason]}.`
            );
    embed.setFooter({ text: 'Брачные роли' }).setTimestamp(event.timestamp ?? Date.now());

    // WHY: render user and role mentions in logs without pinging anyone
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch (err) {
    console.error(`[marriageLog] Не удалось отправить лог роли в канал ${channelId}:`, err);
  }
}
