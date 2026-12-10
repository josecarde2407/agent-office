import Fastify from 'fastify';
import { readFileSync } from 'node:fs';
import { openDatabase, readMigrations } from '../../../packages/persistence/src/database.mjs';
import { acquireInstanceLock } from '../../../packages/persistence/src/instance-lock.mjs';
import { readConfig } from './config.mjs';
import { createEntityService, EntityError } from './entity-service.mjs';
import { createImportService } from './import-service.mjs';
import { registerEntityRoutes } from './entity-routes.mjs';
import { createExecutionService } from './execution-service.mjs';
import { createExecutionScheduler } from './execution-scheduler.mjs';
import { registerExecutionRoutes } from './execution-routes.mjs';

const { version } = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));
const errorSchema = {
  type: 'object', additionalProperties: false, required: ['error'],
  properties: { error: { type: 'object', additionalProperties: false, required: ['code', 'message'], properties: { code: { type: 'string' }, message: { type: 'string' } } } }
};
const emptyQuery = { type: 'object', additionalProperties: false, properties: {} };
const response = properties => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const schema = success => ({ querystring: emptyQuery, response: { 200: success, '4xx': errorSchema, '5xx': errorSchema } });
const status = { type: 'string', const: 'ok' };
const errorBody = (code, message) => ({ error: { code, message } });

// The server owns its SQLite connection. No listening socket is opened by this factory.
export function buildServer({ env = process.env, logger = false, databaseFactory = openDatabase, executionContext, executionClock } = {}) {
  const config = readConfig(env);
  const app = Fastify({ logger, trustProxy: false, bodyLimit: 64 * 1024, ajv: { customOptions: { removeAdditional: false, coerceTypes: false } } });
  const instance=acquireInstanceLock(config.databasePath);
  let db, entities, executions, recovered;
  try {
    db=databaseFactory(instance.databasePath);
    entities = createEntityService(db); entities.seed();
    executions = createExecutionService(db,{context:executionContext});
    recovered = executions.recover();
  }
  catch(error) {
    // Keep the ownership lock if closing the operational DB itself fails.
    if(db)db.close();
    instance.release();
    throw error;
  }
  const scheduler=createExecutionScheduler(executions,{clock:executionClock,onError:error=>app.log.error({err:error},'Execution scheduler stopped after failure')});
  app.addHook('onReady', async () => { scheduler.sync(recovered); });
  app.addHook('onClose', async () => { scheduler.close(); db.close(); instance.release(); });
  app.addHook('onRequest', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    // Local API is intentionally unauthenticated. Reject browser cross-origin
    // mutations and DNS-rebinding Host headers; the Vite proxy preserves Host.
    const host=request.headers.host??'';
    if(!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(host)){
      return reply.code(403).send(errorBody('FORBIDDEN','Local host required'));
    }
    if(!['GET','HEAD','OPTIONS'].includes(request.method)){
      const origin=request.headers.origin;
      if(origin!==undefined){
        let same=false;
        try{const parsed=new URL(origin);same=parsed.protocol==='http:'&&parsed.host===host&&parsed.origin===origin;}catch{}
        if(!same)return reply.code(403).send(errorBody('FORBIDDEN','Same-origin mutation required'));
      }
      if(['cross-site','same-site'].includes(request.headers['sec-fetch-site']??''))return reply.code(403).send(errorBody('FORBIDDEN','Cross-site mutation rejected'));
    }
  });
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof EntityError) return reply.code(error.statusCode).send(errorBody(error.publicCode,error.message));
    const statusCode = error.validation ? 400 : (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500);
    if (statusCode === 500) request.log.error({ err: error }, 'Unexpected API error');
    const code = statusCode === 400 ? 'BAD_REQUEST' : statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
    const message = statusCode === 400 ? 'Invalid request' : statusCode === 500 ? 'Internal server error' : 'Request rejected';
    return reply.code(statusCode).send(errorBody(code, message));
  });
  app.setNotFoundHandler((request, reply) => reply.code(404).send(errorBody('NOT_FOUND', 'Route not found')));
  app.get('/api/v1/health', { schema: schema(response({ status })) }, async () => ({ status: 'ok' }));
  app.get('/api/v1/ready', { schema: schema(response({ status, database: { type: 'string', const: 'ok' }, schemaVersion: { type: 'integer', minimum: 1 } })) }, async (request, reply) => {
    try {
      const expected = readMigrations();
      const applied = db.prepare('SELECT version,name,checksum FROM schema_migrations ORDER BY version').all();
      const foreignKeys = db.prepare('PRAGMA foreign_keys').get().foreign_keys;
      if (foreignKeys !== 1 || applied.length !== expected.length || !expected.length || expected.some((m, i) => m.version !== applied[i].version || m.name !== applied[i].name || m.checksum !== applied[i].checksum)) throw new Error('Database not ready');
      return { status: 'ok', database: 'ok', schemaVersion: applied.at(-1).version };
    } catch (error) {
      request.log.warn({ err: error }, 'Database readiness failed');
      return reply.code(503).send(errorBody('DATABASE_UNAVAILABLE', 'Database not ready'));
    }
  });
  app.get('/api/v1/info', { schema: schema(response({ name: { type: 'string' }, version: { type: 'string' }, apiVersion: { type: 'string', const: 'v1' }, mode: { type: 'string', const: 'local' } })) }, async () => ({ name: 'Agent Office', version, apiVersion: 'v1', mode: 'local' }));
  registerEntityRoutes(app,entities,errorSchema,createImportService(db));
  registerExecutionRoutes(app,executions,scheduler,errorSchema);
  return { app, config };
}
