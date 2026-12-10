import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import domain from './domain.mjs';
import {EntityError} from './entity-service.mjs';
import {createEntityRepository} from '../../../packages/persistence/src/entities.mjs';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const invalid=message=>{throw new EntityError(400,'BAD_REQUEST',message);};
const conflict=message=>{throw new EntityError(409,'CONFLICT',message);};
// Stable source identities, not content hashes: changed source records never create silent copies.
const mapped=(kind,id)=>'import-'+hash([kind,id]);
export function createImportService(db){
 const repo=createEntityRepository(db);
 function prepare(source){
  if(repo.hasActiveExecution())conflict('Existe una ejecución activa.');
  if(!source||!domain.isAgentCatalog(source.agents)||!domain.isWorkspace(source)||source.projects.length>500||source.tasks.length>3000||source.history.length>500)invalid('Datos locales inválidos o fuera de límites.');
  const ids=new Map(),projects=new Map(),rows={agents:[],projects:[],tasks:[],history:[]};
  const mapping={agents:[],projects:[],tasks:[],history:[]};
  function add(kind,original,next,existing){
   // node:sqlite returns null-prototype rows; compare own data, not row prototypes.
   if(existing&&!isDeepStrictEqual({...existing},next))conflict('Conflicto de importación: '+kind+' / '+original+'. No se sobrescribirán registros.');
   if(mapping[kind].some(entry=>entry.targetId===next.id))conflict('Dos registros locales apuntan al mismo destino.');
   mapping[kind].push({sourceId:original,targetId:next.id,action:existing?'reuse':'insert'});
   if(!existing)rows[kind].push(next);
  }
  for(const a of source.agents){
   if(a.id.length>100||!a.id.trim())invalid('ID de agente inválido.');
   const normalized={id:a.id,name:a.name.trim(),role:a.role.trim(),color:a.color,description:a.description,instructions:a.instructions,provider:a.provider,model:a.model.trim(),maxTokens:a.maxTokens,active:a.active};
   // Reuse exact same original agent (including seeded defaults); otherwise use stable imported ID.
   const original=repo.agent(a.id);
   const importedId=mapped('agent',a.id);
   const id=repo.agent(importedId)?importedId:original&&isDeepStrictEqual(original,normalized)?a.id:importedId;
   const next={...normalized,id};ids.set(a.id,id);
   add('agents',a.id,next,repo.agent(id));
  }
  const catalog=[...repo.agents(),...rows.agents];
  if(catalog.length>domain.MAX_AGENTS)conflict('La importación supera el límite de agentes.');
  for(const p of source.projects){
   const id=mapped('project',p.id);projects.set(p.id,id);
   add('projects',p.id,{id,name:p.name.trim(),objective:p.objective.trim(),scope:p.scope.trim()},repo.project(id));
  }
  const data=repo.workspace();
  let resetTasks=0;
  for(const t of source.tasks){
   if(t.agentId&&!ids.has(t.agentId))invalid('Tarea con agente local inexistente.');
   const id=mapped('task',t.id),agentId=ids.get(t.agentId)??'';
   // Demo has no durable execution evidence. Interrupted work must be manually restarted.
   let status=t.status;
   if(status==='working'||status==='review'){status='pending';resetTasks++;}
   const next={id,projectId:projects.get(t.projectId),title:t.title.trim(),description:t.description,agentId,priority:t.priority,status,result:t.result};
   if(!domain.validTask(next))invalid('Tarea inválida.');
   const existing=repo.task(id);
   // A historical inactive assignment is legitimate; never import it as running.
   add('tasks',t.id,next,existing);
  }
  for(const h of source.history){
   const id=mapped('history',h.id);
   const next={id,projectId:projects.get(h.projectId),time:h.time,message:h.message};
   const row=db.prepare('SELECT id,project_id AS projectId,occurred_at AS time,message,event_type AS eventType FROM activity_logs WHERE id=?').get(id);
   if(row&&row.eventType!=='import.local.history')conflict('Conflicto de historial importado.');
   const existing=row?{id:row.id,projectId:row.projectId,time:row.time,message:row.message}:undefined;
   add('history',h.id,next,existing);
  }
  const counts=Object.fromEntries(Object.entries(mapping).map(([kind,entries])=>[kind,{insert:entries.filter(x=>x.action==='insert').length,reuse:entries.filter(x=>x.action==='reuse').length}]));
  const preview={mapping,counts,resetTasks};
  // Bind to exact incoming normalized rows and mapping, plus current catalog/workspace.
  const token=hash({source,preview,rows,catalog:repo.agents(),data});
  return {rows,preview:{...preview,token}};
 }
 return {
  preview:source=>repo.transaction(()=>prepare(source).preview),
  commit(source,token,approved){
   if(approved!==true)invalid('Confirma explícitamente la importación.');
   return repo.transaction(()=>{
    const {rows,preview}=prepare(source);
    if(preview.token!==token)conflict('La vista previa cambió. Genera otra antes de confirmar.');
    for(const a of rows.agents)repo.insertAgent(a);
    for(const p of rows.projects)repo.insertProject(p);
    for(const t of rows.tasks)repo.insertTask(t);
    for(const h of rows.history)repo.insertHistory(h,'import.local.history');
    return preview;
   });
  }
 };
}
