import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildServer} from '../src/server.mjs';
import {openDatabase} from '../../../packages/persistence/src/database.mjs';
import domain from '../src/domain.mjs';
function fixture(t){
 let db;
 const {app}=buildServer({env:{AO_DATABASE_PATH:':memory:'},databaseFactory:p=>(db=openDatabase(p))});
 t.after(()=>app.close());
 async function req(method,url,payload,status=200){
  const res=await app.inject({method,url:'/api/v1'+url,...(payload===undefined?{}:{payload})});
  assert.equal(res.statusCode,status,res.body);return res.json();
 }
 return {req,db};
}
const source=()=>({agents:structuredClone(domain.agents),projects:[{id:'local-project',name:'Local',objective:'Objetivo',scope:''}],tasks:[{id:'local-task',projectId:'local-project',title:'Tarea',description:'',agentId:'developer',priority:'medium',status:'review',result:'Simulado'}],history:[{id:'local-history',projectId:'local-project',time:'2026-12-06T00:00:00Z',message:'Historial demo'}]});
const preview=(req,s,status=200)=>req('POST','/imports/preview',{source:s},status);
const commit=(req,s,p,status=200,approved=true)=>req('POST','/imports/commit',{source:s,token:p.token,approved},status);
test('preview is read-only, import remaps references, reuses defaults, preserves originals and does not duplicate',async t=>{
 const {req,db}=fixture(t),s=source(),before=await req('GET','/workspace');
 const p=await preview(req,s);
 assert.deepEqual(await req('GET','/workspace'),before);
 assert.equal(p.counts.agents.reuse,5);assert.equal(p.resetTasks,1);
 await commit(req,s,p,400,false);
 const result=await commit(req,s,p);
 const data=await req('GET','/workspace');
 assert.deepEqual(data.agents,before.agents);
 assert.equal(data.projects[0].id,result.mapping.projects[0].targetId);
 assert.equal(data.tasks[0].projectId,data.projects[0].id);
 assert.equal(data.tasks[0].agentId,'developer');assert.equal(data.tasks[0].status,'pending');
 assert.equal(data.history[0].projectId,data.projects[0].id);
 assert.equal(db.prepare('SELECT event_type FROM activity_logs').get().event_type,'import.local.history');
 assert.equal(db.prepare('SELECT count(*) AS n FROM executions').get().n,0);
 await commit(req,s,p,409);
 const again=await preview(req,s);assert.ok(Object.values(again.counts).every(c=>c.insert===0));
 await commit(req,s,again);assert.deepEqual(await req('GET','/workspace'),data);
});
test('changed local identities conflict instead of overwriting imported records; original IDs preserved',async t=>{
 const {req}=fixture(t),s=source();s.agents[0].name='Local coordinator';
 const p=await preview(req,s);assert.equal(p.counts.agents.insert,1);
 await commit(req,s,p);
 const data=await req('GET','/workspace');assert.equal(data.agents.find(a=>a.id==='coordinator').name,domain.agents[0].name);
 s.projects[0].name='Changed';await preview(req,s,409);assert.deepEqual(await req('GET','/workspace'),data);
});
test('invalid references, duplicate IDs, stale preview and active execution fail closed',async t=>{
 const {req}=fixture(t),s=source();
 await preview(req,{...s,tasks:[{...s.tasks[0],agentId:'missing'}]},400);
 await preview(req,{...s,projects:[s.projects[0],s.projects[0]]},400);
 const p=await preview(req,s);
 const server=await req('POST','/projects',{name:'Server',objective:'Objective'},201);
 await commit(req,s,p,409);
 const fresh=await preview(req,s);
 const proposal=await req('POST','/projects/'+server.id+'/plan');
 await req('POST','/executions',{projectId:server.id,token:proposal.token,approved:true},201);
 await preview(req,s,409);await commit(req,s,fresh,409);
});
test('late SQL error rolls back all imported rows',async t=>{
 const {req,db}=fixture(t),s=source();s.agents[0].name='Local coordinator';
 const before=await req('GET','/workspace'),p=await preview(req,s);
 db.exec("CREATE TRIGGER reject_import BEFORE INSERT ON activity_logs BEGIN SELECT RAISE(ABORT,'test rollback'); END");
 await commit(req,s,p,500);
 assert.deepEqual(await req('GET','/workspace'),before);
 db.exec('DROP TRIGGER reject_import');
 await commit(req,s,await preview(req,s));
 assert.equal((await req('GET','/workspace')).tasks.length,1);
});

test('imported agent identity cannot alias two source records',async t=>{
 const {req}=fixture(t),s=source();
 s.agents[0].name='Local coordinator';
 const p=await preview(req,s);await commit(req,s,p);
 const target=p.mapping.agents.find(a=>a.sourceId==='coordinator').targetId;
 const stored=(await req('GET','/agents')).find(a=>a.id===target);
 s.agents.push(stored);
 const before=await req('GET','/workspace');
 await preview(req,s,409);
 assert.deepEqual(await req('GET','/workspace'),before);
});
