// A database in memory with the same calls as Cloudflare's, for the checks and for npm start.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function memory() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync('counter/schema.sql', 'utf8'));
  const DB = {
    prepare(sql) {
      const q = db.prepare(sql);
      let values = [];
      return {
        bind(...v) {
          values = v;
          return this;
        },
        run: async () => q.run(...values),
        first: async () => q.get(...values) ?? null,
        all: async () => ({ results: q.all(...values) }),
      };
    },
  };
  return { db, DB };
}
