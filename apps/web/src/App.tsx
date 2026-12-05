import {useState,useEffect,lazy,Suspense,Component,type ReactNode} from 'react';
import {loadAgents,STORAGE_KEY,MAX_AGENTS,type Agent} from './agents';
import AgentEditor from './AgentEditor';
import {statuses,initialStates,demoSteps,type AgentStatus,type ActivityEvent} from './agentActivity';
const OfficeScene=lazy(()=>import('./office/OfficeScene'));
class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<p className="note">No se pudo iniciar la escena 3D. Utiliza la lista de agentes.</p>:this.props.children;}
}
export default function App(){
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
 const current=states[selected.id]??'offline';
 return <main>
 <header><div><small>WORKSPACE / DEMO</small><h1>Agent Office</h1><p>Tu equipo de agentes especializados.</p></div><span className="mode">Modo simulado</span></header>
 {warning&&<p role="alert" className="storage-warning">{warning}</p>}
 <div className="layout"><section className="panel"><div className="section-head"><h2>Oficina virtual</h2><span>{activeAgents.length} activos / {agents.length} agentes</span></div>
 <div className="simulation-controls">
 <button disabled={running||!steps.length||!!editing} onClick={()=>{reset();setStarted(true);setRunning(true);}}>Iniciar simulación</button>
 <button disabled={!running} onClick={()=>setRunning(false)}>Detener</button>
 <button disabled={running||!!editing||!started||step>=steps.length} onClick={()=>setRunning(true)}>Continuar</button>
 <button onClick={reset}>Reiniciar</button>
 <small role="status">{running?'En ejecución':started&&step===steps.length?'Finalizada':'Detenida'} · {step}/{steps.length}</small>
 </div>
 <SceneBoundary><Suspense fallback={<p>Cargando oficina 3D…</p>}><OfficeScene agents={activeAgents} selectedId={selected.id} onSelect={selectAgent} states={states}/></Suspense></SceneBoundary>
 <p className="note">Arrastra para girar, usa la rueda para acercarte y selecciona un escritorio o personaje. La secuencia automática utiliza los agentes iniciales activos; prueba los nuevos mediante el selector manual. {editing?"Guarda o cancela la edición antes de seleccionar otro agente.":""}</p>
 <div className="section-head"><h2>Equipo ({agents.length}/{MAX_AGENTS})</h2><button className="manage-button" disabled={running||!!editing||agents.length>=MAX_AGENTS} onClick={()=>setEditing('new')}>+ Nuevo agente</button></div>
 <div className="stations">{agents.map(a=><button key={a.id} disabled={!!editing} aria-pressed={selected.id===a.id} onClick={()=>selectAgent(a)} className="station"><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small><i className="status-dot" style={{background:statuses[states[a.id]??'offline'].color}}/>{a.active?statuses[states[a.id]??'offline'].label:'Desactivado'}</small></button>)}</div>
 </section><aside className="panel">{editing?<AgentEditor key={editing==='new'?'new':selected.id} agent={editing==='edit'?selected:undefined} onSave={saveAgent} onCancel={()=>setEditing(null)}/>:<>
 <small>AGENTE SELECCIONADO</small><h2>{selected.name}</h2><p>{selected.role}</p><hr/>
 <p><i className="status-dot" style={{background:statuses[current].color}}/>{selected.active?statuses[current].label:'Desactivado'} · simulado</p>
 <label className="status-picker">Cambiar estado de prueba<select value={current} disabled={running||!selected.active} onChange={e=>change(selected.id,e.target.value as AgentStatus)}>{Object.entries(statuses).map(([id,s])=><option key={id} value={id}>{s.label}</option>)}</select></label>
 <p>{selected.description}</p><p>Proveedor: {selected.provider} (sin conexión)</p><p>Modelo: {selected.model||'Sin configurar'}</p><p>Límite: {selected.maxTokens} tokens</p><p>Herramientas: ninguna habilitada</p>
 <div className="simulation-controls"><button disabled={running} onClick={()=>setEditing('edit')}>Editar</button><button disabled={running} onClick={()=>saveCatalog(agents.map(a=>a.id===selected.id?{...a,active:!a.active}:a))}>{selected.active?'Desactivar':'Reactivar'}</button></div>
 <hr/><h2>Actividad reciente</h2><div className="activity-log">{events.length===0?<p className="note">Sin actividad registrada.</p>:events.map(e=><div key={e.id}><small>{e.time}</small><strong>{agents.find(a=>a.id===e.agentId)?.name}</strong><span>{statuses[e.status].label}</span></div>)}</div>
 </>}</aside></div><footer>Agent Office · AO-005 · Sin conexiones IA activas</footer></main>;
}
