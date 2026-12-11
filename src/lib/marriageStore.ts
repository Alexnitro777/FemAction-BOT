import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DB_PATH = resolve(process.cwd(), process.env.MARRIAGE_DB_PATH || 'data/marriages.db');

export interface MarriageRecord {
  guildId: string;
  userA: string;
  userB: string;
  marriedAt: number;
}

let db: DatabaseSync | null = null;

function getDb(): DatabaseSync {
  if (db) return db;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS marriages (
      guild_id TEXT NOT NULL,
      user_a TEXT NOT NULL,
      user_b TEXT NOT NULL,
      married_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_a)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_marriages_guild_user_b
      ON marriages (guild_id, user_b);
  `);
  return db;
}

export function getMarriage(guildId: string, userId: string): MarriageRecord | null {
  const row = getDb()
    .prepare(
      `SELECT guild_id, user_a, user_b, married_at
       FROM marriages
       WHERE guild_id = ? AND (user_a = ? OR user_b = ?)
       LIMIT 1`
    )
    .get(guildId, userId, userId) as
    | { guild_id: string; user_a: string; user_b: string; married_at: number }
    | undefined;

  if (!row) return null;
  return {
    guildId: row.guild_id,
    userA: row.user_a,
    userB: row.user_b,
    marriedAt: row.married_at,
  };
}

export function getPartnerId(record: MarriageRecord, userId: string): string {
  return record.userA === userId ? record.userB : record.userA;
}

export function getGuildMarriages(guildId: string): MarriageRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT guild_id, user_a, user_b, married_at
       FROM marriages
       WHERE guild_id = ?
       ORDER BY married_at ASC`
    )
    .all(guildId) as Array<{
    guild_id: string;
    user_a: string;
    user_b: string;
    married_at: number;
  }>;

  return rows.map((row) => ({
    guildId: row.guild_id,
    userA: row.user_a,
    userB: row.user_b,
    marriedAt: row.married_at,
  }));
}

export function createMarriage(
  guildId: string,
  user1: string,
  user2: string,
  marriedAt = Date.now()
): MarriageRecord {
  const [userA, userB] = user1 < user2 ? [user1, user2] : [user2, user1];
  getDb()
    .prepare(
      `INSERT INTO marriages (guild_id, user_a, user_b, married_at)
       VALUES (?, ?, ?, ?)`
    )
    .run(guildId, userA, userB, marriedAt);
  return { guildId, userA, userB, marriedAt };
}

export function deleteMarriage(guildId: string, user1: string, user2: string): boolean {
  const [userA, userB] = user1 < user2 ? [user1, user2] : [user2, user1];
  const result = getDb()
    .prepare(
      `DELETE FROM marriages
       WHERE guild_id = ? AND user_a = ? AND user_b = ?`
    )
    .run(guildId, userA, userB);
  return Number(result.changes) > 0;
}
