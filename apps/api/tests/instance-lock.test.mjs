import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync,rmSync,existsSync,mkdirSync,linkSync,symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildServer } from '../src/server.mjs';

const worker=fileURLToPath(new URL('./fixtures/instance-worker.mjs',import.meta.url));
function spawn(path,children){
  const child=fork(worker,[path],{stdio:['ignore','ignore','ignore','ipc']});
  const exited=new Promise(resolve=>child.once('exit',(code,signal)=>resolve({code,signal})));
  children.push({child,exited});
  return {child,exited,first:once(child,'message').then(([message])=>message)};
}
async function send(child,message){
  const result=once(child,'message');
  child.send(message);
  return (await result)[0];
}
async function request(child,method,url,payload,code=200){
  const result=await send(child,{method,url:'/api/v1'+url,...(payload===undefined?{}:{payload})});
  assert.equal(result.status,code,JSON.stringify(result));
  return result.body;
}
async function close(worker){
  assert.deepEqual(await send(worker.child,'close'),{closed:true});
  assert.equal((await worker.exited).code,0);
}
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'ao-instance-'));
  const children=[];
  t.after(async()=>{
    for(const p of children){
      if(p.child.exitCode===null&&p.child.signalCode===null)p.child.kill('SIGKILL');
      await p.exited;
    }
    rmSync(dir,{recursive:true,force:true});
  });
  return {dir,path:join(dir,'data.sqlite'),other:join(dir,'other.sqlite'),spawn:path=>spawn(path,children)};
}

test('second process cannot recover or alter a running execution; independent files work', {timeout:30000},async t=>{
  const f=fixture(t);
  const owner=f.spawn(f.path);
  assert.deepEqual(await owner.first,{ready:true});
  const p=await request(owner.child,'POST','/projects',{name:'Project',objective:'Objective'},201);
  const plan=await request(owner.child,'POST','/projects/'+p.id+'/plan');
  const run=await request(owner.child,'POST','/executions',{projectId:p.id,token:plan.token,approved:true},201);
  const before=await request(owner.child,'GET','/workspace');
  const rejected=f.spawn(f.path);
  assert.match((await rejected.first).error,/exclusive Agent Office database instance lock/);
  assert.equal((await rejected.exited).code,1);
  assert.deepEqual(await request(owner.child,'GET','/executions/'+run.id),run);
  assert.deepEqual(await request(owner.child,'GET','/workspace'),before);
  const other=f.spawn(f.other);
  assert.deepEqual(await other.first,{ready:true});
  assert.equal(await request(other.child,'GET','/executions/active'),null);
  await close(other);
  await close(owner);
  const next=f.spawn(f.path);
  assert.deepEqual(await next.first,{ready:true});
  const recovered=await request(next.child,'GET','/executions/active');
  assert.equal(recovered.phase,'paused');
  assert.deepEqual(recovered.steps,run.steps);
  await close(next);
});
test('forced process termination releases ownership without deleting companion', {timeout:30000},async t=>{
  const f=fixture(t),owner=f.spawn(f.path);
  assert.deepEqual(await owner.first,{ready:true});
  const p=await request(owner.child,'POST','/projects',{name:'Project',objective:'Objective'},201);
  const plan=await request(owner.child,'POST','/projects/'+p.id+'/plan');
  const run=await request(owner.child,'POST','/executions',{projectId:p.id,token:plan.token,approved:true},201);
  assert.equal(owner.child.kill('SIGKILL'),true);
  await owner.exited;
  assert.ok(existsSync(f.path+'.instance-lock.sqlite'));
  const next=f.spawn(f.path);
  assert.deepEqual(await next.first,{ready:true});
  const recovered=await request(next.child,'GET','/executions/active');
  assert.equal(recovered.id,run.id);
  assert.equal(recovered.phase,'paused');
  assert.deepEqual(recovered.approvals,run.approvals);
  await close(next);
});
test('startup failure releases ownership and duplicate factory never opens operational DB',async t=>{
  const f=fixture(t),env={AO_DATABASE_PATH:f.path};
  assert.throws(()=>buildServer({env,databaseFactory:()=>{throw Error('forced startup failure');}}),/forced startup failure/);
  const {app}=buildServer({env});
  try{
    let opened=false;
    assert.throws(()=>buildServer({env,databaseFactory:()=>{opened=true;throw Error('must not open');}}),/exclusive Agent Office database instance lock/);
    assert.equal(opened,false);
  }finally{await app.close();}
  const next=buildServer({env});
  await next.app.close();
});

test('path aliases cannot create a second owner', {timeout:30000},async t=>{
  const f=fixture(t),owner=f.spawn(f.path);
  assert.deepEqual(await owner.first,{ready:true});
  mkdirSync(join(f.dir,'sub'));
  const relativeAlias=f.dir+'/sub/../data.sqlite';
  const duplicate=f.spawn(relativeAlias);
  assert.match((await duplicate.first).error,/exclusive Agent Office database instance lock/);
  assert.equal((await duplicate.exited).code,1);
  if(process.platform==='win32'){
    const upper=f.spawn(join(f.dir,'DATA.SQLITE'));
    assert.match((await upper.first).error,/exclusive Agent Office database instance lock/);
    assert.equal((await upper.exited).code,1);
  }
  const hard=join(f.dir,'hard.sqlite');
  linkSync(f.path,hard);
  const hardAlias=f.spawn(hard);
  assert.match((await hardAlias.first).error,/hard-link aliases/);
  assert.equal((await hardAlias.exited).code,1);
  rmSync(hard);
  if(process.platform!=='win32'){
    const soft=join(f.dir,'soft.sqlite');
    symlinkSync(f.path,soft);
    const softAlias=f.spawn(soft);
    assert.match((await softAlias.first).error,/exclusive Agent Office database instance lock/);
    assert.equal((await softAlias.exited).code,1);
  }
  await close(owner);
});
