import type { SQL } from 'bun';
import { readdir } from 'node:fs/promises';
import { database } from './db';

export async function migrate(db: SQL) {
  const dir = import.meta.dir + '/migrations';
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  await db.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(8274411)`;
    await tx`CREATE TABLE IF NOT EXISTS game_migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())`;
    for (const name of files) {
      if ((await tx`SELECT 1 FROM game_migrations WHERE name=${name}`).length) continue;
      await tx.unsafe(await Bun.file(dir + '/' + name).text()).simple();
      await tx`INSERT INTO game_migrations(name) VALUES (${name})`;
    }
  });
}
if (import.meta.main) {
  const db = database();
  try {
    await migrate(db);
    console.log('Game schema ready');
  } finally {
    await db.close();
  }
}
