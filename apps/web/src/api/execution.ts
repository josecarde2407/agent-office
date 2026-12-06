import {ApiError,isExecution,type Api,type Execution,type Proposal,type ExecutionAction} from './client';
import {validTask} from '../projects';

// Server proposal is immutable: the token covers the exact server plan.
export function executionMutations(api:Api){
 function checked(value:unknown,id?:string):Execution{
  if(!isExecution(value)||(id!==undefined&&value.id!==id))throw new ApiError('protocol','Respuesta de ejecución no válida.');
  return value;
 }
 return {
  async propose(projectId:string):Promise<Proposal>{
   const value=await api.propose(projectId);
   if(!value||typeof value.token!=='string'||!(/^[a-f0-9]{64}$/).test(value.token)||!value.plan||value.plan.projectId!==projectId||typeof value.plan.reviewerId!=='string'||typeof value.plan.objective!=='string'||typeof value.plan.scope!=='string'||!Array.isArray(value.plan.tasks)||value.plan.tasks.length<1||value.plan.tasks.length>30||!value.plan.tasks.every(t=>validTask(t)&&t.projectId===projectId))throw new ApiError('protocol','Propuesta del servidor no válida.');
   return value;
  },
  async start(proposal:Proposal){
   const run=checked(await api.start(proposal.plan.projectId,proposal.token));
   if(run.plan.projectId!==proposal.plan.projectId||JSON.stringify(run.plan)!==JSON.stringify(proposal.plan))throw new ApiError('protocol','La ejecución no corresponde al plan aprobado.');
   return run;
  },
  async control(run:Execution,action:Exclude<ExecutionAction,'review'>){
   const phases={pause:['running'],resume:['paused'],cancel:['running','paused','review','final','blocked'],finish:['final']};
   if(!phases[action].includes(run.phase))throw new Error('Acción no permitida en la fase actual.');
   return checked(await api.control(run.id,action),run.id);
  },
  async review(run:Execution,approve:boolean){
   const step=run.steps[run.index];
   if(run.phase!=='review'||!step||step.retries!==run.retries)throw new Error('Revisión QA no disponible.');
   return checked(await api.review(run.id,{stepId:step.id,attempt:run.retries,approve}),run.id);
  }
 };
}
