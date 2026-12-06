import {useState} from 'react';
import App from './App';
import ConnectionPanel from './api/ConnectionPanel';
type Mode='select'|'demo'|'connected';
export default function ModeSelector(){
 const [mode,setMode]=useState<Mode>('select');
 if(mode==='connected')return <ConnectionPanel onDemo={()=>setMode('select')}/>;
 if(mode==='demo')return <><div className="panel" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12}}><strong>Demo local · datos del navegador</strong><button className="manage-button" onClick={()=>{if(window.confirm('Volver al selector detendrá la simulación local. Los datos guardados se conservan.'))setMode('select');}}>Cambiar modo</button></div><App/></>;
 return <main className="app-shell"><div className="workspace-content"><header><div><small>AGENT OFFICE</small><h1>Selecciona el entorno</h1><p>Los datos de demo y del servidor son independientes.</p></div></header><section className="panel"><h2>Modo conectado</h2><p>Gestiona agentes, proyectos y tareas en SQLite. Planifica y controla ejecuciones simuladas en el servidor.</p><button className="primary-action" onClick={()=>setMode('connected')}>Conectar al backend</button></section><section className="panel"><h2>Modo demo</h2><p>Utiliza la oficina y el orquestador local existentes sin conectar al backend.</p><button onClick={()=>setMode('demo')}>Abrir demo local</button></section></div></main>;
}
