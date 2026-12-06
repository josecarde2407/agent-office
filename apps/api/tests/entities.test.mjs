import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from '../src/server.mjs';
import { openDatabase } from '../../../packages/persistence/src/database.mjs';

const base='/api/v1';
function fixture(t,options={}){
  const {app}=buildServer({env:{AO_DATABASE_PATH:':memory:'},...options});
  t.after(()=>app.close());
  return app;
}
async function request(app,method,url,payload,status=200){
  const result=await app.inject({method,url:base+url,...(payload===undefined?{}:{payload})});
  assert.equal(result.statusCode,status,result.body);
  return result.json();
}
const createProject=(app,name='Project')=>request(app,'POST','/projects',{name,objective:'Objective'},201);
const createTask=(app,p,input={})=>request(app,'POST','/projects/'+p.id+'/tasks',{title:'Task',...input},201);
const newAgent={name:'Test agent',role:'Developer',color:'#123456'};

test('seed, agent CRUD, invalid payloads, immutable ID and catalog limit',async t=>{
  const app=fixture(t);
  const initial=await request(app,'GET','/agents');
  assert.deepEqual(initial.map(a=>a.id),['coordinator','research','developer','data','qa']);
  assert.ok(initial.every(a=>a.active===true));
  const a=await request(app,'POST','/agents',newAgent,201);
  assert.equal(a.maxTokens,4096);
  assert.equal(a.provider,'simulated');
  assert.equal((await request(app,'GET','/agents/'+a.id)).name,a.name);
  assert.equal((await request(app,'PATCH','/agents/'+a.id,{name:'Updated',active:false})).active,false);
  assert.equal((await request(app,'PATCH','/agents/'+a.id,{active:true})).active,true);
  await request(app,'PATCH','/agents/'+a.id,{id:'other'},400);
  await request(app,'PATCH','/agents/'+a.id,{maxTokens:128001},400);
  await request(app,'PATCH','/agents/'+a.id,{active:'false'},400);
  await request(app,'PATCH','/agents/'+a.id,{},400);
  await request(app,'POST','/agents',{...newAgent,name:'   '},400);
  await request(app,'GET','/agents/missing',undefined,404);
  for(let i=6;i<24;i++) await request(app,'POST','/agents',newAgent,201);
  assert.equal((await request(app,'GET','/agents')).length,24);
  await request(app,'POST','/agents',newAgent,409);
  await request(app,'DELETE','/agents/'+a.id,undefined,404);
});

test('projects, tasks, references, isolation, history and workspace',async t=>{
  const app=fixture(t);
  const p=await createProject(app);
  const other=await createProject(app,'Other');
  assert.equal((await request(app,'GET','/projects')).length,2);
  assert.equal((await request(app,'GET','/projects/'+p.id)).id,p.id);
  assert.equal((await request(app,'PATCH','/projects/'+p.id,{scope:'New scope'})).scope,'New scope');
  await request(app,'POST','/projects',{name:'Invalid',objective:'  '},400);
  const task=await createTask(app,p);
  assert.equal(task.agentId,'');
  assert.equal(task.status,'pending');
  assert.equal((await request(app,'GET','/tasks/'+task.id)).projectId,p.id);
  const updated=await request(app,'PATCH','/tasks/'+task.id,{agentId:'developer',status:'working'});
  assert.equal(updated.status,'working');
  await request(app,'PATCH','/tasks/'+task.id,{projectId:other.id},400);
  await request(app,'PATCH','/tasks/'+task.id,{agentId:'missing'},400);
  await request(app,'PATCH','/tasks/'+task.id,{status:'invalid'},400);
  await request(app,'POST','/projects/missing/tasks',{title:'No'},404);
  await request(app,'PATCH','/tasks/missing',{title:'No'},404);
  assert.equal((await request(app,'GET','/projects/'+other.id+'/tasks')).length,0);
  assert.equal((await request(app,'GET','/projects/'+p.id+'/tasks')).length,1);
  const history=await request(app,'GET','/projects/'+p.id+'/history');
  assert.equal(history.length,4);
  assert.ok(history.every(h=>h.projectId===p.id));
  const workspace=await request(app,'GET','/workspace');
  assert.equal(workspace.projects.length,2);
  assert.equal(workspace.tasks.length,1);
  assert.equal(workspace.history.length,5);
  assert.equal(workspace.agents.length,5);
});

