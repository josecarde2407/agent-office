import {test} from 'node:test';
import assert from 'node:assert/strict';
import client from '../../../.web-api-test/apps/web/src/api/client.js';
import polling from '../../../.web-api-test/apps/web/src/api/polling.js';
import agentDomain from '../../../.web-api-test/packages/domain/src/agents.js';
const {createApi,ApiError}=client;
const {startPolling}=polling;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('snapshot uses relative endpoints and verifies schema and payload',async()=>{
 const calls=[];
 const workspace={agents:agentDomain.agents,projects:[],tasks:[],history:[]};
 const api=createApi({fetcher:async(url,init)=>{
  calls.push([url,init.method]);
  return json(url.endsWith('/ready')?{status:'ok',database:'ok',schemaVersion:2}:url.endsWith('/workspace')?workspace:null);
 }});
 assert.deepEqual(await api.snapshot(),{workspace,execution:null});
 assert.deepEqual(calls,[['/api/v1/ready','GET'],['/api/v1/workspace','GET'],['/api/v1/executions/active','GET']]);
});
test('HTTP conflict retains status, public code and message; no automatic retry',async()=>{
 let calls=0;
 const api=createApi({fetcher:async()=>{calls++;return json({error:{code:'CONFLICT',message:'Existe una ejecución activa.'}},409);}});
 await assert.rejects(api.start('p','token'),e=>e instanceof ApiError&&e.kind==='http'&&e.status===409&&e.code==='CONFLICT'&&e.message==='Existe una ejecución activa.');
 assert.equal(calls,1);
});
test('incompatible server and malformed response fail closed',async()=>{
 await assert.rejects(createApi({fetcher:async()=>json({status:'ok',database:'ok',schemaVersion:1})}).snapshot(),e=>e.kind==='protocol');
 await assert.rejects(createApi({fetcher:async()=>new Response('<html>fallback</html>')}).snapshot(),e=>e.kind==='protocol');
});
test('network failure, timeout and external cancellation are distinguished',async()=>{
 await assert.rejects(createApi({fetcher:async()=>{throw new Error('network');}}).snapshot(),e=>e.kind==='network');
 const wait=async(_url,{signal})=>new Promise((resolve,reject)=>{
  if(signal.aborted)reject(new Error('abort'));else signal.addEventListener('abort',()=>reject(new Error('abort')),{once:true});
 });
 await assert.rejects(createApi({fetcher:wait,timeoutMs:10}).snapshot(),e=>e.kind==='timeout');
 const c=new AbortController();
 const pending=createApi({fetcher:wait}).snapshot(c.signal);
 c.abort();
 await assert.rejects(pending,e=>e.kind==='aborted');
});
test('mutation contracts encode IDs and include explicit human decisions',async()=>{
 const calls=[];
 const api=createApi({fetcher:async(url,init)=>{calls.push([url,init.method,init.body===undefined?undefined:JSON.parse(init.body)]);return json({});}});
 await api.start('project','token');await api.review('run/1',{stepId:'step',attempt:1,approve:false});await api.control('run/1','finish');await api.control('run/1','pause');
 assert.deepEqual(calls,[['/api/v1/executions','POST',{projectId:'project',token:'token',approved:true}],['/api/v1/executions/run%2F1/review','POST',{stepId:'step',attempt:1,approve:false}],['/api/v1/executions/run%2F1/finish','POST',{approved:true}],['/api/v1/executions/run%2F1/pause','POST',undefined]]);
});
test('polling never schedules while pending, cancels active request and ignores stale results',async()=>{
 const jobs=new Map();let seq=0,loads=0,resolveLoad,signal;const values=[];
 const stop=startPolling({load:s=>{signal=s;loads++;return new Promise(resolve=>{resolveLoad=resolve;});},onValue:v=>values.push(v),onError:assert.fail,timer:{schedule:fn=>{jobs.set(++seq,fn);return seq;},cancel:id=>jobs.delete(id)}});
 assert.equal(loads,1);assert.equal(jobs.size,0);
 resolveLoad('first');await flush();
 assert.deepEqual(values,['first']);assert.equal(jobs.size,1);
 const [id,fn]=jobs.entries().next().value;jobs.delete(id);fn();
 assert.equal(loads,2);assert.equal(jobs.size,0);
 stop();assert.equal(signal.aborted,true);resolveLoad('stale');await flush();
 assert.deepEqual(values,['first']);assert.equal(jobs.size,0);
});
test('polling retries after error and removes scheduled work when stopped',async()=>{
 const jobs=new Map();let seq=0;const errors=[];
 const stop=startPolling({load:async()=>{throw Error('offline');},onValue:assert.fail,onError:e=>errors.push(e.message),timer:{schedule:fn=>{jobs.set(++seq,fn);return seq;},cancel:id=>jobs.delete(id)}});
 await flush();assert.deepEqual(errors,['offline']);assert.equal(jobs.size,1);stop();assert.equal(jobs.size,0);
});

