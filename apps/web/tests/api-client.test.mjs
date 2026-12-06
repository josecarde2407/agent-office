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
