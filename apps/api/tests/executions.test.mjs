import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from '../src/server.mjs';
import { openDatabase } from '../../../packages/persistence/src/database.mjs';

function fakeClock(){
  let seq=0;
  const jobs=new Map();
  return {
    setTimeout(fn,ms){assert.equal(ms,8000);jobs.set(++seq,fn);return seq;},
    clearTimeout(id){jobs.delete(id);},
    size:()=>jobs.size,
    advance(){assert.equal(jobs.size,1);const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();}
  };
}
function context(){
  let sequence=0;
  return {newId:()=> 'test-'+String(++sequence),now:()=>new Date(Date.UTC(2026,0,1,0,0,0,sequence)).toISOString()};
}
const base='/api/v1';
async function req(app,method,url,payload,code=200){
  const res=await app.inject({method,url:base+url,...(payload===undefined?{}:{payload})});
  assert.equal(res.statusCode,code,res.body);
  return res.json();
}
async function project(app){return req(app,'POST','/projects',{name:'Project',objective:'Test objective'},201);}
const plan=(app,p)=>req(app,'POST','/projects/'+p.id+'/plan');
const start=(app,p,proposal)=>req(app,'POST','/executions',{projectId:p.id,token:proposal.token,approved:true},201);
const get=(app,id)=>req(app,'GET','/executions/'+id);
const action=(app,run,name,payload,code=200)=>req(app,'POST','/executions/'+run.id+'/'+name,payload,code);
const qa=(app,run,approve,code=200)=>action(app,run,'review',{stepId:run.steps[run.index].id,attempt:run.retries,approve},code);
function fixture(t,options={}){
  const clock=fakeClock();
  const {app}=buildServer({env:{AO_DATABASE_PATH:':memory:'},executionClock:clock,executionContext:context(),...options});
  t.after(()=>app.close());
  return {app,clock};
}
test('explicit plan acceptance, serialized concurrent starts and stale proposals',async t=>{
  const {app,clock}=fixture(t);
  const p=await project(app);
  const proposed=await plan(app,p);
  assert.equal(proposed.plan.tasks.length,3);
  assert.deepEqual(await plan(app,p),proposed);
  assert.equal((await req(app,'GET','/workspace')).tasks.length,0);
  await req(app,'POST','/executions',{projectId:p.id,token:proposed.token,approved:false},400);
  await req(app,'PATCH','/projects/'+p.id,{objective:'Changed'});
  await req(app,'POST','/executions',{projectId:p.id,token:proposed.token,approved:true},409);
  const fresh=await plan(app,p);
  const payload={projectId:p.id,token:fresh.token,approved:true};
  const results=await Promise.all([app.inject({method:'POST',url:base+'/executions',payload}),app.inject({method:'POST',url:base+'/executions',payload})]);
  assert.deepEqual(results.map(r=>r.statusCode).sort(),[201,409]);
  const run=await req(app,'GET','/executions/active');
  assert.deepEqual(run.plan,fresh.plan);
  assert.equal(run.phase,'running');
  assert.equal(run.steps[0].status,'working');
  assert.equal(run.approvals.length,1);
  assert.equal(run.approvals[0].kind,'plan');
  assert.equal(clock.size(),1);
  await req(app,'PATCH','/projects/'+p.id,{name:'Blocked'},409);
  await action(app,run,'finish',{approved:true},409);
  await action(app,run,'cancel');
  assert.equal(await req(app,'GET','/executions/active'),null);
  assert.equal(clock.size(),0);
  await req(app,'POST','/executions',payload,409);
});
test('sequential execution, pause, resume, QA and final approval',async t=>{
  const {app,clock}=fixture(t);
  const p=await project(app);
  const run=await start(app,p,await plan(app,p));
  await action(app,run,'pause');
  assert.equal(clock.size(),0);
  assert.equal((await get(app,run.id)).phase,'paused');
  await action(app,run,'resume');
  clock.advance();
  let current=await get(app,run.id);
  assert.equal(current.phase,'review');
  assert.equal(clock.size(),0);
  for(let i=0;i<3;i++){
    assert.equal(current.index,i);
    const old=current;
    current=await qa(app,current,true);
    await qa(app,old,true,409);
    if(i<2){
      assert.equal(current.phase,'running');
      clock.advance(); // pending -> working
      clock.advance(); // working -> review
      current=await get(app,run.id);
    }
  }
  assert.equal(current.phase,'final');
  assert.ok(current.steps.every(s=>s.status==='done'));
  assert.equal(clock.size(),0);
  await action(app,current,'finish',{approved:false},400);
  current=await action(app,current,'finish',{approved:true});
  assert.equal(current.phase,'completed');
  assert.equal(current.approvals.length,5);
  assert.equal(await req(app,'GET','/executions/active'),null);
  await action(app,current,'finish',{approved:true},409);
});
test('two retries maximum, stale QA rejected, cancellation preserves completed steps',async t=>{
  const {app,clock}=fixture(t);
  const p=await project(app);
  const run=await start(app,p,await plan(app,p));
  clock.advance();
  let current=await qa(app,await get(app,run.id),true);
  clock.advance();clock.advance();
  current=await get(app,run.id);
  for(let i=0;i<3;i++){
    assert.equal(current.retries,i);
    const old=current;
    current=await qa(app,current,false);
    await qa(app,old,false,409);
    if(i<2){clock.advance();clock.advance();current=await get(app,run.id);}
  }
  assert.equal(current.phase,'blocked');
  assert.equal(current.retries,2);
  assert.equal(current.steps[0].status,'done');
  assert.equal(current.steps[1].status,'blocked');
  assert.equal(current.approvals.filter(a=>a.kind==='qa'&&a.decision==='rejected').length,3);
  current=await action(app,current,'cancel');
  assert.equal(current.phase,'cancelled');
  assert.equal(current.steps[0].status,'done');
  assert.equal(clock.size(),0);
});
test('restart recovery preserves running, paused, review and final checkpoints',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ao-recovery-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={AO_DATABASE_PATH:join(dir,'run.sqlite')};
  const ctx=context();
  let clock,app;
  function open(){clock=fakeClock();app=buildServer({env,executionClock:clock,executionContext:ctx}).app;}
  async function restart(){await app.close();assert.equal(clock.size(),0);open();}
  open();
  try{
    const p=await project(app);
    // One existing task makes the final checkpoint easy to reach; preserve its original result.
    await req(app,'POST','/projects/'+p.id+'/tasks',{title:'Existing',agentId:'developer',result:'Original'},201);
    const proposed=await plan(app,p);
    const initial=await start(app,p,proposed);
    assert.equal(initial.steps.length,1);
    await restart();
    let run=await get(app,initial.id);
    assert.equal(run.phase,'paused');assert.equal(run.steps[0].status,'working');
    assert.deepEqual(run.plan,proposed.plan);
    assert.equal(run.approvals.length,1);assert.equal(clock.size(),0);
    const recovered=run;
    await restart();
    run=await get(app,initial.id);assert.deepEqual(run,recovered);
    await action(app,run,'resume');clock.advance();
    const review=await get(app,initial.id);
    assert.equal(review.phase,'review');
    await restart();
    run=await get(app,initial.id);assert.deepEqual(run,review);assert.equal(clock.size(),0);
    const final=await qa(app,run,true);
    assert.equal(final.phase,'final');
    await restart();
    run=await get(app,initial.id);assert.deepEqual(run,final);assert.equal(clock.size(),0);
    const completed=await action(app,run,'finish',{approved:true});
    await restart();
    assert.deepEqual(await get(app,initial.id),completed);
    assert.equal(await req(app,'GET','/executions/active'),null);
  }finally{await app.close();}
});
test('start and review rollback all writes; scheduler failure stops timer',async t=>{
  let db;
  const {app,clock}=fixture(t,{databaseFactory:path=>(db=openDatabase(path))});
  const p=await project(app),proposed=await plan(app,p);
  db.exec("CREATE TRIGGER fail_run_log BEFORE INSERT ON activity_logs WHEN NEW.execution_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'forced'); END");
  await req(app,'POST','/executions',{projectId:p.id,token:proposed.token,approved:true},500);
  assert.equal(await req(app,'GET','/executions/active'),null);
  assert.equal(db.prepare('SELECT count(*) AS n FROM tasks').get().n,0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM approvals').get().n,0);
  db.exec('DROP TRIGGER fail_run_log');
  const run=await start(app,p,proposed);
  db.exec("CREATE TRIGGER fail_run_log BEFORE INSERT ON activity_logs WHEN NEW.execution_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'forced'); END");
  clock.advance();
  assert.equal(clock.size(),0);
  assert.deepEqual(await get(app,run.id),run);
  db.exec('DROP TRIGGER fail_run_log');
  await action(app,run,'pause');await action(app,run,'resume');clock.advance();
  const review=await get(app,run.id);
  db.exec("CREATE TRIGGER fail_run_log BEFORE INSERT ON activity_logs WHEN NEW.execution_id IS NOT NULL BEGIN SELECT RAISE(ABORT,'forced'); END");
  await qa(app,review,true,500);
  assert.deepEqual(await get(app,run.id),review);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
});
test('cancel during review restores pending and releases manual edits',async t=>{
  const {app,clock}=fixture(t);
  const p=await project(app),run=await start(app,p,await plan(app,p));
  clock.advance();
  const cancelled=await action(app,run,'cancel');
  assert.equal(cancelled.phase,'cancelled');
  assert.equal(cancelled.steps[0].status,'pending');
  assert.equal((await req(app,'GET','/tasks/'+cancelled.steps[0].taskId)).status,'pending');
  assert.equal(clock.size(),0);
  await req(app,'PATCH','/projects/'+p.id,{name:'Editable'});
});
test('restart of blocked run preserves failed attempts and requires cancel',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ao-blocked-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={AO_DATABASE_PATH:join(dir,'run.sqlite')},ctx=context();
  let clock=fakeClock(),app=buildServer({env,executionClock:clock,executionContext:ctx}).app;
  try{
    const p=await project(app),run=await start(app,p,await plan(app,p));
    clock.advance();
    let current=await get(app,run.id);
    for(let i=0;i<3;i++){
      current=await qa(app,current,false);
      if(i<2){clock.advance();clock.advance();current=await get(app,run.id);}
    }
    assert.equal(current.phase,'blocked');
    await app.close();clock=fakeClock();app=buildServer({env,executionClock:clock,executionContext:ctx}).app;
    assert.deepEqual(await get(app,run.id),current);
    assert.equal(clock.size(),0);
    await action(app,current,'resume',undefined,409);
    await action(app,current,'cancel');
  }finally{await app.close();}
});

