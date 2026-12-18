import { SQL } from 'bun';
export function database(url = process.env.DATABASE_URL) {
  if (!url?.match(/^postgres(ql)?:\/\//)) throw Error('Set DATABASE_URL in server/.env');
  return new SQL(url, { max: 8, connectionTimeout: 8, idleTimeout: 30 });
}
