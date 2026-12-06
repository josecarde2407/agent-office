import {agents,isAgentCatalog,emptyWorkspace,isWorkspace,progress,taskAssignmentError,blockInactiveAssignments,propose,planError,startRun,tick,review,pauseRun,resumeRun,stopRun,finishRun,MAX_RETRIES,type DomainContext,type Project,type Task,type Workspace,type Run} from '../src/index';

let nextId=0;
const context:DomainContext={newId:()=>`test-${++nextId}`,now:()=>'2026-01-01T00:00:00.000Z'};
function assert(condition:unknown,message:string):asserts condition{if(!condition)throw Error(message);}
function equal(actual:unknown,expected:unknown,message:string){assert(actual===expected,message+': '+String(actual)+' !== '+String(expected));}
const project:Project={id:'p1',name:'Prueba',objective:'Dashboard SQL',scope:''};
const other:Project={...project,id:'p2',name:'Otro'};
const data:Workspace={...emptyWorkspace(),projects:[project,other]};
const plan=propose(project,data,agents,context);
const first=plan.tasks[0];
assert(isAgentCatalog(agents),'initial catalog');
assert(!isAgentCatalog([...agents,agents[0]]),'duplicate agents');
assert(isWorkspace(data),'workspace');
assert(!isWorkspace({...data,tasks:[{...first,projectId:'missing'}]}),'orphan task');
equal(plan.tasks.length,3,'generated tasks');
equal(plan.tasks[1].agentId,'data','specialist');
equal(planError(plan,data,agents),'','valid plan');
const existing={...data,tasks:[first]};
equal(propose(project,existing,agents,context).tasks[0].id,first.id,'reuse task');
const unrelated:Task={...first,id:'external',projectId:other.id,agentId:'coordinator',status:'working'};
equal(planError(plan,{...data,tasks:[unrelated]},agents),'','unrelated agent allowed');
assert(planError(plan,{...data,tasks:[{...unrelated,agentId:first.agentId}]},agents),'shared worker conflict');
assert(planError(plan,{...data,tasks:[{...unrelated,agentId:plan.reviewerId}]},agents),'QA conflict');
assert(planError(plan,data,agents.map(a=>a.id===plan.reviewerId?{...a,active:false}:a)),'inactive QA');
assert('error' in startRun({...plan,reviewerId:''},data,agents,context),'invalid start rejected');
assert(taskAssignmentError({...first,status:'working'},{...data,tasks:[{...unrelated,agentId:first.agentId}]},agents),'manual double assignment');
const started=startRun(plan,data,agents,context);
assert(!('error' in started),'valid start');
let run:Run=started.run,w=started.data;
equal(w.tasks[0].status,'working','immediate first tick');
equal(data.tasks.length,0,'input not mutated');
equal(w.history.length,2,'approval and start events');
assert(w.history.every(h=>h.time===context.now()),'injected timestamps');
assert(isWorkspace(w),'accepted workspace valid');
const blocked=blockInactiveAssignments(w,agents.map(a=>a.id===first.agentId?{...a,active:false}:a),context);
equal(blocked.tasks[0].status,'blocked','inactive assignment');
const paused=pauseRun(run,w,context);
equal(paused.run.phase,'paused','pause');
equal(tick(paused.run,paused.data,agents,context).data,paused.data,'paused tick no-op');
const resumed=resumeRun(paused.run,paused.data,context);
equal(resumed.run.phase,'running','resume');
const reviewing=tick(resumed.run,resumed.data,agents,context);
equal(reviewing.run.phase,'review','review');
equal(tick(reviewing.run,reviewing.data,agents,context).data,reviewing.data,'await human QA');
const approved=review(reviewing.run,reviewing.data,true,context);
equal(progress(approved.data.tasks),33,'progress');
const next=tick(approved.run,approved.data,agents,context);
const nextReview=tick(next.run,next.data,agents,context);
const stopped=stopRun(nextReview.run,nextReview.data,context);
equal(stopped.run.phase,'cancelled','cancel');
equal(stopped.data.tasks[0].status,'done','completed retained');
equal(stopped.data.tasks[1].status,'pending','review returned to pending');
equal(stopRun(stopped.run,stopped.data,context).data,stopped.data,'cancel terminal no-op');
run=reviewing.run;w=reviewing.data;
for(let i=0;i<MAX_RETRIES;i++){const retry=review(run,w,false,context);equal(retry.run.retries,i+1,'retry counter');const work=tick(retry.run,retry.data,agents,context);const qa=tick(work.run,work.data,agents,context);run=qa.run;w=qa.data;}
const rejected=review(run,w,false,context);
equal(rejected.run.phase,'blocked','third rejection blocks');
equal(rejected.data.tasks[0].status,'blocked','blocked task');
run=reviewing.run;w=reviewing.data;
for(let i=0;i<plan.tasks.length;i++){const ok=review(run,w,true,context);run=ok.run;w=ok.data;if(run.phase==='running'){const work=tick(run,w,agents,context);const qa=tick(work.run,work.data,agents,context);run=qa.run;w=qa.data;}}
equal(run.phase,'final','await final approval');
equal(progress(w.tasks),100,'all done');
const final=finishRun(run,w,context);
equal(final.run.phase,'completed','close');
equal(tick(final.run,final.data,agents,context).data,final.data,'closed tick no-op');
equal(finishRun(started.run,started.data,context).data,started.data,'premature close no-op');

