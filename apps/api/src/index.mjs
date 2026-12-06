import { buildServer } from './server.mjs';

let app;
let stopping;
function stop() {
  if (!stopping) stopping = app ? app.close() : Promise.resolve();
  return stopping;
}
function shutdown() {
  stop().catch(error => { console.error('Shutdown failed:', error); process.exitCode = 1; });
}
try {
  const server = buildServer({ logger: true });
  app = server.app;
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  await app.listen({ host: server.config.host, port: server.config.port });
} catch (error) {
  console.error('API startup failed:', error);
  process.exitCode = 1;
  await stop().catch(closeError => console.error('Shutdown failed:', closeError));
}
