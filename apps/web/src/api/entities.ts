import type {Agent} from '../agents';
import type {Project,Task} from '../projects';
import {isAgent} from '../agents';
import {validProject,validTask} from '../projects';
import {ApiError,type Api,type Snapshot} from './client';

// Only send writable fields. A new record receives its identity from SQLite.
export function entityMutations(api:Api){
 return {
  async saveAgent(agent:Agent,exists:boolean){
   const {id,name,role,color,description,instructions,provider,model,maxTokens,active}=agent;
   const saved=await api.saveAgent({name,role,color,description,instructions,provider,model,maxTokens,active},exists?id:undefined);
   if(!isAgent(saved)||(exists&&saved.id!==id))throw new ApiError('protocol','Respuesta de agente no válida.');
   return saved;
  },
  async saveProject(project:Project,exists:boolean){
   const {id,name,objective,scope}=project;
   const saved=await api.saveProject({name,objective,scope},exists?id:undefined);
   if(!validProject(saved)||(exists&&saved.id!==id))throw new ApiError('protocol','Respuesta de proyecto no válida.');
   return saved;
  },
  async saveTask(task:Task,exists:boolean){
   const {id,projectId,title,description,agentId,priority,status,result}=task;
   const saved=await api.saveTask(projectId,{title,description,agentId,priority,status,result},exists?id:undefined);
   if(!validTask(saved)||saved.projectId!==projectId||(exists&&saved.id!==id))throw new ApiError('protocol','Respuesta de tarea no válida.');
   return saved;
  }
 };
}

// Serialize polling and writes through the same gate. Do not cancel a write:
 // aborting a client request does not prove the server rolled it back.
export function createSession(api:Api){
 let tail:Promise<unknown>=Promise.resolve();
 let writing=false;
 let disposed=false;
 function enqueue<T>(operation:()=>Promise<T>):Promise<T>{
  const next=tail.then(operation);
  tail=next.catch(()=>undefined);
  return next;
 }
 return {
  read(signal:AbortSignal):Promise<Snapshot>{
   return enqueue(()=>{
    if(disposed||signal.aborted)throw new ApiError('aborted','Consulta cancelada.');
    return api.snapshot(signal);
   });
  },
  async write<T>(operation:()=>Promise<T>,publish:(snapshot:Snapshot)=>void,unavailable:(error:unknown)=>void):Promise<T>{
   if(disposed||writing)throw new Error('Ya existe una operación en curso.');
   writing=true;
   try{
    return await enqueue(async()=>{
     if(disposed)throw new ApiError('aborted','Sesión cerrada.');
     // Refresh after every attempted mutation, including a conflict or timeout.
     let result:T;
     try{result=await operation();}
     catch(error){
      try{const snapshot=await api.snapshot();if(!disposed)publish(snapshot);}
      catch(reason){if(!disposed)unavailable(reason);}
      if(error instanceof ApiError&&['timeout','network','protocol'].includes(error.kind))throw new Error(error.message+' Resultado de guardado incierto; comprueba los datos del servidor antes de repetir.');
      throw error;
     }
     try{const snapshot=await api.snapshot();if(!disposed)publish(snapshot);}
     catch(error){if(!disposed)unavailable(error);}
     // Success was confirmed by the mutation response, even if refresh failed.
     return result;
    });
   }finally{writing=false;}
  },
  dispose(){disposed=true;}
 };
}
