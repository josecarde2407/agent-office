import {agents,isAgentCatalog,type Agent} from '../../../packages/domain/src/agents';
export * from '../../../packages/domain/src/agents';
export const STORAGE_KEY='agent-office.agents.v1';
export function loadAgents():{catalog:Agent[];warning:string}{
 try{
  const raw=localStorage.getItem(STORAGE_KEY);
  if(raw===null)return {catalog:agents,warning:''};
  const parsed:unknown=JSON.parse(raw);
  if(!isAgentCatalog(parsed))throw Error('invalid catalog');
  return {catalog:parsed,warning:''};
 }catch{return {catalog:agents,warning:'No se pudo leer el catálogo local. Se muestran los agentes iniciales; guardar un cambio reemplazará el catálogo local.'};}
}
