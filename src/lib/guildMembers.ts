import type { Collection, Guild, GuildMember } from 'discord.js';

const FETCH_COOLDOWN_MS = 60_000;

const inFlight = new Map<string, Promise<Collection<string, GuildMember>>>();
const lastFetchedAt = new Map<string, number>();

// WHY: Discord rate-limits concurrent/back-to-back opcode 8 (REQUEST_GUILD_MEMBERS) calls
export function fetchAllGuildMembers(
  guild: Guild
): Promise<Collection<string, GuildMember>> {
  const existing = inFlight.get(guild.id);
  if (existing) return existing;

  const last = lastFetchedAt.get(guild.id);
  if (last !== undefined && Date.now() - last < FETCH_COOLDOWN_MS) {
    return Promise.resolve(guild.members.cache);
  }

  const promise = guild.members
    .fetch()
    .then((members) => {
      lastFetchedAt.set(guild.id, Date.now());
      return members;
    })
    .finally(() => {
      inFlight.delete(guild.id);
    });

  inFlight.set(guild.id, promise);
  return promise;
}
