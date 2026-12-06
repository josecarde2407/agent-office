import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const migrationDir = fileURLToPath(new URL('../migrations/', import.meta.url));
export const defaultDatabasePath = fileURLToPath(new URL('../../../data/agent-office.sqlite', import.meta.url));

export function readMigrations(directory = migrationDir) {
  const names = readdirSync(directory).filter(name => name.endsWith('.sql')).sort();
  return names.map((name, index) => {
    const match = /^(\d{3})_[a-z0-9_]+\.sql$/.exec(name);
    if (!match || Number(match[1]) !== index + 1) throw new Error('Invalid migration sequence: ' + name);
    const bytes = readFileSync(join(directory, name));
    const sql = bytes.toString('utf8').replace(/\r\n/g, '\n');
    return { version: index + 1, name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
  });
}

// Only trusted, repository-controlled SQL is executed by the migrator.
// Migration files must not contain transaction control or non-transactional statements.
export function migrate(db, directory = migrationDir) {
  const migrations = readMigrations(directory);
  if (!migrations.length) throw new Error('No migrations found');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY CHECK(version>0),
      name TEXT NOT NULL UNIQUE,
      checksum TEXT NOT NULL CHECK(length(checksum)=64),
      applied_at TEXT NOT NULL
    ) STRICT`);
    const applied = db.prepare('SELECT version,name,checksum FROM schema_migrations ORDER BY version').all();
    for (const [index, row] of applied.entries()) {
      const expected = migrations[index];
      if (!expected || row.version !== expected.version || row.name !== expected.name || row.checksum !== expected.checksum) {
        throw new Error('Migration history mismatch at version ' + row.version);
      }
    }
    const insert = db.prepare('INSERT INTO schema_migrations(version,name,checksum,applied_at) VALUES (?,?,?,?)');
    for (const migration of migrations.slice(applied.length)) {
      db.exec(migration.sql);
      insert.run(migration.version, migration.name, migration.checksum, new Date().toISOString());
    }
    if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Foreign key integrity check failed');
    db.exec('COMMIT');
    return migrations.length;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function openDatabase(filename = defaultDatabasePath, { directory = migrationDir } = {}) {
  const path = filename === ':memory:' ? filename : resolve(filename);
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true, enableDoubleQuotedStringLiterals: false, allowExtension: false, timeout: 5000 });
  try {
    db.exec('PRAGMA foreign_keys = ON');
    if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA synchronous = FULL');
    migrate(db, directory);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
