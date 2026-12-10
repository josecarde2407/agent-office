import {agents,isAgentCatalog,STORAGE_KEY} from '../agents';
import {isWorkspace,PROJECT_KEY,emptyWorkspace} from '../projects';
import type {ImportSource,ImportPreview,ImportKind} from './client';
export const importKinds:ImportKind[]=['agents','projects','tasks','history'];
export function readLocalSource(storage:Pick<Storage,'getItem'>):ImportSource{
 const rawAgents=storage.getItem(STORAGE_KEY),rawProjects=storage.getItem(PROJECT_KEY);
 if(rawAgents===null&&rawProjects===null)throw Error('No hay datos locales guardados para importar.');
 const catalog:unknown=rawAgents===null?agents:JSON.parse(rawAgents);
 const workspace:unknown=rawProjects===null?emptyWorkspace():JSON.parse(rawProjects);
 if(!isAgentCatalog(catalog)||!isWorkspace(workspace))throw Error('Los datos locales no son válidos. No se modificarán.');
 return {agents:catalog,projects:workspace.projects,tasks:workspace.tasks,history:workspace.history};
}
export function validPreview(value:ImportPreview,source:ImportSource):boolean{
 return !!value&&typeof value.token==='string'&&/^[a-f0-9]{64}$/.test(value.token)&&Number.isInteger(value.resetTasks)&&value.resetTasks>=0&&value.resetTasks<=source.tasks.length&&importKinds.every(kind=>{
  const entries=value.mapping?.[kind],count=value.counts?.[kind];
  return Array.isArray(entries)&&entries.length===source[kind].length&&!!count&&entries.every(x=>!!x&&typeof x==='object')&&new Set(entries.map(x=>x.sourceId)).size===entries.length&&new Set(entries.map(x=>x.targetId)).size===entries.length&&entries.every(x=>!!x&&source[kind].some(row=>row.id===x.sourceId)&&typeof x.targetId==='string'&&x.targetId.length>0&&['insert','reuse'].includes(x.action))&&count.insert===entries.filter(x=>x.action==='insert').length&&count.reuse===entries.filter(x=>x.action==='reuse').length;
 });
}
