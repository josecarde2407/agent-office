import type {Agent} from './agents';
export const taskStatuses=['pending','working','review','done','blocked'] as const;
export type TaskStatus=typeof taskStatuses[number];
export const statusLabels:Record<TaskStatus,string>={pending:'Pendiente',working:'En progreso',review:'En revisión',done:'Completado',blocked:'Bloqueado'};
export const priorities=['low','medium','high'] as const;
export type Priority=typeof priorities[number];
export const priorityLabels:Record<Priority,string>={low:'Baja',medium:'Media',high:'Alta'};
export type Project={id:string;name:string;objective:string;scope:string};
export type Task={id:string;projectId:string;title:string;description:string;agentId:string;priority:Priority;status:TaskStatus;result:string};
export type History={id:string;projectId:string;time:string;message:string};
export type Workspace={projects:Project[];tasks:Task[];history:History[]};
export const emptyWorkspace=():Workspace=>({projects:[],tasks:[],history:[]});
const str=(v:unknown,max:number,required=false):v is string=>typeof v==='string'&&v.length<=max&&(!required||v.trim().length>0);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const unique=(a:{id:string}[])=>new Set(a.map(x=>x.id)).size===a.length;
export function validProject(v:unknown):v is Project{return obj(v)&&str(v.id,100,true)&&str(v.name,100,true)&&str(v.objective,2000,true)&&str(v.scope,4000);}
export function validTask(v:unknown):v is Task{return obj(v)&&str(v.id,100,true)&&str(v.projectId,100,true)&&str(v.title,120,true)&&str(v.description,4000)&&str(v.agentId,100)&&priorities.includes(v.priority as Priority)&&taskStatuses.includes(v.status as TaskStatus)&&str(v.result,4000);}
export function validHistory(v:unknown):v is History{return obj(v)&&str(v.id,100,true)&&str(v.projectId,100,true)&&str(v.time,100,true)&&str(v.message,500,true);}
export function isWorkspace(v:unknown):v is Workspace{
 if(!obj(v)||!Array.isArray(v.projects)||!Array.isArray(v.tasks)||!Array.isArray(v.history)||!v.projects.every(validProject)||!v.tasks.every(validTask)||!v.history.every(validHistory))return false;
 const data:Workspace={projects:v.projects,tasks:v.tasks,history:v.history};
 return unique(data.projects)&&unique(data.tasks)&&unique(data.history)&&!data.tasks.some(t=>!data.projects.some(p=>p.id===t.projectId))&&!data.history.some(h=>!data.projects.some(p=>p.id===h.projectId));
}
export function progress(tasks:Task[]){return tasks.length?Math.round(100*tasks.filter(t=>t.status==='done').length/tasks.length):0;}
export type DomainContext={newId:()=>string;now:()=>string};
export function record(data:Workspace,projectId:string,message:string,context:DomainContext):Workspace{
 return {...data,history:[{id:context.newId(),projectId,time:context.now(),message},...data.history].slice(0,500)};
}

export function taskAssignmentError(t:Task,data:Workspace,agents:Agent[]):string{
 const agent=agents.find(a=>a.id===t.agentId);
 const previous=data.tasks.find(x=>x.id===t.id);
 if(t.agentId&&!agent?.active&&t.agentId!==previous?.agentId)return 'Selecciona un agente activo o deja la tarea sin asignar.';
 if(t.status==='working'&&!agent?.active)return 'Para iniciar una tarea asigna un agente activo.';
 if(t.status==='working'&&data.tasks.some(x=>x.id!==t.id&&x.agentId===t.agentId&&x.status==='working'))return 'El agente ya tiene una tarea en progreso.';
 return '';
}
export function blockInactiveAssignments(data:Workspace,agents:Agent[],context:DomainContext):Workspace{
 const changed=data.tasks.filter(t=>t.status==='working'&&!agents.some(a=>a.id===t.agentId&&a.active));
 if(!changed.length)return data;
 let updated:Workspace={...data,tasks:data.tasks.map(t=>changed.some(x=>x.id===t.id)?{...t,status:'blocked'}:t)};
 for(const t of changed)updated=record(updated,t.projectId,'Tarea bloqueada por desactivación: '+t.title,context);
 return updated;
}
