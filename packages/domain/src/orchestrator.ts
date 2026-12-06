import type {Agent} from './agents';
import {record,type Workspace,type Project,type Task,type DomainContext} from './projects';

export const MAX_TASKS=30;
export const MAX_RETRIES=2;
export type Plan={projectId:string;tasks:Task[];reviewerId:string;objective:string;scope:string};
export type Run={plan:Plan;phase:'running'|'paused'|'review'|'final'|'completed'|'cancelled'|'blocked';index:number;retries:number;message:string};
const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const roles=[
 {id:'research',words:/investig|busqu|search|document|reutiliz/},
 {id:'developer',words:/desarroll|codigo|program|software|implement/},
 {id:'data',words:/datos|sql|oracle|postgres|report|analisis|bi\b/},
 {id:'qa',words:/\bqa\b|calidad|prueba|validacion|testing/},
 {id:'coordinator',words:/coordin|planific|deleg/}
];
function specialist(agents:Agent[],id:string):Agent|undefined{
 const role=roles.find(r=>r.id===id);
 return agents.find(a=>a.active&&a.id===id)||agents.find(a=>a.active&&role?.words.test(normalize(a.name+' '+a.role)));
}
function choose(agents:Agent[],t:Task):string{
 if(agents.some(a=>a.active&&a.id===t.agentId))return t.agentId;
 const role=roles.find(r=>r.words.test(normalize(t.title+' '+t.description)));
 return (specialist(agents,role?.id??'coordinator')??agents.find(a=>a.active&&a.id!=='qa')??agents.find(a=>a.active))?.id??'';
}
export function propose(project:Project,data:Workspace,agents:Agent[],context:DomainContext):Plan{
 const existing=data.tasks.filter(t=>t.projectId===project.id&&t.status!=='done');
 const make=(title:string,description:string,role:string):Task=>({id:context.newId(),projectId:project.id,title,description,agentId:specialist(agents,role)?.id??'',priority:'medium',status:'pending',result:''});
 const generated=[make('Search First: revisar soluciones existentes',project.objective,'research'),make('Preparar propuesta de solución',project.scope||project.objective,/sql|datos|reporte|inventario|\bbi\b/i.test(project.objective)?'data':'developer'),make('Validar entregable y criterios',project.objective,'qa')];
 const tasks=(existing.length?existing:generated).map(t=>({...t,agentId:choose(agents,t)}));
 return {projectId:project.id,tasks,reviewerId:specialist(agents,'qa')?.id??'',objective:project.objective,scope:project.scope};
}
export function planError(plan:Plan,data:Workspace,agents:Agent[]):string{
 const project=data.projects.find(p=>p.id===plan.projectId);
 if(!project||project.objective!==plan.objective||project.scope!==plan.scope)return 'El proyecto cambió. Genera otro plan.';
 if(!plan.tasks.length||plan.tasks.length>MAX_TASKS)return 'El plan debe contener entre 1 y '+MAX_TASKS+' tareas.';
 if(!agents.some(a=>a.id===plan.reviewerId&&a.active))return 'Se requiere un agente QA activo.';
 const unassigned=plan.tasks.find(t=>!agents.some(a=>a.id===t.agentId&&a.active));
 if(unassigned)return 'Asigna un agente activo a la tarea: '+unassigned.title+'.';
 const outstanding=data.tasks.filter(t=>t.projectId===plan.projectId&&t.status!=='done');
 if((outstanding.length||plan.tasks.some(t=>data.tasks.some(x=>x.id===t.id)))&& (outstanding.length!==plan.tasks.length||outstanding.some(t=>!plan.tasks.some(p=>p.id===t.id&&p.title===t.title&&p.description===t.description&&p.priority===t.priority&&p.status===t.status&&p.result===t.result))))return 'Las tareas cambiaron. Genera otro plan.';
 const active=data.tasks.filter(t=>t.status==='working'||t.status==='review');
 const own=active.find(t=>t.projectId===plan.projectId);
 if(own)return 'El proyecto tiene una tarea activa: '+own.title+'. Finalízala o devuélvela a Pendiente en el Kanban y genera otro plan.';
 const reserved=new Set([plan.reviewerId,...plan.tasks.map(t=>t.agentId)]);
 const conflict=active.find(t=>reserved.has(t.agentId));
 if(conflict){const agent=agents.find(a=>a.id===conflict.agentId);const other=data.projects.find(p=>p.id===conflict.projectId);return (agent?.name??conflict.agentId)+' está ocupado en '+(other?.name??'otro proyecto')+' con la tarea '+conflict.title+'. Libera al agente o cambia el responsable del plan.';}
 return '';
}
export function acceptPlan(plan:Plan,data:Workspace,context:DomainContext):Workspace{
 const ids=new Set(plan.tasks.map(t=>t.id));
 return record({...data,tasks:[...data.tasks.filter(t=>!ids.has(t.id)),...plan.tasks.map(t=>({...t,status:'pending' as const}))]},plan.projectId,'Plan aprobado por el usuario: '+plan.tasks.length+' tareas. QA asignado.',context);
}
export function updateTask(data:Workspace,run:Run,status:Task['status'],message:string,context:DomainContext,result?:string):Workspace{
 const task=run.plan.tasks[run.index];
 if(!task)return data;
 return record({...data,tasks:data.tasks.map(t=>t.id===task.id?{...t,status,...(result===undefined?{}:{result})}:t)},run.plan.projectId,message+' · '+task.title,context);
}
export function tick(run:Run,data:Workspace,agents:Agent[],context:DomainContext):{run:Run;data:Workspace}{
 if(run.phase!=='running')return {run,data};
 const task=run.plan.tasks[run.index];
 if(!task)return {run:{...run,phase:'final',message:'Todas las tareas revisadas. Aprueba el cierre.'},data:record(data,run.plan.projectId,'Ejecución terminada; pendiente aprobación final.',context)};
 const current=data.tasks.find(t=>t.id===task.id);
 if(!current||!agents.some(a=>a.id===current.agentId&&a.active)||!agents.some(a=>a.id===run.plan.reviewerId&&a.active)){
  return {run:{...run,phase:'blocked',message:'Responsable o QA no disponible.'},data:updateTask(data,run,'blocked','Ejecución bloqueada',context)};
 }
 if(current.status==='pending')return {run:{...run,message:'Ejecutando: '+task.title},data:updateTask(data,run,'working','Inicio simulado',context)};
 if(current.status==='working')return {run:{...run,phase:'review',message:'QA pendiente de decisión humana: '+task.title},data:updateTask(data,run,'review','Resultado simulado enviado a QA',context,'Resultado ficticio para revisión: '+task.title)};
 return {run:{...run,phase:'blocked',message:'Estado inesperado. Cancela y genera otro plan.'},data:updateTask(data,run,'blocked','Estado inesperado',context)};
}
export function review(run:Run,data:Workspace,approve:boolean,context:DomainContext):{run:Run;data:Workspace}{
 if(run.phase!=='review')return {run,data};
 if(approve){
  const next=run.index+1,finished=next===run.plan.tasks.length;
  const updated=updateTask(data,run,'done','QA simulado aprobado por usuario',context);
  return {run:{...run,index:next,retries:0,phase:finished?'final':'running',message:finished?'Aprueba el cierre del proyecto.':'QA aprobado. Siguiente tarea.'},data:finished?record(updated,run.plan.projectId,'Todas las tareas revisadas. Pendiente cierre humano.',context):updated};
 }
 if(run.retries>=MAX_RETRIES)return {run:{...run,phase:'blocked',message:'Límite de reintentos alcanzado.'},data:updateTask(data,run,'blocked','QA rechazado: límite alcanzado',context)};
 return {run:{...run,phase:'running',retries:run.retries+1,message:'Reintento '+(run.retries+1)+'/'+MAX_RETRIES},data:updateTask(data,run,'pending','QA rechazado: reintento '+(run.retries+1),context)};
}
export function cancelRun(run:Run,data:Workspace,context:DomainContext):Workspace{
 const current=run.plan.tasks[run.index];
 const task=data.tasks.find(t=>t.id===current?.id);
 const next=task&&(task.status==='working'||task.status==='review')?updateTask(data,run,'pending','Tarea devuelta a pendiente por cancelación',context):data;
 return record(next,run.plan.projectId,'Ejecución cancelada por el usuario; completadas conservadas.',context);
}

