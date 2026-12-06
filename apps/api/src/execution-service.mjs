import { randomUUID, createHash } from 'node:crypto';
import domain from './domain.mjs';
import { EntityError } from './entity-service.mjs';
import { createEntityRepository } from '../../../packages/persistence/src/entities.mjs';
import { createExecutionRepository } from '../../../packages/persistence/src/executions.mjs';

const conflict = message => new EntityError(409,'CONFLICT',message);
const invalid = message => new EntityError(400,'BAD_REQUEST',message);
const missing = message => new EntityError(404,'NOT_FOUND',message);
const defaultContext={newId:randomUUID,now:()=>new Date().toISOString()};
// Only a server-generated proposal can be accepted. Deterministic IDs and digest
// bind the approval to the exact current proposal and relevant catalog/workspace.
function proposal(project,data,agents,revision) {
  const fingerprint=createHash('sha256').update(JSON.stringify({project,tasks:data.tasks,agents,revision})).digest('hex');
  let sequence=0;
  const plan=domain.propose(project,data,agents,{newId:()=> 'plan-'+createHash('sha256').update(fingerprint+':'+sequence++).digest('hex'),now:()=>''});
  const token=createHash('sha256').update(JSON.stringify({fingerprint,plan})).digest('hex');
  return {plan,token};
}
export function createExecutionService(db,{context=defaultContext}={}) {
  const entities=createEntityRepository(db), runs=createExecutionRepository(db);
  function get(id){const run=runs.get(id);if(!run)throw missing('Ejecución no encontrada.');return run;}
  function assertRecoverable(run,data){
    const fail=()=>{throw Error('Inconsistent persisted execution');};
    if(!Array.isArray(run.plan.tasks)||run.plan.tasks.length!==run.steps.length||
       run.plan.tasks.some((t,i)=>!domain.validTask(t)||t.projectId!==run.plan.projectId||t.id!==run.steps[i].taskId||t.agentId!==run.steps[i].agentId||t.title!==run.steps[i].title||t.description!==run.steps[i].description||t.priority!==run.steps[i].priority))fail();
    if(run.approvals.filter(a=>a.kind==='plan'&&a.decision==='approved').length!==1)fail();
    if(run.approvals.some(a=>a.kind==='final'))fail();
    for(const step of run.steps){
      const task=data.tasks.find(t=>t.id===step.taskId);
      if(!task||task.projectId!==run.plan.projectId||task.agentId!==step.agentId||task.title!==step.title||task.description!==step.description||task.priority!==step.priority||task.status!==step.status||task.result!==step.result)fail();
      const decisions=run.approvals.filter(a=>a.kind==='qa'&&a.stepId===step.id);
      if(step.position<run.index&&(step.status!=='done'||decisions.length!==step.retries+1||decisions.some((a,i)=>a.attempt!==i||a.decision!==(i===step.retries?'approved':'rejected'))))fail();
      if(step.position>run.index&&(step.status!=='pending'||step.retries!==0||decisions.length))fail();
      if(step.position===run.index){
        if(step.retries!==run.retries||decisions.some(a=>a.decision==='approved'))fail();
        const exhausted=run.phase==='blocked'&&run.retries===domain.MAX_RETRIES&&decisions.length===domain.MAX_RETRIES+1;
        const expected=exhausted?domain.MAX_RETRIES+1:run.retries;
        if(decisions.length!==expected||decisions.some((a,i)=>a.attempt!==i||a.decision!=='rejected'))fail();
        if((run.phase==='running'||run.phase==='paused')&&!['pending','working'].includes(step.status))fail();
        if(run.phase==='review'&&step.status!=='review')fail();
        if(run.phase==='blocked'&&step.status!=='blocked')fail();
      }
    }
    if((run.phase==='final')!==(run.index===run.steps.length))fail();
  }
  function applyData(before,after,id,event){
    const old=new Map(before.tasks.map(t=>[t.id,t]));
    for(const t of after.tasks){
      if(!domain.validTask(t))throw invalid('Tarea del plan inválida.');
      if(!old.has(t.id))entities.insertTask(t);
      else if(JSON.stringify(old.get(t.id))!==JSON.stringify(t))entities.updateTask(t);
    }
    const prior=new Set(before.history.map(h=>h.id));
    for(const h of after.history.filter(h=>!prior.has(h.id)).reverse()){
      if(!domain.validHistory(h))throw invalid('Historial inválido.');
      runs.log(id,h,event);
    }
  }
  function transition(id,action,input={},insideTransaction=false){
    const {approve,stepId,attempt,approved}=input??{};
    const execute=()=>{
      const previous=get(id);
      const allowed={pause:['running'],resume:['paused'],review:['review'],finish:['final'],cancel:['running','paused','review','final','blocked'],tick:['running'],recover:['running']};
      if(!allowed[action]?.includes(previous.phase))throw conflict('Acción no permitida en la fase actual.');
      const before=entities.workspace();
      assertRecoverable(previous,before);
      let next;
      const run={plan:previous.plan,phase:previous.phase,index:previous.index,retries:previous.retries,message:previous.message};
      if(action==='review'){
        if(typeof approve!=='boolean')throw invalid('Se requiere decisión QA explícita.');
        const step=previous.steps[previous.index];
        if(!step||step.id!==stepId||previous.retries!==attempt)throw conflict('La revisión ya cambió. Consulta el estado actual.');
        next=domain.review(run,before,approve,context);
        runs.approve(id,step.id,'qa',approve?'approved':'rejected',attempt,context.now(),context.newId);
      }else if(action==='finish'){
        if(approved!==true)throw invalid('Se requiere aprobación final explícita.');
        next=domain.finishRun(run,before,context);
        runs.approve(id,null,'final','approved',0,context.now(),context.newId);
      }else if(action==='pause'||action==='recover'){
        next=domain.pauseRun(run,before,context);
        if(action==='recover'){
          next.run={...next.run,message:'Ejecución recuperada en pausa. Reanuda para continuar.'};
          next.data=domain.record(before,run.plan.projectId,'Ejecución recuperada en pausa tras reinicio.',context);
        }
      }else if(action==='resume')next=domain.resumeRun(run,before,context);
      else if(action==='cancel')next=domain.stopRun(run,before,context);
      else next=domain.tick(run,before,entities.agents(),context);
      applyData(before,next.data,id,'execution.'+action);
      runs.update(id,next.run,context.now(),next.data,previous);
      return get(id);
    };
    return insideTransaction?execute():entities.transaction(execute);
  }
  return {
    plan(projectId){
      return entities.transaction(()=>{
        if(runs.active())throw conflict('Existe una ejecución activa.');
        const project=entities.project(projectId);
        if(!project)throw missing('Proyecto no encontrado.');
        const data=entities.workspace(),agents=entities.agents();
        const result=proposal(project,data,agents,runs.revision());
        const reason=domain.planError(result.plan,data,agents);
        if(reason)throw conflict(reason);
        if(result.plan.tasks.some(t=>!domain.validTask(t)))throw invalid('Tarea del plan inválida.');
        return result;
      });
    },
    start({projectId,token,approved}){
      return entities.transaction(()=>{
        if(approved!==true)throw invalid('Se requiere aprobación humana explícita.');
        if(runs.active())throw conflict('Existe una ejecución activa.');
        const project=entities.project(projectId);
        if(!project)throw missing('Proyecto no encontrado.');
        const before=entities.workspace(),agents=entities.agents();
        const proposed=proposal(project,before,agents,runs.revision());
        if(proposed.token!==token)throw conflict('El plan cambió. Genera y revisa otro plan.');
        if(proposed.plan.tasks.some(t=>!domain.validTask(t)))throw invalid('Tarea del plan inválida.');
        const next=domain.startRun(proposed.plan,before,agents,context);
        if('error' in next)throw conflict(next.error);
        const id=context.newId();
        // Tasks must exist before inserting step FKs; history needs the run FK.
        const old=new Map(before.tasks.map(t=>[t.id,t]));
        for(const t of next.data.tasks){
          if(!domain.validTask(t))throw invalid('Tarea inválida.');
          if(!old.has(t.id))entities.insertTask(t);
          else if(JSON.stringify(old.get(t.id))!==JSON.stringify(t))entities.updateTask(t);
        }
        runs.insert(id,next.run,context.now(),next.data,context.newId);
        runs.approve(id,null,'plan','approved',0,context.now(),context.newId);
        const prior=new Set(before.history.map(h=>h.id));
        for(const h of next.data.history.filter(h=>!prior.has(h.id)).reverse()){
          if(!domain.validHistory(h))throw invalid('Historial inválido.');
          runs.log(id,h,'execution.start');
        }
        return get(id);
      });
    },
    get:id=>entities.transaction(()=>get(id)),
    active:()=>entities.transaction(()=>{const id=runs.active();return id?get(id):null;}),
    action:transition,
    recover(){
      return entities.transaction(()=>{const id=runs.active();if(!id)return null;const run=get(id);assertRecoverable(run,entities.workspace());return run.phase==='running'?transition(id,'recover',{},true):run;});
    },
    tick(id){
      return entities.transaction(()=>{if(runs.active()!==id)return null;const run=get(id);return run.phase==='running'?transition(id,'tick',{},true):run;});
    }
  };
}
