import { useState, useEffect, lazy, Suspense, Component, type ReactNode } from 'react';
import { agents } from './agents';
import { statuses, initialStates, demoSteps, type AgentStatus, type ActivityEvent } from './agentActivity';
const OfficeScene = lazy(() => import('./office/OfficeScene'));
class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}> {
 state = {failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed ? <p className="note">No se pudo iniciar la escena 3D. La lista de agentes sigue disponible.</p> : this.props.children;}
}
export default function App() {
 const [selected,setSelected] = useState(agents[0]);
 const [states,setStates] = useState(initialStates);
 const [events,setEvents] = useState<ActivityEvent[]>([]);
 const [running,setRunning] = useState(false);
 const [step,setStep] = useState(0);
 function reset(){setRunning(false);setStep(0);setStates(initialStates());setEvents([]);}
 function change(agentId:string,status:AgentStatus){
  setStates(prev=>({...prev,[agentId]:status}));
  const time=new Date().toLocaleTimeString('es-PE');
  setEvents(prev=>[{id:(prev[0]?.id??0)+1,agentId,status,time},...prev].slice(0,40));
 }
 useEffect(()=>{
  if(!running)return;
  if(step>=demoSteps.length){setRunning(false);return;}
  const timer=window.setTimeout(()=>{
   const next=demoSteps[step];change(next.agentId,next.status);setStep(step+1);
  },7000);
  return ()=>window.clearTimeout(timer);
 },[running,step]);
 const current=states[selected.id];
 return <main>
 <header><div><small>WORKSPACE / DEMO</small><h1>Agent Office</h1><p>Tu equipo de agentes especializados.</p></div><span className="mode">Modo simulado</span></header>
 <div className="layout"><section className="panel"><div className="section-head"><h2>Oficina virtual</h2><span>{agents.length} agentes</span></div>
 <div className="simulation-controls">
 <button disabled={running} onClick={()=>{reset();setRunning(true);}}>Iniciar simulación</button>
 <button disabled={!running} onClick={()=>setRunning(false)}>Detener</button>
 <button disabled={running||step>=demoSteps.length||events.length===0} onClick={()=>setRunning(true)}>Continuar</button>
 <button onClick={reset}>Reiniciar</button>
 <small role="status">{running?'En ejecución':step===demoSteps.length?'Finalizada':'Detenida'} · {step}/{demoSteps.length}</small>
 </div>
 <SceneBoundary><Suspense fallback={<p>Cargando oficina 3D…</p>}><OfficeScene agents={agents} selectedId={selected.id} onSelect={setSelected} states={states}/></Suspense></SceneBoundary>
 <p className="note">Arrastra para girar, usa la rueda para acercarte y selecciona un escritorio o personaje.</p>
 <div className="stations">{agents.map(a=><button key={a.id} aria-pressed={selected.id===a.id} onClick={()=>setSelected(a)} className="station"><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small><i className="status-dot" style={{background:statuses[states[a.id]].color}}/>{statuses[states[a.id]].label}</small></button>)}</div>
 </section><aside className="panel"><small>AGENTE SELECCIONADO</small><h2>{selected.name}</h2><p>{selected.role}</p><hr/>
 <p><i className="status-dot" style={{background:statuses[current].color}}/>{statuses[current].label} · simulado</p>
 <label className="status-picker">Cambiar estado de prueba<select value={current} disabled={running} onChange={e=>change(selected.id,e.target.value as AgentStatus)}>{Object.entries(statuses).map(([id,s])=><option key={id} value={id}>{s.label}</option>)}</select></label>
 <p>Proveedor: sin configurar</p><p>Herramientas: ninguna habilitada</p><hr/>
 <h2>Actividad reciente</h2><div className="activity-log">{events.length===0?<p className="note">Sin actividad registrada.</p>:events.map(e=><div key={e.id}><small>{e.time}</small><strong>{agents.find(a=>a.id===e.agentId)?.name}</strong><span>{statuses[e.status].label}</span></div>)}</div>
 </aside></div><footer>Agent Office · AO-004 · Sin conexiones IA activas</footer></main>;
}
