import { createCache } from './cache';
import { database } from './db';
import { createApi } from './api';

const db = database();
const redis = createCache(process.env);
const server = Bun.serve({
  hostname: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 3000),
  maxRequestBodySize: 4096,
  fetch: createApi(db, redis),
});
console.log('Game API listening on', server.url.href);
