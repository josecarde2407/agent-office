import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import domain from './domain.mjs';
import { EntityError } from './entity-service.mjs';
import { createEntityRepository } from '../../../packages/persistence/src/entities.mjs';
import { createExecutionRepository } from '../../../packages/persistence/src/executions.mjs';

const conflict = message => new EntityError(409,'CONFLICT',message);
const invalid = message => new EntityError(400,'BAD_REQUEST',message);
const missing = message => new EntityError(404,'NOT_FOUND',message);
const terminal = phase => phase==='completed'||phase==='cancelled';
const defaultContext={newId:randomUUID,now:()=>new Date().toISOString()};
// Only a server-generated proposal can be accepted. Deterministic IDs and digest
// bind the approval to the exact current proposal and relevant catalog/workspace.
function proposal(project,data,agents) {
  const fingerprint=createHash('sha256').update(JSON.stringify({project,tasks:data.tasks,agents})).digest('hex');
  let sequence=0;
  const plan=domain.propose(project,data,agents,{newId:()=> 'plan-'+createHash('sha256').update(fingerprint+':'+sequence++).digest('hex'),now:()=>''});
  const token=createHash('sha256').update(JSON.stringify({fingerprint,plan})).digest('hex');
  return {plan,token};
}
export function createExecutionService(db,{context=defaultContext}={}) {
  const entities=createEntityRepository(db), runs=createExecutionRepository(db);
  function get(id){const run=runs.get(id);if(!run)throw missing('Ejecución no encontrada.');return run;}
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
  function transition(id,action,{approve,stepId,attempt}={}){
    return entities.transaction(()=>{
      const previous=get(id);
      const allowed={pause:['running'],resume:['paused'],review:['review'],finish:['final'],cancel:['running','paused','review','final','blocked'],tick:['running'],recover:['running']};
      if(!allowed[action].includes(previous.phase))throw conflict('Acción no permitida en la fase actual.');
      const before=entities.workspace();
      let next;
      const run={plan:previous.plan,phase:previous.phase,index:previous.index,retries:previous.retries,message:previous.message};
      if(action==='review'){
        const step=previous.steps[previous.index];
        if(!step||step.id!==stepId||previous.retries!==attempt)throw conflict('La revisión ya cambió. Consulta el estado actual.');
        next=domain.review(run,before,approve,context);
        runs.approve(id,step.id,'qa',approve?'approved':'rejected',attempt,context.now(),context.newId);
      }else if(action==='finish'){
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
    });
  }
  return {
    plan(projectId){
      return entities.transaction(()=>{
        if(runs.active())throw conflict('Existe una ejecución activa.');
        const project=entities.project(projectId);
        if(!project)throw missing('Proyecto no encontrado.');
        const data=entities.workspace(),agents=entities.agents();
        const result=proposal(project,data,agents);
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
        const proposed=proposal(project,before,agents);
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
      const id=runs.active();
      if(!id)return null;
      const run=get(id);
      return run.phase==='running'?transition(id,'recover'):run;
    },
    tick(){
      const id=runs.active();
      if(!id)return null;
      const run=get(id);
      return run.phase==='running'?transition(id,'tick'):run;
    }
  };
}