test('recovery rejects corrupt snapshot or missing QA evidence without advancing',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ao-corrupt-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={AO_DATABASE_PATH:join(dir,'run.sqlite')};
  const clock=fakeClock(),ctx=context();
  let db;
  const app=buildServer({env,executionClock:clock,executionContext:ctx,databaseFactory:path=>(db=openDatabase(path))}).app;
  let run;
  try{
    const p=await project(app);run=await start(app,p,await plan(app,p));
    clock.advance();await qa(app,await get(app,run.id),true);
    db.prepare("DELETE FROM approvals WHERE execution_id=? AND kind='qa'").run(run.id);
  }finally{await app.close();}
  assert.throws(()=>buildServer({env,executionClock:fakeClock(),executionContext:ctx}),/Inconsistent persisted execution/);
  db=openDatabase(env.AO_DATABASE_PATH);
  try{
    assert.equal(db.prepare('SELECT current_index FROM executions WHERE id=?').get(run.id).current_index,1);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  }finally{db.close();}
});
test('approved retry history survives restart and previous step keeps retry count',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ao-retry-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={AO_DATABASE_PATH:join(dir,'run.sqlite')},ctx=context();
  let clock=fakeClock(),app=buildServer({env,executionClock:clock,executionContext:ctx}).app;
  try{
    const p=await project(app),run=await start(app,p,await plan(app,p));
    clock.advance();await qa(app,await get(app,run.id),false);
    clock.advance();clock.advance();
    const reviewed=await qa(app,await get(app,run.id),true);
    assert.equal(reviewed.steps[0].retries,1);
    assert.equal(reviewed.index,1);
    await app.close();
    clock=fakeClock();app=buildServer({env,executionClock:clock,executionContext:ctx}).app;
    const recovered=await get(app,run.id);
    assert.equal(recovered.phase,'paused');
    assert.equal(recovered.steps[0].retries,1);
    assert.equal(recovered.steps[1].status,'pending');
    assert.deepEqual(recovered.approvals,reviewed.approvals);
    assert.equal(clock.size(),0);
    await action(app,recovered,'resume');clock.advance();clock.advance();
    assert.equal((await get(app,run.id)).phase,'review');
  }finally{await app.close();}
});

test('terminal completed and cancelled runs survive independent restart unchanged',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ao-terminal-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={AO_DATABASE_PATH:join(dir,'run.sqlite')},ctx=context();
  let clock=fakeClock(),app=buildServer({env,executionClock:clock,executionContext:ctx}).app;
  try{
    const p=await project(app);
    await req(app,'POST','/projects/'+p.id+'/tasks',{title:'Single task',agentId:'developer'},201);
    const first=await start(app,p,await plan(app,p));
    clock.advance();
    const final=await qa(app,await get(app,first.id),true);
    const completed=await action(app,final,'finish',{approved:true});
    const second=await start(app,p,await plan(app,p));
    const cancelled=await action(app,second,'cancel');
    const snapshot=await req(app,'GET','/workspace');
    await app.close();
    clock=fakeClock();app=buildServer({env,executionClock:clock,executionContext:ctx}).app;
    assert.deepEqual(await get(app,completed.id),completed);
    assert.deepEqual(await get(app,cancelled.id),cancelled);
    assert.deepEqual(await req(app,'GET','/workspace'),snapshot);
    assert.equal(await req(app,'GET','/executions/active'),null);
    assert.equal(clock.size(),0);
  }finally{await app.close();}
});