test('assignment conflicts across projects and deactivation blocks working task atomically',async t=>{
  const app=fixture(t);
  const p=await createProject(app),other=await createProject(app,'Other');
  const task=await createTask(app,p,{agentId:'developer',status:'working'});
  const waiting=await createTask(app,other,{agentId:'developer'});
  await request(app,'PATCH','/tasks/'+waiting.id,{status:'working'},409);
  await request(app,'POST','/projects/'+p.id+'/tasks',{title:'Unassigned',status:'working'},409);
  await request(app,'PATCH','/agents/developer',{active:false});
  assert.equal((await request(app,'GET','/tasks/'+task.id)).status,'blocked');
  assert.equal((await request(app,'GET','/tasks/'+waiting.id)).status,'pending');
  assert.ok((await request(app,'GET','/projects/'+p.id+'/history')).some(h=>h.message.includes('bloqueada')));
  await request(app,'PATCH','/tasks/'+waiting.id,{status:'working'},409);
  await request(app,'POST','/projects/'+p.id+'/tasks',{title:'Inactive',agentId:'developer'},409);
  await request(app,'PATCH','/tasks/'+task.id,{result:'Historical assignment kept'});
  await request(app,'PATCH','/agents/developer',{active:true});
  assert.equal((await request(app,'PATCH','/tasks/'+task.id,{status:'working'})).status,'working');
});

test('SQL failure rolls back task, agent and history mutations',async t=>{
  let db;
  const app=fixture(t,{databaseFactory:path=>(db=openDatabase(path))});
  const p=await createProject(app);
  db.exec("CREATE TRIGGER fail_history BEFORE INSERT ON activity_logs BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  await request(app,'POST','/projects/'+p.id+'/tasks',{title:'Rollback'},500);
  assert.equal((await request(app,'GET','/projects/'+p.id+'/tasks')).length,0);
  db.exec('DROP TRIGGER fail_history');
  const task=await createTask(app,p,{agentId:'developer',status:'working'});
  const before=await request(app,'GET','/projects/'+p.id+'/history');
  db.exec("CREATE TRIGGER fail_history BEFORE INSERT ON activity_logs BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  await request(app,'PATCH','/agents/developer',{active:false},500);
  assert.equal((await request(app,'GET','/agents/developer')).active,true);
  assert.equal((await request(app,'GET','/tasks/'+task.id)).status,'working');
  assert.deepEqual(await request(app,'GET','/projects/'+p.id+'/history'),before);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
});

test('restart persists data and does not reseed edited catalog',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'agent-office-entities-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={AO_DATABASE_PATH:join(dir,'entities.sqlite')};
  let server=buildServer({env});
  let snapshot;
  try{
    await request(server.app,'PATCH','/agents/developer',{name:'Edited',active:false});
    await request(server.app,'POST','/agents',newAgent,201);
    const p=await createProject(server.app);
    await createTask(server.app,p,{status:'done',result:'Saved'});
    snapshot=await request(server.app,'GET','/workspace');
  }finally{await server.app.close();}
  server=buildServer({env});
  try{
    assert.deepEqual(await request(server.app,'GET','/workspace'),snapshot);
    assert.equal((await request(server.app,'GET','/agents/developer')).active,false);
  }finally{await server.app.close();}
});

test('manual mutations blocked while a nonterminal execution exists',async t=>{
  let db;
  const app=fixture(t,{databaseFactory:path=>(db=openDatabase(path))});
  const p=await createProject(app);
  db.prepare("INSERT INTO executions(id,project_id,reviewer_id,objective,phase,task_count,current_index,created_at,updated_at) VALUES ('run',?,'qa','Objective','blocked',1,0,'2026-01-01','2026-01-01')").run(p.id);
  await request(app,'PATCH','/agents/developer',{active:false},409);
  await request(app,'PATCH','/projects/'+p.id,{name:'Changed'},409);
  await request(app,'POST','/projects/'+p.id+'/tasks',{title:'Blocked'},409);
  assert.equal((await request(app,'GET','/projects/'+p.id)).name,p.name);
  db.exec("UPDATE executions SET phase='cancelled' WHERE id='run'");
  await request(app,'PATCH','/projects/'+p.id,{name:'Allowed'});
});
