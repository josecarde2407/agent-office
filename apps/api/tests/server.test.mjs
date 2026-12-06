import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildServer } from '../src/server.mjs';
import { readConfig } from '../src/config.mjs';
import { openDatabase } from '../../../packages/persistence/src/database.mjs';

const env = { AO_DATABASE_PATH: ':memory:' };
function fixture(t, options = {}) {
  const result = buildServer({ env, ...options });
  t.after(() => result.app.close());
  return result;
}

test('validated local configuration', () => {
  const config = readConfig(env);
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 3001);
  assert.equal(config.databasePath, ':memory:');
  assert.equal(readConfig({ ...env, AO_API_HOST: '::1', AO_API_PORT: '4000' }).port, 4000);
  for (const host of ['0.0.0.0', '::', 'localhost', '192.168.0.1', '']) assert.throws(() => readConfig({ ...env, AO_API_HOST: host }));
  for (const port of ['0', '65536', 'abc', '3.5', '1e3', '']) assert.throws(() => readConfig({ ...env, AO_API_PORT: port }));
  assert.throws(() => readConfig({ AO_DATABASE_PATH: '' }));
});

test('health, readiness and info contracts', async t => {
  const { app } = fixture(t);
  const health = await app.inject({ method: 'GET', url: '/api/v1/health' });
  assert.equal(health.statusCode, 200);
  assert.deepEqual(health.json(), { status: 'ok' });
  assert.equal(health.headers['cache-control'], 'no-store');
  const ready = await app.inject({ method: 'GET', url: '/api/v1/ready' });
  assert.equal(ready.statusCode, 200);
  assert.deepEqual(ready.json(), { status: 'ok', database: 'ok', schemaVersion: 2 });
  const info = await app.inject({ method: 'GET', url: '/api/v1/info' });
  assert.equal(info.statusCode, 200);
  assert.deepEqual(info.json(), { name: 'Agent Office', version: '0.1.0', apiVersion: 'v1', mode: 'local' });
});

test('request validation and normalized missing routes', async t => {
  const { app } = fixture(t);
  const invalid = await app.inject({ method: 'GET', url: '/api/v1/health?unexpected=1' });
  assert.equal(invalid.statusCode, 400);
  assert.deepEqual(invalid.json(), { error: { code: 'BAD_REQUEST', message: 'Invalid request' } });
  const missing = await app.inject({ method: 'GET', url: '/api/v1/unknown' });
  assert.equal(missing.statusCode, 404);
  assert.deepEqual(missing.json(), { error: { code: 'NOT_FOUND', message: 'Route not found' } });
});

test('readiness fails closed and liveness remains available', async t => {
  let db;
  const { app } = fixture(t, { databaseFactory: path => (db = openDatabase(path)) });
  db.exec("UPDATE schema_migrations SET checksum = '" + '0'.repeat(64) + "'");
  const ready = await app.inject({ method: 'GET', url: '/api/v1/ready' });
  assert.equal(ready.statusCode, 503);
  assert.deepEqual(ready.json(), { error: { code: 'DATABASE_UNAVAILABLE', message: 'Database not ready' } });
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/health' })).statusCode, 200);
});

test('unexpected errors do not expose internal details', async t => {
  const { app } = fixture(t);
  app.get('/test-error', async () => { throw new Error('private database path'); });
  const response = await app.inject({ method: 'GET', url: '/test-error' });
  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.json(), { error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  assert.ok(!response.body.includes('private database path'));
});

test('server owns database lifecycle and refuses failed initialization', async () => {
  let db;
  const { app } = buildServer({ env, databaseFactory: path => (db = openDatabase(path)) });
  try {
    await app.ready();
    assert.equal(db.prepare('SELECT 1 AS n').get().n, 1);
  } finally { await app.close(); }
  assert.throws(() => db.prepare('SELECT 1'));
  assert.throws(() => buildServer({ env, databaseFactory: () => { throw new Error('migration failed'); } }), /migration failed/);
});
