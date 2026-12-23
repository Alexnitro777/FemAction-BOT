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

export interface MarriageRoleLogEvent {
  action: 'granted' | 'revoked';
  userId: string;
  roleId: string;
  username?: string;
  avatarURL?: string;
  timestamp?: number;
}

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
              `Няшке <@${event.userId}> выдана роль <@&${event.roleId}>.`
            )
        : new EmbedBuilder()
            .setColor(0x888888)
            .setTitle('💔 Снята брачная роль')
            .setDescription(
              `У няшки <@${event.userId}> снята роль <@&${event.roleId}>.`
            );
    let authorName = event.username;
    let authorIcon = event.avatarURL;
    if (!authorName) {
      const user =
        client.users.cache.get(event.userId) ??
        (await client.users.fetch(event.userId).catch(() => null));
      if (user) {
        authorName = user.username;
        authorIcon = user.displayAvatarURL();
      }
    }
    if (authorName) {
      embed.setAuthor({ name: authorName, iconURL: authorIcon });
    }
    embed.setFooter({ text: `ID: ${event.userId}` }).setTimestamp(event.timestamp ?? Date.now());

    await channel.send({
      content: `<@${event.userId}>`,
      embeds: [embed],
      allowedMentions: { users: [event.userId] },
    });
  } catch (err) {
    console.error(`[marriageLog] Не удалось отправить лог роли в канал ${channelId}:`, err);
  }
}
