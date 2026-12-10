import {useEffect,useState,useRef,useCallback,lazy,Suspense} from 'react';
import ImportPanel from './ImportPanel';
import AgentEditor from '../AgentEditor';
import ProjectBoard from '../ProjectBoard';
import OrchestratorPanel from '../OrchestratorPanel';
import {executionMutations} from './execution';
import type {Execution} from './client';
import {MAX_AGENTS,type Agent} from '../agents';
import {createApi,type Snapshot} from './client';
import {createSession,entityMutations} from './entities';
import {startPolling} from './polling';

import SceneBoundary from '../office/SceneBoundary';
import {connectedOffice} from '../office/connectedState';
import {statuses} from '../agentActivity';
const OfficeScene=lazy(()=>import('../office/OfficeScene'));

const message=(reason:unknown)=>reason instanceof Error?reason.message:'Error de conexión.';
export default function ConnectionPanel({onDemo}:{onDemo:()=>void}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [lastRun,setLastRun]=useState<Execution|null>(null);
 const observedRun=useRef<Execution|null>(null);

 const [error,setError]=useState('');
 const [mutationError,setMutationError]=useState('');
 const [notice,setNotice]=useState('');
 const [attempt,setAttempt]=useState(0);
 const [busy,setBusy]=useState(false);
 const [page,setPage]=useState<'home'|'office'|'agents'|'projects'>('home');
 const [projectId,setProjectId]=useState('');
 const [selectedId,setSelectedId]=useState('');
 const [editing,setEditing]=useState<'new'|'edit'|null>(null);
 const [draftBusy,setDraftBusy]=useState(false);
 const [planning,setPlanning]=useState(false);
 const api=useRef(createApi()).current;
 const session=useRef<ReturnType<typeof createSession>|null>(null);
 const busyRef=useRef(false);
 const publish=useCallback((value:Snapshot)=>{setSnapshot(value);setError('');if(value.execution){observedRun.current=value.execution;setLastRun(value.execution);}else if(observedRun.current&&!['completed','cancelled'].includes(observedRun.current.phase)){observedRun.current=null;setLastRun(null);}},[]);
 const unavailable=useCallback((reason:unknown)=>setError(message(reason)),[]);
 useEffect(()=>{
  const current=createSession(api);session.current=current;
  const stop=startPolling({load:current.read,onValue:publish,onError:unavailable});
  return ()=>{stop();current.dispose();session.current=null;};
 },[api,attempt,publish,unavailable]);
 const active=!!snapshot?.execution&&!['completed','cancelled'].includes(snapshot.execution.phase);
 const unavailableForAction=!snapshot||!!error||busy;
 const disabled=unavailableForAction||active;
 const chosenId=snapshot?.execution?.plan.projectId??(snapshot?.workspace.projects.some(p=>p.id===projectId)?projectId:snapshot?.workspace.projects[0]?.id??'');
 const shownRun=snapshot?.execution??(lastRun?.plan.projectId===chosenId?lastRun:null);
 const catalog=snapshot?.workspace.agents??[];
 const selected=catalog.find(a=>a.id===selectedId)??catalog[0];
 const office=snapshot?connectedOffice(snapshot,!error,planning):null;
 const selectAgent=(a:Agent)=>{if(!editing&&!busyRef.current)setSelectedId(a.id);};
 const entities=entityMutations(api);
 const executions=executionMutations(api);
 async function mutate<T>(operation:()=>Promise<T>,allowActive=false):Promise<T>{
  if(unavailableForAction||(!allowActive&&active)||busyRef.current||!session.current)throw new Error('Operación no disponible; comprueba la conexión y la ejecución activa.');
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
 async function runAction(operation:()=>Promise<Execution>){
  const result=await mutate(operation,true);
  // Terminal runs disappear from /active; retain their confirmed response for this session.
  if(['completed','cancelled'].includes(result.phase)){observedRun.current=result;setLastRun(result);}
  return result;
 }
 const canNavigate=!busy&&!editing&&!draftBusy;
 function go(next:typeof page){if(canNavigate){setMutationError('');setNotice('');setPage(next);}}
 return <main className="app-shell">
 <nav className="sidebar" aria-label="Navegación conectada"><strong>Agent Office</strong><small>WORKSPACE / SQLITE</small>{([['home','Inicio'],['office','Oficina 3D'],['agents','Agentes'],['projects','Proyectos']] as const).map(([id,label])=><button key={id} aria-current={page===id?'page':undefined} disabled={!canNavigate} onClick={()=>go(id)}>{label}</button>)}<small>Modo conectado</small></nav>
 <div className="workspace-content"><header><div><small>AGENT OFFICE / BACKEND</small><h1>{page==='agents'?'Agentes':page==='projects'?'Proyectos':page==='office'?'Oficina 3D':'Modo conectado'}</h1><p>Datos persistentes · AO-008.6.5</p></div><span className="mode">{error?'Sin conexión':snapshot?'Conectado':'Conectando…'}</span></header>
 <section className="panel"><h2>Estado del servidor</h2>
 {error?<p role="alert" className="storage-warning">{error} Los datos visibles corresponden a la última consulta exitosa. Edición deshabilitada.</p>:<p role="status">{snapshot?'SQLite disponible.':'Consultando API local…'}</p>}
 {active&&<p className="note">Existe una ejecución activa en el servidor. Edición bloqueada; consulta los controles en Proyectos.</p>}
 {busy&&<p role="status">Guardando y sincronizando…</p>}
 {mutationError&&<p role="alert" className="storage-warning">{mutationError}</p>}
 {notice&&<p role="status">{notice}</p>}
 <div className="simulation-controls"><button disabled={busy} onClick={()=>{setError('Reconectando…');setAttempt(n=>n+1);}}>Reconectar</button><button disabled={!canNavigate} onClick={onDemo}>Volver al selector</button></div>
 </section>
 {snapshot&&<><section className="panel" hidden={page!=='home'}><h2>Centro de control</h2><div className="metric-grid">{[['Agentes',catalog.length],['Proyectos',snapshot.workspace.projects.length],['Tareas',snapshot.workspace.tasks.length],['Ejecución',snapshot.execution?.phase??'Sin ejecución']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><p className="note">El servidor es la fuente de verdad. No se inicia el temporizador local ni se modifica LocalStorage.</p><button onClick={()=>go('office')}>Ver oficina</button></section>
 {office&&(page==='office'||page==='projects')&&<section className="panel"><div className="section-head"><h2>Oficina virtual</h2><span>{office.activeAgents.length} activos / {catalog.length} agentes</span></div>
 <div className="live-execution"><strong>{error?'Sin conexión · escena congelada':snapshot.execution?.phase==='paused'?'Ejecución pausada':snapshot.execution?.phase==='review'?'Revisión QA':snapshot.execution?.phase==='final'?'Por cerrar':snapshot.execution?.phase==='blocked'?'Bloqueado':snapshot.execution?.phase==='running'?'En ejecución':'Sin ejecución activa'}</strong><span>{snapshot.execution?.message??'Los estados reflejan las tareas persistidas.'}</span>{snapshot.execution&&<button disabled={!canNavigate} onClick={()=>go('projects')}>Ver ejecución / controles</button>}</div>
 <SceneBoundary><Suspense fallback={<p>Cargando oficina 3D…</p>}><OfficeScene agents={office.activeAgents} selectedId={selected?.id??''} onSelect={selectAgent} states={office.states} reviewerId={office.reviewerId} pausedIds={office.pausedIds}/></Suspense></SceneBoundary>
 <p className="note">Arrastra para girar, usa la rueda para acercarte y selecciona un escritorio o personaje. Los movimientos representan estados del servidor; no ejecutan tareas. {error?'Última escena conocida; sin avance visual hasta reconectar.':''}</p>
 {page==='projects'&&selected&&<p>Agente seleccionado: <strong>{selected.name}</strong> · {selected.role} · {statuses[office.states[selected.id]??'offline'].label}</p>}
 </section>}
 <div hidden={page!=='agents'&&page!=='office'}><section className="panel"><div className="section-head"><h2>Equipo ({catalog.length}/{MAX_AGENTS})</h2><button disabled={disabled||!!editing||catalog.length>=MAX_AGENTS} onClick={()=>setEditing('new')}>+ Nuevo agente</button></div>
 <div className="stations">{catalog.map(a=><button className="station" key={a.id} disabled={!!editing||busy} aria-pressed={selected?.id===a.id} onClick={()=>selectAgent(a)}><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small><i className="status-dot" style={{background:statuses[office?.states[a.id]??'offline'].color}}/>{a.active?statuses[office?.states[a.id]??'offline'].label:'Desactivado'}{office?.pausedIds.includes(a.id)&&!error?' · Pausa':''}</small></button>)}</div></section>
 <section className="panel">{editing?<AgentEditor key={editing==='new'?'new':selected?.id} agent={editing==='edit'?selected:undefined} disabled={disabled} onSave={saveAgent} onCancel={()=>setEditing(null)}/>:selected&&<><h2>{selected.name}</h2><p>{selected.role}</p><p><i className="status-dot" style={{background:statuses[office?.states[selected.id]??'offline'].color}}/>{selected.active?statuses[office?.states[selected.id]??'offline'].label:'Desactivado'}{office?.pausedIds.includes(selected.id)&&!error?' · Pausa':''}</p><p>{selected.description}</p><p>{selected.provider} · {selected.model||'Sin configurar'} · {selected.maxTokens} tokens</p><div className="simulation-controls"><button disabled={disabled} onClick={()=>setEditing('edit')}>Editar</button><button disabled={disabled} onClick={()=>void toggleAgent()}>{selected.active?'Desactivar':'Reactivar'}</button></div></>}</section></div>
 <div hidden={page!=='projects'}><div id="remote-plan"><OrchestratorPanel data={snapshot.workspace} agents={catalog} onChange={()=>{throw Error('No se permite ejecución local en modo conectado.');}} setRun={()=>{throw Error('No se permite ejecución local en modo conectado.');}} disabled={unavailableForAction||!!editing||draftBusy} run={shownRun} projectId={chosenId} onStart={()=>setPage('projects')} onPlanningChange={setPlanning} remote={{propose:id=>mutate(()=>executions.propose(id)),start:proposal=>runAction(()=>executions.start(proposal)),review:(run,approve)=>runAction(()=>executions.review(run,approve)),control:(run,action)=>runAction(()=>executions.control(run,action))}}/></div><ProjectBoard data={snapshot.workspace} agents={catalog} onChange={()=>{throw Error('No se permite escritura local en modo conectado.');}} disabled={disabled||!!editing} projectId={chosenId} setProjectId={setProjectId} onPlan={()=>document.getElementById("remote-plan")?.scrollIntoView({block:"start"})} onDraftChange={setDraftBusy} remote={{saveProject:(p,exists)=>mutate(()=>entities.saveProject(p,exists)),saveTask:(t,exists)=>mutate(()=>entities.saveTask(t,exists))}}/></div>
 </>}
 {page==='home'&&<ImportPanel disabled={disabled} preview={source=>mutate(()=>api.previewImport(source))} commit={(source,token)=>mutate(()=>api.commitImport(source,token))}/>}</div></main>;
}