import entityModule from '../../../.web-api-test/apps/web/src/api/entities.js';
const {entityMutations,createSession}=entityModule;
test('entity adapters use server IDs and exclude immutable fields',async()=>{
 const calls=[];
 const agent={...agentDomain.agents[0],id:'server-agent'};
 const project={id:'server-project',name:'Proyecto',objective:'Objetivo',scope:''};
 const task={id:'server-task',projectId:project.id,title:'Tarea',description:'',agentId:agent.id,priority:'medium',status:'pending',result:''};
 const api=createApi({fetcher:async(url,init)=>{
  calls.push([url,init.method,JSON.parse(init.body)]);
  return json(url.includes('/agents')?agent:url.endsWith('/tasks')||url.includes('/tasks/')?task:project);
 }});
 const ops=entityMutations(api);
 assert.deepEqual(await ops.saveAgent({...agent,id:'draft'},false),agent);
 assert.deepEqual(await ops.saveProject({...project,id:'draft'},false),project);
 assert.deepEqual(await ops.saveTask({...task,id:'draft'},false),task);
 await ops.saveTask({...task,status:'done'},true);
 assert.deepEqual(calls.map(([url,method])=>[url,method]),[['/api/v1/agents','POST'],['/api/v1/projects','POST'],['/api/v1/projects/server-project/tasks','POST'],['/api/v1/tasks/server-task','PATCH']]);
 assert.ok(calls.every(([, ,body])=>!('id' in body)&&!('projectId' in body)));
});
test('session serializes reads and mutations and publishes refreshed state',async()=>{
 const order=[];let resolveRead;
 const first=new Promise(resolve=>{resolveRead=resolve;});
 let reads=0;
 const session=createSession({snapshot:async()=>{order.push('read');return ++reads===1?first:{revision:reads};}});
 const pending=session.read(new AbortController().signal);await flush();
 const published=[];
 const write=session.write(async()=>{order.push('write');return 'saved';},v=>published.push(v),assert.fail);
 const later=session.read(new AbortController().signal);
 await assert.rejects(session.write(async()=>assert.fail(),assert.fail,assert.fail),/en curso/);
 assert.deepEqual(order,['read']);
 resolveRead({revision:1});await pending;
 assert.equal(await write,'saved');await later;
 assert.deepEqual(order,['read','write','read','read']);assert.deepEqual(published,[{revision:2}]);
 session.dispose();
 await assert.rejects(session.read(new AbortController().signal),e=>e.kind==='aborted');
});
test('session refreshes conflicts without retrying a mutation',async()=>{
 const session=createSession({snapshot:async()=>({revision:2})});let writes=0;const published=[];
 await assert.rejects(session.write(async()=>{writes++;throw new ApiError('http','Conflicto',409);},v=>published.push(v),assert.fail),e=>e.status===409);
 assert.equal(writes,1);assert.deepEqual(published,[{revision:2}]);
});
test('confirmed write remains successful when refresh fails; ambiguous write is never retried',async()=>{
 const session=createSession({snapshot:async()=>{throw Error('offline');}});const errors=[];
 assert.equal(await session.write(async()=>42,assert.fail,e=>errors.push(e.message)),42);
 await assert.rejects(session.write(async()=>{throw new ApiError('timeout','Timeout');},assert.fail,e=>errors.push(e.message)),/incierto/);
 assert.deepEqual(errors,['offline','offline']);
});

