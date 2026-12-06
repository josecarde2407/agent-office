import { resolve } from 'node:path';
import { defaultDatabasePath } from '../../../packages/persistence/src/database.mjs';

export function readConfig(env = process.env) {
  const host = env.AO_API_HOST ?? '127.0.0.1';
  if (host !== '127.0.0.1' && host !== '::1') throw new Error('AO_API_HOST must be a loopback address (127.0.0.1 or ::1)');
  const rawPort = env.AO_API_PORT ?? '3001';
  if (!/^\d{1,5}$/.test(rawPort) || Number(rawPort) < 1 || Number(rawPort) > 65535) throw new Error('AO_API_PORT must be an integer from 1 to 65535');
  const rawPath = env.AO_DATABASE_PATH ?? defaultDatabasePath;
  if (typeof rawPath !== 'string' || !rawPath.trim() || rawPath.includes('\0')) throw new Error('AO_DATABASE_PATH must be a non-empty file path');
  return Object.freeze({ host, port: Number(rawPort), databasePath: rawPath === ':memory:' ? rawPath : resolve(rawPath) });
}
