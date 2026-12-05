import {useState,useEffect,lazy,Suspense,Component,type ReactNode} from 'react';
import {loadAgents,STORAGE_KEY,MAX_AGENTS,type Agent} from './agents';
import AgentEditor from './AgentEditor';
import ProjectBoard from './ProjectBoard';
import OrchestratorPanel from './OrchestratorPanel';
import {tick,TICK_MS,type Run} from './orchestrator';
import {loadWorkspace,PROJECT_KEY,record,progress,type Workspace} from './projects';
import {statuses,initialStates,demoSteps,type AgentStatus,type ActivityEvent} from './agentActivity';
const OfficeScene=lazy(()=>import('./office/OfficeScene'));
class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<p className="note">No se pudo iniciar la escena 3D. Utiliza la lista de agentes.</p>:this.props.children;}
}
export default function App(){
 const [run,setRun]=useState<Run|null>(null);
 const [page,setPage]=useState<'home'|'office'|'projects'|'agents'|'settings'>('home');
 const [projectId,setProjectId]=useState('');
 const [draftBusy,setDraftBusy]=useState(false);
 const [planning,setPlanning]=useState(false);
 const orchestrationLocked=!!run&&!['completed','cancelled'].includes(run.phase);
 const [workspaceLoaded]=useState(loadWorkspace);
 const [workspace,setWorkspace]=useState(workspaceLoaded.data);
 const [projectWarning,setProjectWarning]=useState(workspaceLoaded.warning);
 const [loaded]=useState(loadAgents);
 const [agents,setAgents]=useState(loaded.catalog);
 const [warning,setWarning]=useState(loaded.warning);
 const [selectedId,setSelectedId]=useState(agents[0].id);
 const selected=agents.find(a=>a.id===selectedId)??agents[0];
 const [editing,setEditing]=useState<'new'|'edit'|null>(null);
 const activeAgents=agents.filter(a=>a.active);
 const steps=demoSteps.filter(e=>activeAgents.some(a=>a.id===e.agentId));
 const [states,setStates]=useState(()=>initialStates(agents));
 const [events,setEvents]=useState<ActivityEvent[]>([]);
 const [running,setRunning]=useState(false);
 const [step,setStep]=useState(0);
 const [started,setStarted]=useState(false);
 const coordinator=activeAgents.find(a=>a.id==='coordinator')??activeAgents.find(a=>/coordin|planific/i.test(a.name+' '+a.role));
 const taskStates=Object.fromEntries(agents.map(a=>{
  const assigned=workspace.tasks.filter(t=>t.agentId===a.id);
  const status:AgentStatus=!a.active?'offline':run?.phase==='review'&&run.plan.reviewerId===a.id?'working':assigned.some(t=>t.status==='working')?'working':assigned.some(t=>t.status==='review')?'approval':assigned.some(t=>t.status==='blocked')?'blocked':planning&&coordinator?.id===a.id?'coordinating':run?.phase==='final'&&coordinator?.id===a.id?'coordinating':states[a.id]??'available';
  return [a.id,status];
 }));
 const hasActiveTasks=workspace.tasks.some(t=>t.status==='working'||t.status==='review'||t.status==='blocked');
 function saveWorkspace(next:Workspace){
  setWorkspace(next);
  try{localStorage.setItem(PROJECT_KEY,JSON.stringify(next));setProjectWarning('');}catch{setProjectWarning('No se pudieron guardar los proyectos. Cambios solo durante esta sesión.');}
 }
 useEffect(()=>{
  if(!run||run.phase!=='running')return;
  const timer=window.setTimeout(()=>{const next=tick(run,workspace,agents);saveWorkspace(next.data);setRun(next.run);},TICK_MS);
  return ()=>window.clearTimeout(timer);
 },[run,workspace,agents]);
 function reset(){setRunning(false);setStarted(false);setStep(0);setStates(initialStates(agents));setEvents([]);}
 function change(agentId:string,status:AgentStatus){
  setStates(prev=>({...prev,[agentId]:status}));
  const time=new Date().toLocaleTimeString('es-PE');
  setEvents(prev=>[{id:(prev[0]?.id??0)+1,agentId,status,time},...prev].slice(0,40));
 }
 useEffect(()=>{
  if(!running)return;
  if(step>=steps.length){setRunning(false);return;}
  const timer=window.setTimeout(()=>{const next=steps[step];change(next.agentId,next.status);setStep(step+1);},7000);
  return ()=>window.clearTimeout(timer);
 },[running,step,agents]);
 function saveCatalog(next:Agent[]){
  const changed=workspace.tasks.filter(t=>t.status==='working'&&!next.some(a=>a.id===t.agentId&&a.active));
  if(changed.length){let updated:Workspace={...workspace,tasks:workspace.tasks.map(t=>changed.some(x=>x.id===t.id)?{...t,status:'blocked'}:t)};for(const t of changed)updated=record(updated,t.projectId,'Tarea bloqueada por desactivación: '+t.title);saveWorkspace(updated);}
  reset();setStates(initialStates(next));setAgents(next);
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next));setWarning('');}
  catch{setWarning('No se pudo guardar en el navegador. Cambios solo durante esta sesión.');}
 }
 function saveAgent(agent:Agent){
  if(editing==='new'&&agents.length>=MAX_AGENTS)return;
  saveCatalog(editing==='new'?[...agents,agent]:agents.map(a=>a.id===agent.id?agent:a));
  setSelectedId(agent.id);setEditing(null);
 }
 function selectAgent(a:Agent){if(editing)return;setSelectedId(a.id);}
 const current=taskStates[selected.id]??'offline';
 const chosen=workspace.projects.find(p=>p.id===projectId)??workspace.projects[0];
 const chosenId=chosen?.id??'';
 const chosenTasks=workspace.tasks.filter(t=>t.projectId===chosenId);
 const nav=[['home','Inicio'],['office','Oficina 3D'],['projects','Proyectos'],['agents','Agentes'],['settings','Configuración']] as const;
 function go(next:typeof page){setPage(next);window.scrollTo({top:0});}
 function planFocus(){document.getElementById('plan-section')?.scrollIntoView({block:'start',behavior:'smooth'});}
 const awaiting=run?.phase==='review'||run?.phase==='final';
 const currentTask=run?workspace.tasks.find(t=>t.id===run.plan.tasks[run.index]?.id):undefined;
 const currentWorker=agents.find(a=>a.id===currentTask?.agentId);
 const runStatus=run?.phase==='paused'?'Pausado':run?.phase==='review'?'Revisión QA':run?.phase==='final'?'Por cerrar':run?.phase==='completed'?'Cerrado':run?.phase==='cancelled'?'Cancelado':run?.phase==='blocked'?'Bloqueado':run?.phase==='running'?'En ejecución':'Sin ejecución';
 return <main className="app-shell">
 <nav className="sidebar" aria-label="Navegación principal"><strong>Agent Office</strong><small>WORKSPACE</small>{nav.map(([id,label])=><button key={id} aria-current={page===id?'page':undefined} onClick={()=>go(id)}>{label}{id==='projects'&&awaiting?' · 1 por aprobar':''}</button>)}<small>Modo local simulado</small></nav>
 <div className="workspace-content"><header><div><small>WORKSPACE / DEMO</small><h1>{nav.find(([id])=>id===page)?.[1]}</h1><p>Dirige tu equipo de agentes especializados.</p></div><span className="mode">Modo simulado</span></header>
 {warning&&<p role="alert" className="storage-warning">{warning}</p>}
 {projectWarning&&<p role="alert" className="storage-warning">{projectWarning}</p>}
 <section className="panel command-center" hidden={page!=='home'}><h2>Centro de control</h2><div className="metric-grid">{[['Agentes activos',activeAgents.length],['Proyectos',workspace.projects.length],['Tareas completadas',workspace.tasks.filter(t=>t.status==='done').length],['Por aprobar',awaiting?1:0]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><h3>{run?workspace.projects.find(p=>p.id===run.plan.projectId)?.name:chosen?.name??'Sin proyecto seleccionado'}</h3><p role="status">{run?.message??'Crea un objetivo y genera un plan para comenzar.'}</p><div className="simulation-controls"><button className="primary-action" onClick={()=>go('projects')}>{awaiting?'Revisar aprobación':'Abrir proyectos'}</button><button onClick={()=>go('office')}>Ver oficina</button></div></section>
 {orchestrationLocked&&page!=='projects'&&<div className="panel run-banner"><strong>{run?.message}</strong><button className="manage-button" onClick={()=>go('projects')}>Ver ejecución / controles</button></div>}
 <div className={'layout workspace-layout page-'+page} hidden={page==='settings'}><section className="panel" hidden={page==='agents'}><div className="section-head"><h2>Oficina virtual</h2><span>{activeAgents.length} activos / {agents.length} agentes</span></div>
 {page==='projects'&&<div className="live-execution"><strong>{runStatus}</strong><span>{run?.message??'Aprueba un plan para iniciar el trabajo del equipo.'}</span>{currentTask&&orchestrationLocked&&<small>{currentWorker?.name??'Sin responsable'} · {currentTask.title}</small>}{awaiting&&<button className="manage-button" onClick={planFocus}>Revisar resultado</button>}</div>}
 <details className="demo-tools" hidden={page!=='office'}><summary>Herramientas de prueba · demo independiente</summary><div className="simulation-controls">
 <button disabled={running||!steps.length||!!editing||hasActiveTasks||orchestrationLocked} onClick={()=>{reset();setStarted(true);setRunning(true);}}>Iniciar demo de oficina</button>
 <button disabled={!running} onClick={()=>setRunning(false)}>Detener</button>
 <button disabled={running||!!editing||!started||step>=steps.length||hasActiveTasks||orchestrationLocked} onClick={()=>setRunning(true)}>Continuar</button>
 <button disabled={orchestrationLocked} onClick={reset}>Reiniciar demo</button>
 <small role="status">{running?'En ejecución':started&&step===steps.length?'Finalizada':'Detenida'} · {step}/{steps.length}</small>
 </div></details>
 {page!=='agents'&&page!=='settings'&&<SceneBoundary><Suspense fallback={<p>Cargando oficina 3D…</p>}><OfficeScene agents={activeAgents} selectedId={selected.id} onSelect={selectAgent} states={taskStates} reviewerId={run?.phase==='review'?run.plan.reviewerId:undefined} pausedIds={run?.phase==='paused'&&currentTask?[currentTask.agentId]:[]}/></Suspense></SceneBoundary>}
 <p className="note">Arrastra para girar, usa la rueda para acercarte y selecciona un escritorio o personaje. Disponible: zona de espera. Coordinando: reuniones. Trabajando: escritorio. Revisión: zona QA. La demo independiente solo está disponible en Oficina 3D. {editing?"Guarda o cancela la edición antes de seleccionar otro agente.":""}</p>
 </section><section className="panel team-panel" hidden={page!=='agents'&&page!=='office'}><div className="section-head"><h2>Equipo ({agents.length}/{MAX_AGENTS})</h2><button className="manage-button" disabled={running||!!editing||orchestrationLocked||agents.length>=MAX_AGENTS} onClick={()=>setEditing('new')}>+ Nuevo agente</button></div>
 <div className="stations">{agents.map(a=><button key={a.id} disabled={!!editing} aria-pressed={selected.id===a.id} onClick={()=>selectAgent(a)} className="station"><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small><i className="status-dot" style={{background:statuses[taskStates[a.id]??'offline'].color}}/>{a.active?statuses[taskStates[a.id]??'offline'].label:'Desactivado'}</small></button>)}</div>
 </section><aside className="panel" hidden={page!=='agents'&&page!=='office'}>{editing?<AgentEditor key={editing==='new'?'new':selected.id} agent={editing==='edit'?selected:undefined} onSave={saveAgent} onCancel={()=>setEditing(null)}/>:<>
 <small>AGENTE SELECCIONADO</small><h2>{selected.name}</h2><p>{selected.role}</p><hr/>
 <p><i className="status-dot" style={{background:statuses[current].color}}/>{selected.active?statuses[current].label:'Desactivado'} · simulado</p>
 <label className="status-picker">Cambiar estado de prueba<select value={current} disabled={running||orchestrationLocked||!selected.active||workspace.tasks.some(t=>t.agentId===selected.id&&['working','review','blocked'].includes(t.status))} onChange={e=>change(selected.id,e.target.value as AgentStatus)}>{Object.entries(statuses).map(([id,s])=><option key={id} value={id}>{s.label}</option>)}</select></label>
 <p>{selected.description}</p><p>Proveedor: {selected.provider} (sin conexión)</p><p>Modelo: {selected.model||'Sin configurar'}</p><p>Límite: {selected.maxTokens} tokens</p><p>Herramientas: ninguna habilitada</p>
 <div className="simulation-controls"><button disabled={running||orchestrationLocked} onClick={()=>setEditing('edit')}>Editar</button><button disabled={running||orchestrationLocked} onClick={()=>saveCatalog(agents.map(a=>a.id===selected.id?{...a,active:!a.active}:a))}>{selected.active?'Desactivar':'Reactivar'}</button></div>
 <hr/><h2>Actividad de demo y pruebas</h2><div className="activity-log">{events.length===0?<p className="note">Sin actividad registrada.</p>:events.map(e=><div key={e.id}><small>{e.time}</small><strong>{agents.find(a=>a.id===e.agentId)?.name}</strong><span>{statuses[e.status].label}</span></div>)}</div>
 </>}</aside></div>
 <div hidden={page!=='projects'}><div className="panel workflow-strip"><strong>{chosen?.name??'Nuevo proyecto'}</strong><span>Objetivo → Plan → Ejecución → QA → Cierre</span><span>{progress(chosenTasks)}% completado</span><label className="status-picker">Proyecto<select value={chosenId} disabled={orchestrationLocked||draftBusy||running||!!editing} onChange={e=>setProjectId(e.target.value)}>{workspace.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="manage-button" disabled={orchestrationLocked||draftBusy} onClick={()=>document.getElementById('objective-section')?.scrollIntoView({block:'start',behavior:'smooth'})}>Crear / editar objetivo</button></div>
 <div id="plan-section"><OrchestratorPanel data={workspace} agents={agents} onChange={next=>{setStates(initialStates(agents));saveWorkspace(next);}} disabled={running||!!editing||draftBusy} run={run} setRun={setRun} projectId={chosenId} onPlanningChange={setPlanning} onStart={()=>{setPlanning(false);setPage('projects');window.scrollTo({top:0,behavior:'smooth'});}}/></div>
 <div id="objective-section"><ProjectBoard data={workspace} agents={agents} onChange={next=>{reset();saveWorkspace(next);}} disabled={running||!!editing||orchestrationLocked} projectId={chosenId} setProjectId={setProjectId} onPlan={planFocus} onDraftChange={setDraftBusy}/></div></div>
 <section className="panel" hidden={page!=='settings'}><h2>Configuración del entorno</h2><p>Modo simulado · sin conexión a proveedores ni herramientas externas.</p><p>Los modelos y límites individuales se configuran en Agentes.</p><p>Persistencia: LocalStorage del navegador. La ejecución activa no se recupera tras recargar.</p><p>Hasta 30 tareas por plan y dos reintentos por tarea. No se consumen tokens externos.</p><button className="manage-button" onClick={()=>go('agents')}>Configurar agentes</button></section>
 <p className="note">Las tareas en progreso, revisión o bloqueo tienen prioridad sobre los estados manuales. La simulación de demostración se deshabilita mientras existan estas tareas. No se ejecutan modelos reales.</p>
 <footer>Agent Office · AO-007.1 · Sin conexiones IA activas</footer></div></main>;
}