export function pauseRun(run:Run,data:Workspace,context:DomainContext):{run:Run;data:Workspace}{
 if(run.phase!=='running')return {run,data};
 return {run:{...run,phase:'paused',message:'Ejecución pausada por usuario.'},data:record(data,run.plan.projectId,'Ejecución pausada',context)};
}
export function resumeRun(run:Run,data:Workspace,context:DomainContext):{run:Run;data:Workspace}{
 if(run.phase!=='paused')return {run,data};
 return {run:{...run,phase:'running',message:'Ejecución reanudada.'},data:record(data,run.plan.projectId,'Ejecución reanudada',context)};
}
export function finishRun(run:Run,data:Workspace,context:DomainContext):{run:Run;data:Workspace}{
 if(run.phase!=='final')return {run,data};
 return {run:{...run,phase:'completed',message:'Ejecución completada y cerrada.'},data:record(data,run.plan.projectId,'Proyecto cerrado: aprobación final humana.',context)};
}
export function startRun(plan:Plan,data:Workspace,agents:Agent[],context:DomainContext):{run:Run;data:Workspace}|{error:string}{
 const error=planError(plan,data,agents);
 if(error)return {error};
 const initial:Run={plan,phase:'running',index:0,retries:0,message:'Plan autorizado.'};
 return tick(initial,acceptPlan(plan,data,context),agents,context);
}
export function stopRun(run:Run,data:Workspace,context:DomainContext):{run:Run;data:Workspace}{
 if(run.phase==='completed'||run.phase==='cancelled')return {run,data};
 return {run:{...run,phase:'cancelled',message:'Cancelada. Se conservan tareas completadas.'},data:cancelRun(run,data,context)};
}
