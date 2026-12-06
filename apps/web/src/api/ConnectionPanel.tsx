import {useEffect,useState,useRef,useCallback} from 'react';
import AgentEditor from '../AgentEditor';
import ProjectBoard from '../ProjectBoard';
import {MAX_AGENTS,type Agent} from '../agents';
import {createApi,ApiError,type Snapshot} from './client';
import {createSession,entityMutations} from './entities';
import {startPolling} from './polling';

const message=(reason:unknown)=>reason instanceof Error?reason.message:'Error de conexión.';
export default function ConnectionPanel({onDemo}:{onDemo:()=>void}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [error,setError]=useState('');
 const [mutationError,setMutationError]=useState('');
 const [notice,setNotice]=useState('');
 const [attempt,setAttempt]=useState(0);
 const [busy,setBusy]=useState(false);
 const [page,setPage]=useState<'home'|'agents'|'projects'>('home');
 const [projectId,setProjectId]=useState('');
 const [selectedId,setSelectedId]=useState('');
 const [editing,setEditing]=useState<'new'|'edit'|null>(null);
 const [draftBusy,setDraftBusy]=useState(false);
 const api=useRef(createApi()).current;
 const session=useRef<ReturnType<typeof createSession>|null>(null);
 const busyRef=useRef(false);
 const publish=useCallback((value:Snapshot)=>{setSnapshot(value);setError('');},[]);
 const unavailable=useCallback((reason:unknown)=>setError(message(reason)),[]);
 useEffect(()=>{
  const current=createSession(api);session.current=current;
  const stop=startPolling({load:current.read,onValue:publish,onError:unavailable});
  return ()=>{stop();current.dispose();session.current=null;};
 },[api,attempt,publish,unavailable]);
 const active=!!snapshot?.execution&&!['completed','cancelled'].includes(snapshot.execution.phase);
 const disabled=!snapshot||!!error||busy||active;
 const catalog=snapshot?.workspace.agents??[];
 const selected=catalog.find(a=>a.id===selectedId)??catalog[0];
 const entities=entityMutations(api);
 async function mutate<T>(operation:()=>Promise<T>):Promise<T>{
  if(disabled||busyRef.current||!session.current)throw new Error('Operación no disponible; comprueba la conexión y la ejecución activa.');
  busyRef.current=true;setBusy(true);setMutationError('');setNotice('');
  try{return await session.current.write(operation,publish,unavailable);}
  catch(reason){setMutationError(message(reason));throw reason;}
  finally{busyRef.current=false;setBusy(false);}
 }
 async function saveAgent(agent:Agent){
  const result=await mutate(()=>entities.saveAgent(agent,editing==='edit'));
  setSelectedId(result.id);setEditing(null);setNotice('Agente guardado en SQLite.');
 }
 async function toggleAgent(){
  if(!selected)return;
  try{await mutate(()=>entities.saveAgent({...selected,active:!selected.active},true));setNotice('Estado del agente guardado.');}catch{/* error displayed above */}
 }
 const canNavigate=!busy&&!editing&&!draftBusy;
 function go(next:typeof page){if(canNavigate){setMutationError('');setNotice('');setPage(next);}}
 return <main className="app-shell">
 <nav className="sidebar" aria-label="Navegación conectada"><strong>Agent Office</strong><small>WORKSPACE / SQLITE</small>{([['home','Inicio'],['agents','Agentes'],['projects','Proyectos']] as const).map(([id,label])=><button key={id} aria-current={page===id?'page':undefined} disabled={!canNavigate} onClick={()=>go(id)}>{label}</button>)}<small>Modo conectado</small></nav>
 <div className="workspace-content"><header><div><small>AGENT OFFICE / BACKEND</small><h1>{page==='agents'?'Agentes':page==='projects'?'Proyectos':'Modo conectado'}</h1><p>Datos persistentes · AO-008.6.2</p></div><span className="mode">{error?'Sin conexión':snapshot?'Conectado':'Conectando…'}</span></header>
 <section className="panel"><h2>Estado del servidor</h2>
 {error?<p role="alert" className="storage-warning">{error} Los datos visibles corresponden a la última consulta exitosa. Edición deshabilitada.</p>:<p role="status">{snapshot?'SQLite disponible.':'Consultando API local…'}</p>}
 {active&&<p className="note">Existe una ejecución activa en el servidor. Edición bloqueada; controles de ejecución pendientes del bloque 3.</p>}
 {busy&&<p role="status">Guardando y sincronizando…</p>}
 {mutationError&&<p role="alert" className="storage-warning">{mutationError}</p>}
 {notice&&<p role="status">{notice}</p>}
 <div className="simulation-controls"><button disabled={busy} onClick={()=>{setError('Reconectando…');setAttempt(n=>n+1);}}>Reconectar</button><button disabled={!canNavigate} onClick={onDemo}>Volver al selector</button></div>
 </section>
 {snapshot&&<><section className="panel" hidden={page!=='home'}><h2>Centro de control</h2><div className="metric-grid">{[['Agentes',catalog.length],['Proyectos',snapshot.workspace.projects.length],['Tareas',snapshot.workspace.tasks.length],['Ejecución',snapshot.execution?.phase??'Sin ejecución']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><p className="note">El servidor es la fuente de verdad. No se inicia el temporizador local ni se modifica LocalStorage.</p></section>
 <div hidden={page!=='agents'}><section className="panel"><div className="section-head"><h2>Equipo ({catalog.length}/{MAX_AGENTS})</h2><button disabled={disabled||!!editing||catalog.length>=MAX_AGENTS} onClick={()=>setEditing('new')}>+ Nuevo agente</button></div>
 <div className="stations">{catalog.map(a=><button className="station" key={a.id} disabled={!!editing||busy} aria-pressed={selected?.id===a.id} onClick={()=>setSelectedId(a.id)}><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small>{a.active?'Activo':'Desactivado'}</small></button>)}</div></section>
 <section className="panel">{editing?<AgentEditor key={editing==='new'?'new':selected?.id} agent={editing==='edit'?selected:undefined} disabled={disabled} onSave={saveAgent} onCancel={()=>setEditing(null)}/>:selected&&<><h2>{selected.name}</h2><p>{selected.role}</p><p>{selected.description}</p><p>{selected.provider} · {selected.model||'Sin configurar'} · {selected.maxTokens} tokens</p><div className="simulation-controls"><button disabled={disabled} onClick={()=>setEditing('edit')}>Editar</button><button disabled={disabled} onClick={()=>void toggleAgent()}>{selected.active?'Desactivar':'Reactivar'}</button></div></>}</section></div>
 <div hidden={page!=='projects'}><ProjectBoard data={snapshot.workspace} agents={catalog} onChange={()=>{throw Error('No se permite escritura local en modo conectado.');}} disabled={disabled||!!editing} projectId={projectId} setProjectId={setProjectId} onPlan={()=>{}} onDraftChange={setDraftBusy} remote={{saveProject:(p,exists)=>mutate(()=>entities.saveProject(p,exists)),saveTask:(t,exists)=>mutate(()=>entities.saveTask(t,exists))}}/></div>
 </>}
 <p className="note">Planificación, controles de ejecución, oficina 3D conectada e importación local se implementarán en los bloques siguientes.</p></div></main>;
}