import executionModule from '../../../.web-api-test/apps/web/src/api/execution.js';
const {executionMutations}=executionModule;
const serverTask={id:'task-1',projectId:'project-1',title:'Tarea',description:'',agentId:'developer',priority:'medium',status:'pending',result:''};
const serverPlan={projectId:'project-1',reviewerId:'qa',objective:'Objetivo',scope:'',tasks:[serverTask]};
const serverProposal={plan:serverPlan,token:'a'.repeat(64)};
function serverRun(phase='review',retries=0){
 return {id:'run-1',plan:serverPlan,phase,index:['final','completed'].includes(phase)?1:0,retries,message:phase,createdAt:'2026-12-06',updatedAt:'2026-12-06',steps:[{id:'step-1',taskId:serverTask.id,position:0,agentId:'developer',title:'Tarea',description:'',priority:'medium',status:phase==='review'?'review':'working',retries,result:'Resultado'}],approvals:[{id:'approval-1',stepId:null,kind:'plan',decision:'approved',attempt:0,decidedAt:'2026-12-06',note:''}]};
}
test('orchestrator uses exact server proposal and explicit approval, never sends a modified plan',async()=>{
 const calls=[];
 const api=createApi({fetcher:async(url,init)=>{calls.push([url,init.method,init.body===undefined?undefined:JSON.parse(init.body)]);return json(url.endsWith('/plan')?serverProposal:serverRun('running'));}});
 const ops=executionMutations(api);
 const p=await ops.propose('project-1');
 assert.deepEqual(p,serverProposal);
 assert.equal(calls.length,1);
 assert.equal((await ops.start(p)).phase,'running');
 assert.deepEqual(calls,[['/api/v1/projects/project-1/plan','POST',undefined],['/api/v1/executions','POST',{projectId:'project-1',token:serverProposal.token,approved:true}]]);
});
test('orchestrator rejects invalid proposal, mismatched run and malformed execution',async()=>{
 const bad=executionMutations({propose:async()=>({...serverProposal,token:'bad'})});
 await assert.rejects(bad.propose('project-1'),e=>e.kind==='protocol');
 await assert.rejects(executionMutations({start:async()=>({...serverRun(),plan:{...serverPlan,objective:'Changed'}})}).start(serverProposal),e=>e.kind==='protocol');
 await assert.rejects(executionMutations({control:async()=>({...serverRun('paused'),id:'other'})}).control(serverRun('running'),'pause'),e=>e.kind==='protocol');
 await assert.rejects(executionMutations({control:async()=>({})}).control(serverRun('running'),'pause'),e=>e.kind==='protocol');
});
test('QA sends exact step and attempt, rejects invalid local phase, never auto retries',async()=>{
 const calls=[];
 const ops=executionMutations({review:async(id,input)=>{calls.push([id,input]);return serverRun('running',1);}});
 await ops.review(serverRun('review',1),false);
 assert.deepEqual(calls,[['run-1',{stepId:'step-1',attempt:1,approve:false}]]);
 await assert.rejects(ops.review(serverRun('paused'),true),/no disponible/);
 await assert.rejects(ops.review({...serverRun('review',1),steps:serverRun().steps},true),/no disponible/);
 assert.equal(calls.length,1);
});
test('execution control enforces allowed phases and returns confirmed terminal state',async()=>{
 const calls=[];
 const next={pause:'paused',resume:'running',cancel:'cancelled',finish:'completed'};
 const ops=executionMutations({control:async(id,action)=>{calls.push([id,action]);return serverRun(next[action]);}});
 assert.equal((await ops.control(serverRun('running'),'pause')).phase,'paused');
 assert.equal((await ops.control(serverRun('paused'),'resume')).phase,'running');
 assert.equal((await ops.control(serverRun('blocked',2),'cancel')).phase,'cancelled');
 assert.equal((await ops.control(serverRun('final'),'finish')).phase,'completed');
 await assert.rejects(ops.control(serverRun('running'),'finish'),/no permitida/);
 await assert.rejects(ops.control(serverRun('completed'),'cancel'),/no permitida/);
 assert.equal(calls.length,4);
});
