import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, migrate } from '../src/database.mjs';

const initial = fileURLToPath(new URL('../migrations/001_initial.sql', import.meta.url));
const snapshot = fileURLToPath(new URL('../migrations/002_plan_snapshot.sql', import.meta.url));
const now = '2026-01-01T00:00:00.000Z';
function fixture(t) {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  return db;
}
function seed(db) {
  const agent = db.prepare("INSERT INTO agents(id,name,role,color,provider,max_tokens,active) VALUES (?,?,?,'#587bf5','simulated',4096,1)");
  agent.run('worker','Worker','Developer');
  agent.run('qa','QA','Validation');
  db.exec("INSERT INTO projects(id,name,objective) VALUES ('p1','Project','Objective'),('p2','Other','Objective')");
  db.exec("INSERT INTO tasks(id,project_id,title,agent_id,priority,status) VALUES ('t1','p1','Task','worker','medium','pending'),('t2','p2','Other task','worker','low','pending')");
}
function execution(db,id,project='p1',phase='running',index=0) {
  db.prepare("INSERT INTO executions(id,project_id,reviewer_id,objective,phase,task_count,current_index,created_at,updated_at) VALUES (?,?,'qa','Objective',?,1,?,?,?)").run(id,project,phase,index,now,now);
}
function step(db,id,run,project,task) {
  db.prepare("INSERT INTO execution_steps(id,execution_id,project_id,task_id,position,agent_id,title,priority,status) VALUES (?,?,?,?,0,'worker','Task','medium','pending')").run(id,run,project,task);
}
function approval(db,id,run,stepId,kind,attempt=0) {
  db.prepare("INSERT INTO approvals(id,execution_id,step_id,kind,decision,attempt,decided_at) VALUES (?,?,?,?,'approved',?,?)").run(id,run,stepId,kind,attempt,now);
}
test('initial schema, foreign keys, idempotent migration', t => {
  const db = fixture(t);
  assert.equal(db.prepare('PRAGMA foreign_keys').get().foreign_keys,1);
  const names=db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(r=>r.name);
  assert.deepEqual(names,['activity_logs','agents','approvals','execution_steps','executions','projects','schema_migrations','tasks']);
  const before=db.prepare('SELECT * FROM schema_migrations').all();
  assert.equal(before.length,2);
  assert.equal(migrate(db),2);
  assert.deepEqual(db.prepare('SELECT * FROM schema_migrations').all(),before);
});
test('agent and task constraints, optional assignment and global exclusivity', t => {
  const db=fixture(t); seed(db);
  assert.throws(()=>db.exec("UPDATE agents SET max_tokens=0 WHERE id='worker'"));
  assert.throws(()=>db.exec("UPDATE agents SET color='#zzzzzz' WHERE id='worker'"));
  assert.throws(()=>db.exec("UPDATE agents SET provider='invalid' WHERE id='worker'"));
  assert.throws(()=>db.exec("UPDATE agents SET active=2 WHERE id='worker'"));
  assert.throws(()=>db.exec("UPDATE tasks SET project_id='missing' WHERE id='t1'"));
  assert.throws(()=>db.exec("UPDATE tasks SET agent_id='missing' WHERE id='t1'"));
  assert.throws(()=>db.exec("UPDATE tasks SET status='invalid' WHERE id='t1'"));
  assert.throws(()=>db.exec("UPDATE tasks SET priority='invalid' WHERE id='t1'"));
  db.exec("UPDATE tasks SET agent_id=NULL WHERE id='t2'");
  assert.throws(()=>db.exec("UPDATE tasks SET status='working' WHERE id='t2'"));
  db.exec("UPDATE tasks SET status='working' WHERE id='t1'");
  assert.throws(()=>db.exec("UPDATE tasks SET agent_id='worker',status='working' WHERE id='t2'"));
  assert.throws(()=>db.exec("DELETE FROM projects WHERE id='p1'"));
  assert.throws(()=>db.exec("DELETE FROM agents WHERE id='worker'"));
});
test('execution integrity, project isolation, retry bounds and approvals',t=>{
  const db=fixture(t); seed(db); execution(db,'e1');
  assert.throws(()=>execution(db,'e2','p2'));
  assert.throws(()=>db.exec("UPDATE executions SET retries=3 WHERE id='e1'"));
  assert.throws(()=>db.exec("UPDATE executions SET phase='completed' WHERE id='e1'"));
  assert.throws(()=>step(db,'s1','e1','p1','t2'));
  assert.throws(()=>step(db,'s1','e1','p2','t2'));
  step(db,'s1','e1','p1','t1');
  approval(db,'a1','e1',null,'plan');
  assert.throws(()=>approval(db,'a2','e1',null,'plan'));
  assert.throws(()=>approval(db,'a2','e1',null,'qa'));
  approval(db,'a2','e1','s1','qa',0);
  approval(db,'a3','e1','s1','qa',1);
  approval(db,'a4','e1','s1','qa',2);
  assert.throws(()=>approval(db,'a5','e1','s1','qa',3));
  assert.throws(()=>approval(db,'a5','e1','s1','qa',2));
  db.exec("UPDATE executions SET phase='completed',current_index=1 WHERE id='e1'");
  execution(db,'e2','p2'); step(db,'s2','e2','p2','t2');
  assert.throws(()=>approval(db,'a5','e2','s1','qa'));
  assert.throws(()=>db.exec("INSERT INTO activity_logs VALUES ('l1','p2','e1','test','Message','2026-01-01')"));
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
});
test('transaction rollback and on-disk persistence',t=>{
  const dir=mkdtempSync(join(tmpdir(),'agent-office-db-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'data','test.sqlite');
  let db=openDatabase(path);
  try {
    seed(db);
    db.exec('BEGIN IMMEDIATE');
    db.exec("UPDATE tasks SET status='working' WHERE id='t1'");
    db.exec('ROLLBACK');
    assert.equal(db.prepare("SELECT status FROM tasks WHERE id='t1'").get().status,'pending');
    db.exec('BEGIN IMMEDIATE');
    db.exec("UPDATE tasks SET status='done',result='Persisted' WHERE id='t1'");
    execution(db,'e1','p1','completed',1);
    step(db,'s1','e1','p1','t1');
    approval(db,'a1','e1',null,'final');
    db.prepare("INSERT INTO activity_logs VALUES ('l1','p1','e1','closed','Done',?)").run(now);
    db.exec('COMMIT');
  } finally {db.close();}
  db=openDatabase(path);
  try {
    assert.equal(db.prepare("SELECT result FROM tasks WHERE id='t1'").get().result,'Persisted');
    assert.equal(db.prepare("SELECT phase FROM executions WHERE id='e1'").get().phase,'completed');
    for(const table of ['execution_steps','approvals','activity_logs']) assert.equal(db.prepare('SELECT count(*) AS n FROM '+table).get().n,1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,2);
  } finally {db.close();}
});
test('migration failure rolls back DDL and version; checksum rejects drift',t=>{
  const db=fixture(t);
  const dir=mkdtempSync(join(tmpdir(),'agent-office-migrations-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  copyFileSync(initial,join(dir,'001_initial.sql'));
  copyFileSync(snapshot,join(dir,'002_plan_snapshot.sql'));
  const second=join(dir,'003_test.sql');
  writeFileSync(second,'CREATE TABLE rollback_probe (id INTEGER); INVALID SQL;');
  assert.throws(()=>migrate(db,dir));
  assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name='rollback_probe'").get().n,0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,2);
  writeFileSync(second,'CREATE TABLE rollback_probe (id INTEGER);');
  assert.equal(migrate(db,dir),3);
  assert.equal(migrate(db,dir),3);
  writeFileSync(second,'CREATE TABLE changed_probe (id INTEGER);');
  assert.throws(()=>migrate(db,dir),/history mismatch/);
  assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,3);
});

test('upgrade v1 file preserves data and adds approved plan snapshot',t=>{
  const dir=mkdtempSync(join(tmpdir(),'agent-office-upgrade-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const migrations=join(dir,'v1');mkdirSync(migrations);copyFileSync(initial,join(migrations,'001_initial.sql'));
  const path=join(dir,'upgrade.sqlite');
  let db=openDatabase(path,{directory:migrations});
  try{seed(db);assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,1);}
  finally{db.close();}
  db=openDatabase(path);
  try{
    assert.equal(db.prepare('SELECT count(*) AS n FROM schema_migrations').get().n,2);
    assert.equal(db.prepare('SELECT count(*) AS n FROM tasks').get().n,2);
    execution(db,'e1');
    assert.throws(()=>db.exec("UPDATE executions SET plan_snapshot='not JSON' WHERE id='e1'"));
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  }finally{db.close();}
});
