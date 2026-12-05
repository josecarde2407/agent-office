import { useState, lazy, Suspense, Component, type ReactNode } from 'react';
const OfficeScene = lazy(() => import('./office/OfficeScene'));
class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}> {
 state = {failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed ? <p className="note">No se pudo iniciar la escena 3D. La lista de agentes sigue disponible.</p> : this.props.children;}
}
import { agents } from './agents';
export default function App() {
 const [selected,setSelected] = useState(agents[0]);
 return <main><header><div><small>WORKSPACE / DEMO</small><h1>Agent Office</h1><p>Tu equipo de agentes especializados.</p></div><span className="mode">Modo simulado</span></header>
 <div className="layout"><section className="panel"><div className="section-head"><h2>Oficina virtual</h2><span>{agents.length} agentes</span></div><SceneBoundary><Suspense fallback={<p>Cargando oficina 3D…</p>}><OfficeScene agents={agents} selectedId={selected.id} onSelect={setSelected}/></Suspense></SceneBoundary><p className="note">Arrastra para girar, usa la rueda para acercarte y selecciona un escritorio o personaje.</p><div className="stations">{agents.map(a=><button key={a.id} aria-pressed={selected.id===a.id} onClick={()=>setSelected(a)} className="station"><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small>Disponible · simulado</small></button>)}</div><p className="note">Los agentes están disponibles en modo simulado. Los movimientos vinculados a tareas llegarán en AO-004.</p></section><aside className="panel"><small>AGENTE SELECCIONADO</small><h2>{selected.name}</h2><p>{selected.role}</p><hr/><p>Estado: disponible (simulado)</p><p>Proveedor: sin configurar</p><p>Herramientas: ninguna habilitada</p><hr/><small>AO-003 · Oficina virtual</small></aside></div><footer>Agent Office · v0.1.0 · Sin conexiones IA activas</footer></main>;
}
