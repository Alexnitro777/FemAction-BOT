import {
  Events,
  type Client,
  type Guild,
  type GuildMember,
} from 'discord.js';
import { config } from '../config.js';
import { getGuildMarriages, getMarriage } from './marriageStore.js';
import { logMarriageRoleEvent } from './marriageLog.js';
import { fetchAllGuildMembers } from './guildMembers.js';

const missingRoleWarned = new Set<string>();

function inScope(guildId: string): boolean {
  return !config.guildId || guildId === config.guildId;
}

function describeRoleError(err: unknown): string {
  const e = err as { code?: number; message?: string };
  const base = `${e?.message ?? String(err)}${e?.code !== undefined ? ` (код ${e.code})` : ''}`;
  if (e?.code === 50013) {
    return `${base}. Проверь право «Управление ролями» и иерархию ролей бота`;
  }
  return base;
}

export async function syncMarriageRoleForMember(
  member: GuildMember,
  opts?: {
    roleId?: string;
    isMarried?: boolean;
    logFn?: typeof logMarriageRoleEvent;
  }
): Promise<'granted' | 'revoked' | 'noop'> {
  const roleId = opts?.roleId ?? config.marriageRoleId;
  if (!roleId || !inScope(member.guild.id) || member.user.bot) return 'noop';

  const shouldHave = opts?.isMarried ?? Boolean(getMarriage(member.guild.id, member.id));
  const hasRole = member.roles.cache.has(roleId);
  if (shouldHave === hasRole) return 'noop';

  const logFn = opts?.logFn ?? logMarriageRoleEvent;

  if (shouldHave && !hasRole) {
    if (!member.guild.roles.cache.has(roleId)) {
      const key = `${member.guild.id}:${roleId}`;
      if (!missingRoleWarned.has(key)) {
        missingRoleWarned.add(key);
        console.warn(
          `[marriageRoles] Роль ${roleId} не найдена на сервере ${member.guild.id} — пропускаю выдачу.`
        );
      }
      return 'noop';
    }

    try {
      await member.roles.add(roleId);
    } catch (err) {
      console.warn(
        `[marriageRoles] Не удалось выдать роль ${roleId} пользователю ${member.id}: ${describeRoleError(err)}.`
      );
      return 'noop';
    }

    await logFn(member.client, {
      action: 'granted',
      userId: member.id,
      roleId,
      username: member.user.username,
      avatarURL: member.displayAvatarURL(),
    });
    return 'granted';
  }

  try {
    await member.roles.remove(roleId);
  } catch (err) {
    console.warn(
      `[marriageRoles] Не удалось снять роль ${roleId} у пользователя ${member.id}: ${describeRoleError(err)}.`
    );
    return 'noop';
  }

  await logFn(member.client, {
    action: 'revoked',
    userId: member.id,
    roleId,
    username: member.user.username,
    avatarURL: member.displayAvatarURL(),
  });
  return 'revoked';
}

export async function syncMarriageRolesForUsers(
  guild: Guild,
  userIds: string[]
): Promise<void> {
  if (!config.marriageRoleId || !inScope(guild.id)) return;

  for (const userId of userIds) {
    const member =
      guild.members.cache.get(userId) ??
      (await guild.members.fetch(userId).catch(() => null));
    if (!member) continue;
    await syncMarriageRoleForMember(member);
  }
}

export async function syncAllMarriageRoles(client: Client): Promise<void> {
  const roleId = config.marriageRoleId;
  if (!roleId) return;

  const guilds = config.guildId
    ? [client.guilds.cache.get(config.guildId)].filter((g): g is Guild => Boolean(g))
    : [...client.guilds.cache.values()];

  for (const guild of guilds) {
    try {
      await fetchAllGuildMembers(guild);
    } catch (err) {
      console.warn(
        `[marriageRoles] Не удалось загрузить участников сервера ${guild.id}: ${(err as Error).message}.`
      );
    }

    const marriages = getGuildMarriages(guild.id);
    const marriedIds = new Set<string>();
    for (const m of marriages) {
      marriedIds.add(m.userA);
      marriedIds.add(m.userB);
    }

    const candidateIds = new Set<string>(marriedIds);
    const role = guild.roles.cache.get(roleId);
    if (role) {
      for (const id of role.members.keys()) {
        candidateIds.add(id);
      }
    }

    let granted = 0;
    let revoked = 0;
    for (const userId of candidateIds) {
      const member = guild.members.cache.get(userId);
      if (!member || member.user.bot) continue;

      const result = await syncMarriageRoleForMember(member, {
        isMarried: marriedIds.has(userId),
      });
      if (result === 'granted') granted++;
      else if (result === 'revoked') revoked++;
    }

    console.log(
      `[marriageRoles] Синхронизация при запуске (${guild.id}): выдано ${granted}, снято ${revoked}.`
    );
  }
}

export function registerMarriageRoleHandlers(client: Client): void {
  client.once(Events.ClientReady, () => {
    void syncAllMarriageRoles(client).catch((err) =>
      console.error('[marriageRoles] Ошибка синхронизации при запуске:', err)
    );
  });

  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      await syncMarriageRoleForMember(member);
    } catch (err) {
      console.error('[marriageRoles] Ошибка при входе участника:', err);
    }
  });

  client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    const roleId = config.marriageRoleId;
    if (!roleId || !inScope(newMember.guild.id) || newMember.user.bot) return;

    if (
      !oldMember.partial &&
      oldMember.roles.cache.has(roleId) === newMember.roles.cache.has(roleId)
    ) {
      return;
    }

    try {
      await syncMarriageRoleForMember(newMember);
    } catch (err) {
      console.error('[marriageRoles] Ошибка при изменении ролей участника:', err);
    }
  });
}
