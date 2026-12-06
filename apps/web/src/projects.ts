import {emptyWorkspace,isWorkspace,record as domainRecord,type Workspace} from '../../../packages/domain/src/projects';
import {domainContext} from './domainContext';
export * from '../../../packages/domain/src/projects';
export const PROJECT_KEY='agent-office.projects.v1';
export function loadWorkspace():{data:Workspace;warning:string}{
 try{
  const raw=localStorage.getItem(PROJECT_KEY);if(raw===null)return {data:emptyWorkspace(),warning:''};
  const v:unknown=JSON.parse(raw);
  if(!isWorkspace(v))throw Error('invalid workspace');
  return {data:{projects:v.projects,tasks:v.tasks,history:v.history},warning:''};
 }catch{return {data:emptyWorkspace(),warning:'No se pudo leer el espacio de proyectos. Guardar reemplazará los datos locales anteriores.'};}
}
export const record=(data:Workspace,projectId:string,message:string)=>domainRecord(data,projectId,message,domainContext);
