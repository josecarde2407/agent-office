import { randomUUID } from 'node:crypto';
import domain from './domain.mjs';
import { createEntityRepository } from '../../../packages/persistence/src/entities.mjs';

export class EntityError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.publicCode = code;
  }
}
const invalid = message => new EntityError(400,'BAD_REQUEST',message);
const conflict = message => new EntityError(409,'CONFLICT',message);
const required = (value, label) => {
  if (!value) throw new EntityError(404,'NOT_FOUND',label+' no encontrado.');
  return value;
};
const context = {newId:randomUUID,now:()=>new Date().toISOString()};

export function createEntityService(db) {
  const repo = createEntityRepository(db);
  // Match the current UI lock while a nonterminal run exists. AO-008.5 will own run transitions.
  const mutate = fn => repo.transaction(()=>{
    if(repo.hasActiveExecution()) throw conflict('Existe una ejecución activa.');
    return fn();
  });
  function log(projectId,message,eventType) {
    const entry = domain.record({projects:[],tasks:[],history:[]},projectId,message,context).history[0];
    if(!domain.validHistory(entry)) throw invalid('Historial inválido.');
    repo.insertHistory(entry,eventType);
  }
  function validateAgent(a) {
    if(!domain.isAgent(a)) throw invalid('Configuración de agente inválida.');
    return a;
  }
  function validateProject(p) {
    if(!domain.validProject(p)) throw invalid('Proyecto inválido.');
    return p;
  }
  function validateTask(t) {
    if(!domain.validTask(t)) throw invalid('Tarea inválida.');
    const catalog=repo.agents();
    if(t.agentId&&!catalog.some(a=>a.id===t.agentId)) throw invalid('Agente no encontrado.');
    const reason=domain.taskAssignmentError(t,repo.workspace(),catalog);
    if(reason) throw conflict(reason);
    return t;
  }
  function normalizeAgent(a){return {...a,name:a.name.trim(),role:a.role.trim(),model:a.model.trim()};}
  function normalizeProject(p){return {...p,name:p.name.trim(),objective:p.objective.trim(),scope:p.scope.trim()};}
  function normalizeTask(t){return {...t,title:t.title.trim()};}
  return {
    seed() {
      // Seed only a genuinely empty catalog. Never overwrite edited or disabled defaults.
      return repo.transaction(()=>{
        if(repo.agents().length) return false;
        for(const a of domain.agents) repo.insertAgent(validateAgent(a));
        return true;
      });
    },
    agents:repo.agents,
    agent:id=>required(repo.agent(id),'Agente'),
    projects:repo.projects,
    project:id=>required(repo.project(id),'Proyecto'),
    tasks:projectId=>{required(repo.project(projectId),'Proyecto');return repo.tasks().filter(t=>t.projectId===projectId);},
    task:id=>required(repo.task(id),'Tarea'),
    history:projectId=>{required(repo.project(projectId),'Proyecto');return repo.history(projectId);},
    workspace:()=>repo.transaction(()=>({...repo.workspace(),agents:repo.agents()})),
    createAgent(input) {
      return mutate(()=>{
        if(repo.agents().length>=domain.MAX_AGENTS) throw conflict('Límite de agentes alcanzado.');
        const a=validateAgent(normalizeAgent({...domain.defaultConfig,model:'',...input,id:context.newId()}));
        repo.insertAgent(a);
        return a;
      });
    },
    updateAgent(id,input) {
      return mutate(()=>{
        const previous=required(repo.agent(id),'Agente');
        const a=validateAgent(normalizeAgent({...previous,...input,id}));
        repo.updateAgent(a);
        const data=repo.workspace();
        const updated=domain.blockInactiveAssignments(data,repo.agents(),context);
        if(updated!==data){
          const oldTasks=new Map(data.tasks.map(t=>[t.id,t]));
          for(const t of updated.tasks) if(oldTasks.get(t.id).status!==t.status) repo.updateTask(t);
          const oldHistory=new Set(data.history.map(h=>h.id));
          for(const h of updated.history.filter(h=>!oldHistory.has(h.id)).reverse()) repo.insertHistory(h,'task.blocked');
        }
        return a;
      });
    },
    createProject(input) {
      return mutate(()=>{
        const p=validateProject(normalizeProject({scope:'',...input,id:context.newId()}));
        repo.insertProject(p);
        log(p.id,'Proyecto creado','project.created');
        return p;
      });
    },
    updateProject(id,input) {
      return mutate(()=>{
        const p=validateProject(normalizeProject({...required(repo.project(id),'Proyecto'),...input,id}));
        repo.updateProject(p);
        log(p.id,'Proyecto editado','project.updated');
        return p;
      });
    },
    createTask(projectId,input) {
      return mutate(()=>{
        required(repo.project(projectId),'Proyecto');
        const t=validateTask(normalizeTask({description:'',agentId:'',priority:'medium',status:'pending',result:'',...input,id:context.newId(),projectId}));
        repo.insertTask(t);
        log(t.projectId,'Tarea creada: '+t.title+' · '+domain.statusLabels[t.status]+' · '+domain.priorityLabels[t.priority]+' · '+(repo.agent(t.agentId)?.name??'Sin asignar'),'task.created');
        return t;
      });
    },
    updateTask(id,input) {
      return mutate(()=>{
        const previous=required(repo.task(id),'Tarea');
        const t=validateTask(normalizeTask({...previous,...input,id,projectId:previous.projectId}));
        repo.updateTask(t);
        log(t.projectId,'Tarea actualizada: '+t.title+' · '+domain.statusLabels[t.status]+' · '+domain.priorityLabels[t.priority]+' · '+(repo.agent(t.agentId)?.name??'Sin asignar'),'task.updated');
        return t;
      });
    }
  };
}
