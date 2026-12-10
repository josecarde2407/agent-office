import type {Agent} from '../../../../packages/domain/src/agents';
import type {Workspace,Project,Task,History} from '../../../../packages/domain/src/projects';
import type {Plan,Run} from '../../../../packages/domain/src/orchestrator';
import {isAgentCatalog} from '../../../../packages/domain/src/agents';
import {isWorkspace,validTask} from '../../../../packages/domain/src/projects';

export type ServerWorkspace=Workspace&{agents:Agent[]};
export type ImportSource=ServerWorkspace;
export type ImportKind='agents'|'projects'|'tasks'|'history';
export type ImportPreview={token:string;mapping:Record<ImportKind,{sourceId:string;targetId:string;action:'insert'|'reuse'}[]>;counts:Record<ImportKind,{insert:number;reuse:number}>;resetTasks:number};
export type Proposal={plan:Plan;token:string};
export type ExecutionStep=Pick<Task,'agentId'|'title'|'description'|'priority'|'status'|'result'>&{id:string;taskId:string;position:number;retries:number};
export type Approval={id:string;stepId:string|null;kind:'plan'|'qa'|'final';decision:'approved'|'rejected';attempt:number;decidedAt:string;note:string};
export type Execution=Run&{id:string;createdAt:string;updatedAt:string;steps:ExecutionStep[];approvals:Approval[]};
export type Snapshot={workspace:ServerWorkspace;execution:Execution|null};
export type AgentInput=Omit<Agent,'id'>;
export type ProjectInput=Omit<Project,'id'>;
export type TaskInput=Omit<Task,'id'|'projectId'>;
export type ExecutionAction='pause'|'resume'|'cancel'|'finish'|'review';
export type ReviewInput={stepId:string;attempt:number;approve:boolean};
const phases=['running','paused','review','final','completed','cancelled','blocked'];
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown):v is string=>typeof v==='string';
const integer=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
function isPlan(v:unknown):v is Plan{
 return object(v)&&text(v.projectId)&&text(v.reviewerId)&&text(v.objective)&&text(v.scope)&&Array.isArray(v.tasks)&&v.tasks.length>0&&v.tasks.length<=30&&v.tasks.every(validTask);
}
export function isServerWorkspace(v:unknown):v is ServerWorkspace{
 return object(v)&&isAgentCatalog(v.agents)&&isWorkspace(v);
}
export function isExecution(v:unknown):v is Execution{
 if(!object(v)||!isPlan(v.plan)||!text(v.id)||!text(v.phase)||!phases.includes(v.phase)||!integer(v.index,0,v.plan.tasks.length)||!integer(v.retries,0,2)||!text(v.message)||!text(v.createdAt)||!text(v.updatedAt)||!Array.isArray(v.steps)||v.steps.length!==v.plan.tasks.length||!Array.isArray(v.approvals))return false;
 const plan=v.plan;
 return v.steps.every((s,i)=>object(s)&&text(s.id)&&s.taskId===plan.tasks[i].id&&s.position===i&&s.agentId===plan.tasks[i].agentId&&integer(s.retries,0,2)&&validTask({...s,id:s.taskId,projectId:plan.projectId}))&&v.approvals.every(a=>object(a)&&text(a.id)&&(a.stepId===null||text(a.stepId))&&['plan','qa','final'].includes(String(a.kind))&&['approved','rejected'].includes(String(a.decision))&&integer(a.attempt,0,2)&&text(a.decidedAt)&&text(a.note));
}
export class ApiError extends Error{
 constructor(public kind:'http'|'network'|'timeout'|'aborted'|'protocol',message:string,public status?:number,public code?:string){super(message);this.name='ApiError';}
}
type Fetcher=typeof fetch;
type Options={fetcher?:Fetcher;timeoutMs?:number};
const pathId=encodeURIComponent;
export function createApi({fetcher=fetch,timeoutMs=8000}:Options={}){
 async function request<T>(method:string,path:string,body?:unknown,signal?:AbortSignal):Promise<T>{
  const controller=new AbortController();
  let timedOut=false;
  const abort=()=>controller.abort();
  if(signal?.aborted)abort();
  else signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>{timedOut=true;controller.abort();},timeoutMs);
  try{
   if(controller.signal.aborted)throw new ApiError('aborted','Consulta cancelada.');
   const res=await fetcher('/api/v1'+path,{method,signal:controller.signal,cache:'no-store',credentials:'same-origin',redirect:'error',headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const json:unknown=await res.json().catch(()=>undefined);
   if(controller.signal.aborted)throw new ApiError(timedOut?'timeout':'aborted',timedOut?'Tiempo de espera agotado.':'Consulta cancelada.');
   if(!res.ok){
    const err=object(json)&&object(json.error)?json.error:{};
    throw new ApiError('http',text(err.message)?err.message:'Error HTTP '+res.status,res.status,text(err.code)?err.code:undefined);
   }
   if(json===undefined)throw new ApiError('protocol','Respuesta API no válida.');
   return json as T;
  }catch(error){
   if(error instanceof ApiError)throw error;
   if(timedOut)throw new ApiError('timeout','Tiempo de espera agotado.');
   if(controller.signal.aborted)throw new ApiError('aborted','Consulta cancelada.');
   throw new ApiError('network','No se pudo conectar con el backend.');
  }finally{
   clearTimeout(timer);signal?.removeEventListener('abort',abort);
  }
 }
 return {
  async snapshot(signal?:AbortSignal):Promise<Snapshot>{
   const ready=await request<unknown>('GET','/ready',undefined,signal);
   if(!object(ready)||ready.status!=='ok'||ready.database!=='ok'||ready.schemaVersion!==2)throw new ApiError('protocol','Backend incompatible: se requiere esquema SQLite 2.');
   const workspace=await request<unknown>('GET','/workspace',undefined,signal);
   if(!isServerWorkspace(workspace))throw new ApiError('protocol','Workspace recibido no válido.');
   const execution=await request<unknown>('GET','/executions/active',undefined,signal);
   if(execution!==null&&!isExecution(execution))throw new ApiError('protocol','Ejecución recibida no válida.');
   return {workspace,execution};
  },
  previewImport:(source:ImportSource)=>request<ImportPreview>('POST','/imports/preview',{source}),
  commitImport:(source:ImportSource,token:string)=>request<ImportPreview>('POST','/imports/commit',{source,token,approved:true}),
  workspace:(signal?:AbortSignal)=>request<ServerWorkspace>('GET','/workspace',undefined,signal),
  agents:(signal?:AbortSignal)=>request<Agent[]>('GET','/agents',undefined,signal),
  saveAgent:(input:AgentInput,id?:string)=>request<Agent>(id?'PATCH':'POST',id?'/agents/'+pathId(id):'/agents',input),
  saveProject:(input:ProjectInput,id?:string)=>request<Project>(id?'PATCH':'POST',id?'/projects/'+pathId(id):'/projects',input),
  saveTask:(projectId:string,input:TaskInput,id?:string)=>request<Task>(id?'PATCH':'POST',id?'/tasks/'+pathId(id):'/projects/'+pathId(projectId)+'/tasks',input),
  history:(projectId:string,signal?:AbortSignal)=>request<History[]>('GET','/projects/'+pathId(projectId)+'/history',undefined,signal),
  propose:(projectId:string)=>request<Proposal>('POST','/projects/'+pathId(projectId)+'/plan'),
  start:(projectId:string,token:string)=>request<Execution>('POST','/executions',{projectId,token,approved:true}),
  execution:(id:string,signal?:AbortSignal)=>request<Execution>('GET','/executions/'+pathId(id),undefined,signal),
  control:(id:string,action:Exclude<ExecutionAction,'review'>)=>request<Execution>('POST','/executions/'+pathId(id)+'/'+action,action==='finish'?{approved:true}:undefined),
  review:(id:string,input:ReviewInput)=>request<Execution>('POST','/executions/'+pathId(id)+'/review',input)
 };
}
export type Api=ReturnType<typeof createApi>;
