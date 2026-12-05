import { useState } from 'react';
import { agents } from './agents';
export default function App() {
 const [selected,setSelected] = useState(agents[0]);
 return <main><header><div><small>WORKSPACE / DEMO</small><h1>Agent Office</h1><p>Tu equipo de agentes especializados.</p></div><span className="mode">Modo simulado</span></header>
 <div className="layout"><section className="panel"><div className="section-head"><h2>Equipo inicial</h2><span>{agents.length} agentes</span></div><div className="stations">{agents.map(a=><button key={a.id} aria-pressed={selected.id===a.id} onClick={()=>setSelected(a)} className="station"><div className="avatar" style={{color:a.color}}><i/><b/><em/></div><strong>{a.name}</strong><span>{a.role}</span><small>Disponible · simulado</small></button>)}</div><p className="note">La oficina 3D se incorporará en AO-003. Esta pantalla valida la estructura inicial y selección de agentes.</p></section><aside className="panel"><small>AGENTE SELECCIONADO</small><h2>{selected.name}</h2><p>{selected.role}</p><hr/><p>Estado: disponible (simulado)</p><p>Proveedor: sin configurar</p><p>Herramientas: ninguna habilitada</p><hr/><small>AO-002 · Aplicación base</small></aside></div><footer>Agent Office · v0.1.0 · Sin conexiones IA activas</footer></main>;
}
