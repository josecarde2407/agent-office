import { openDatabase, defaultDatabasePath } from './database.mjs';
const db = openDatabase();
try {
  const { version } = db.prepare('SELECT MAX(version) AS version FROM schema_migrations').get();
  console.log('Database ready:', defaultDatabasePath, 'schema version:', version);
} finally {
  db.close();
}
