import {useState,useEffect,type FormEvent} from 'react';
import type {Agent} from './agents';
import {taskAssignmentError,taskStatuses,statusLabels,priorities,priorityLabels,progress,record,type Workspace,type Project,type Task,type TaskStatus,type Priority} from './projects';

type Props={remote?:{saveProject:(p:Project,exists:boolean)=>Promise<Project>;saveTask:(t:Task,exists:boolean)=>Promise<Task>};data:Workspace;agents:Agent[];onChange:(data:Workspace)=>void;disabled:boolean;projectId:string;setProjectId:(id:string)=>void;onPlan:()=>void;onDraftChange:(busy:boolean)=>void};
export default function ProjectBoard({remote,data,agents,onChange,disabled,projectId,setProjectId,onPlan,onDraftChange}:Props){

 const project=data.projects.find(p=>p.id===projectId)??data.projects[0];
 const [projectDraft,setProjectDraft]=useState<Project|null>(null);
 const [taskDraft,setTaskDraft]=useState<Task|null>(null);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [movedId,setMovedId]=useState('');
 useEffect(()=>{if(movedId){document.getElementById('task-'+movedId)?.scrollIntoView({block:'nearest',inline:'nearest'});setMovedId('');}},[movedId,data]);
 const tasks=data.tasks.filter(t=>t.projectId===project?.id);
 const busy=disabled||saving||!!projectDraft||!!taskDraft;
 useEffect(()=>{onDraftChange(!!projectDraft||!!taskDraft);},[projectDraft,taskDraft,onDraftChange]);
 function newProject(){setError('');setProjectDraft({id:crypto.randomUUID(),name:'',objective:'',scope:''});}
 async function saveProject(e:FormEvent){e.preventDefault();if(!projectDraft||disabled||saving)return;const p={...projectDraft,name:projectDraft.name.trim(),objective:projectDraft.objective.trim(),scope:projectDraft.scope.trim()};
  if(!p.name||!p.objective){setError('Completa nombre y objetivo.');return;}
  const exists=data.projects.some(x=>x.id===p.id);
  if(remote){
   setSaving(true);
   try{const saved=await remote.saveProject(p,exists);setProjectId(saved.id);setProjectDraft(null);setError('');}
   catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar.');}
   finally{setSaving(false);}
   return;
  }
  onChange(record({...data,projects:exists?data.projects.map(x=>x.id===p.id?p:x):[...data.projects,p]},p.id,exists?'Proyecto editado':'Proyecto creado'));
  setProjectId(p.id);setProjectDraft(null);setError('');
 }
 function newTask(){if(!project)return;setError('');setTaskDraft({id:crypto.randomUUID(),projectId:project.id,title:'',description:'',agentId:'',priority:'medium',status:'pending',result:''});}
 async function commitTask(t:Task){
  const agent=agents.find(a=>a.id===t.agentId);
  const previous=data.tasks.find(x=>x.id===t.id);
  const reason=taskAssignmentError(t,data,agents);if(reason){setError(reason);return false;}
  if(remote){
   setSaving(true);
   try{const saved=await remote.saveTask(t,!!previous);setError('');setNotice(saved.title+' → '+statusLabels[saved.status]);return true;}
   catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar.');return false;}
   finally{setSaving(false);}
  }
  const message=(previous?'Tarea actualizada: ':'Tarea creada: ')+t.title+' · '+statusLabels[t.status]+' · '+priorityLabels[t.priority]+' · '+(agent?.name??'Sin asignar');
  onChange(record({...data,tasks:previous?data.tasks.map(x=>x.id===t.id?t:x):[...data.tasks,t]},t.projectId,message));
  setError('');setNotice(t.title+' → '+statusLabels[t.status]);return true;
 }
 async function saveTask(e:FormEvent){e.preventDefault();if(!taskDraft||disabled||saving)return;const t={...taskDraft,title:taskDraft.title.trim()};if(!t.title){setError('Completa el título.');return;}if(await commitTask(t))setTaskDraft(null);}
 async function move(t:Task,status:TaskStatus){if(busy||status===t.status)return;setNotice('');if(await commitTask({...t,status}))setMovedId(t.id);}
 function cancel(){setProjectDraft(null);setTaskDraft(null);setError('');setNotice('');}
 return <section className="panel project-board">
 <div className="section-head"><h2>1. Objetivo y tareas</h2><button className="manage-button" disabled={busy} onClick={newProject}>+ Proyecto</button></div>
 {disabled&&<p className="note">La edición está bloqueada por el estado del entorno. Puedes consultar el tablero.</p>}
 {error&&<p role="alert" className="storage-warning">{error}</p>}
 {notice&&<p role="status" className="task-notice">{notice}</p>}
 {projectDraft?<form className="agent-editor" onSubmit={saveProject}>
 <fieldset disabled={saving} style={{border:0,padding:0,margin:0,minWidth:0}}><h3>{data.projects.some(p=>p.id===projectDraft.id)?'Editar proyecto':'Nuevo proyecto'}</h3>
 <label>Nombre<input required maxLength={100} value={projectDraft.name} onChange={e=>setProjectDraft({...projectDraft,name:e.target.value})}/></label>
 <label>Objetivo<textarea required maxLength={2000} rows={3} value={projectDraft.objective} onChange={e=>setProjectDraft({...projectDraft,objective:e.target.value})}/></label>
 <label>Alcance<textarea maxLength={4000} rows={3} value={projectDraft.scope} onChange={e=>setProjectDraft({...projectDraft,scope:e.target.value})}/></label>
 <div className="simulation-controls"><button disabled={disabled||saving} type="submit">Guardar objetivo</button><button type="button" disabled={saving} onClick={cancel}>Cancelar</button></div>
 </fieldset></form>:null}
 {!projectDraft&&project?<>
 <div className="project-summary"><label className="status-picker">Proyecto<select disabled={busy} value={project.id} onChange={e=>{setProjectId(e.target.value);setError('');setNotice('');}}>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <div className="simulation-controls"><button disabled={busy} onClick={()=>setProjectDraft({...project})}>Editar proyecto</button><button disabled={busy} onClick={newTask}>+ Tarea manual</button>{!remote&&<button className="primary-action" disabled={busy} onClick={onPlan}>Ir a planificación</button>}</div>
 <p><strong>Objetivo:</strong> {project.objective}</p><p><strong>Alcance:</strong> {project.scope||'Sin definir'}</p>
 <label className="status-picker">Avance completado: {progress(tasks)}% ({tasks.filter(t=>t.status==='done').length}/{tasks.length})<progress max={100} value={progress(tasks)}/></label><p className="note">El avance aumenta solo al completar tareas. En progreso o En revisión no cuentan como completadas.</p></div>
 {taskDraft?<form className="agent-editor" onSubmit={saveTask}>
 <fieldset disabled={saving} style={{border:0,padding:0,margin:0,minWidth:0}}><h3>{data.tasks.some(t=>t.id===taskDraft.id)?'Editar tarea':'Nueva tarea'}</h3>
 <label>Título<input required maxLength={120} value={taskDraft.title} onChange={e=>setTaskDraft({...taskDraft,title:e.target.value})}/></label>
 <label>Descripción<textarea maxLength={4000} rows={3} value={taskDraft.description} onChange={e=>setTaskDraft({...taskDraft,description:e.target.value})}/></label>
 <label>Responsable<select value={taskDraft.agentId} onChange={e=>setTaskDraft({...taskDraft,agentId:e.target.value})}><option value="">Sin asignar</option>{agents.filter(a=>a.active||a.id===taskDraft.agentId).map(a=><option key={a.id} value={a.id} disabled={!a.active}>{a.name}{a.active?'':' (desactivado)'}</option>)}</select></label>
 <label>Prioridad<select value={taskDraft.priority} onChange={e=>setTaskDraft({...taskDraft,priority:e.target.value as Priority})}>{priorities.map(p=><option key={p} value={p}>{priorityLabels[p]}</option>)}</select></label>
 <label>Estado<select value={taskDraft.status} onChange={e=>setTaskDraft({...taskDraft,status:e.target.value as TaskStatus})}>{taskStatuses.map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></label>
 <label>Resultado u observaciones<textarea maxLength={4000} rows={3} value={taskDraft.result} onChange={e=>setTaskDraft({...taskDraft,result:e.target.value})}/></label>
 <div className="simulation-controls"><button disabled={disabled||saving} type="submit">Guardar tarea</button><button type="button" disabled={saving} onClick={cancel}>Cancelar</button></div>
 </fieldset></form>:null}
 <div className="kanban">{taskStatuses.map(s=><section key={s} className="kanban-column"><h3>{statusLabels[s]} <small>{tasks.filter(t=>t.status===s).length}</small></h3>{tasks.filter(t=>t.status===s).map(t=><article key={t.id} id={'task-'+t.id} className="task-card"><strong>{t.title}</strong><small>{priorityLabels[t.priority]} · {agents.find(a=>a.id===t.agentId)?.name??'Sin asignar'}</small>{t.result&&<p className="note">{t.result}</p>}<button className="manage-button" disabled={busy} onClick={()=>{setError('');setTaskDraft({...t});}}>Editar</button><label className="status-picker">Mover a<select value={t.status} disabled={busy} onChange={e=>move(t,e.target.value as TaskStatus)}>{taskStatuses.map(v=><option key={v} value={v}>{statusLabels[v]}</option>)}</select></label></article>)}</section>)}</div>
 <h3>Historial del proyecto</h3><div className="activity-log">{data.history.filter(h=>h.projectId===project.id).map(h=><div key={h.id}><small>{new Date(h.time).toLocaleString('es-PE')}</small><span>{h.message}</span></div>)}</div>
 </>:!projectDraft?<p className="note">Crea un proyecto con nombre y objetivo. {remote?'La planificación conectada se habilitará en el siguiente bloque.':'El coordinador podrá proponer tareas automáticamente.'}</p>:null}
 </section>;
}
