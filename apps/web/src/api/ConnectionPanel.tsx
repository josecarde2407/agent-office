import {useEffect,useState} from 'react';
import {createApi,ApiError,type Snapshot} from './client';
import {startPolling} from './polling';
export default function ConnectionPanel({onDemo}:{onDemo:()=>void}){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [error,setError]=useState('');
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const api=createApi();
  return startPolling({load:api.snapshot,onValue:value=>{setSnapshot(value);setError('');},onError:reason=>setError(reason instanceof ApiError?reason.message:'Error de conexión.')});
 },[attempt]);
 return <main className="app-shell"><div className="workspace-content"><header><div><small>AGENT OFFICE / BACKEND</small><h1>Modo conectado</h1><p>Consulta de conectividad · AO-008.6.1</p></div><span className="mode">{error?'Sin conexión':snapshot?'Conectado':'Conectando…'}</span></header>
 <section className="panel"><h2>Estado del servidor</h2>
 {error?<p role="alert" className="storage-warning">{error} Los datos mostrados, si existen, son de la última consulta exitosa.</p>:<p role="status">{snapshot?'SQLite disponible. Consulta actualizada.':'Consultando API local…'}</p>}
 {snapshot&&<div className="metric-grid">{[['Agentes',snapshot.workspace.agents.length],['Proyectos',snapshot.workspace.projects.length],['Tareas',snapshot.workspace.tasks.length],['Ejecución',snapshot.execution?.phase??'Sin ejecución']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>}
 <p className="note">Este bloque solo consulta el servidor. La edición, el control de ejecuciones y la importación de datos se habilitarán en los siguientes bloques. No se escribe en LocalStorage ni se inicia el temporizador de demo.</p>
 <div className="simulation-controls"><button onClick={()=>{setSnapshot(null);setError('');setAttempt(n=>n+1);}}>Reconectar</button><button onClick={onDemo}>Volver al selector</button></div>
 </section></div></main>;
}
