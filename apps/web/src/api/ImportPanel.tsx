import {useState} from 'react';
import type {ImportSource,ImportPreview} from './client';
import {readLocalSource,validPreview,importKinds} from './localImport';
type Props={disabled:boolean;preview:(source:ImportSource)=>Promise<ImportPreview>;commit:(source:ImportSource,token:string)=>Promise<ImportPreview>};
const labels={agents:'Agentes',projects:'Proyectos',tasks:'Tareas',history:'Historial'};
export default function ImportPanel({disabled,preview,commit}:Props){
 const [draft,setDraft]=useState<{source:ImportSource;view:ImportPreview}|null>(null);
 const [approved,setApproved]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 async function inspect(){
  if(disabled||busy)return;
  setBusy(true);setDraft(null);setApproved(false);setMessage('');
  try{
   const source=readLocalSource(localStorage);
   const view=await preview(source);
   if(!validPreview(view,source))throw Error('Vista previa inválida.');
   setDraft({source,view});
  }catch(e){setMessage(e instanceof Error?e.message:'No se pudo leer la vista previa.');}
  finally{setBusy(false);}
 }
 async function confirm(){
  if(disabled||busy||!draft||!approved)return;
  setBusy(true);setApproved(false);setMessage('');
  try{
   if(JSON.stringify(readLocalSource(localStorage))!==JSON.stringify(draft.source))throw Error('Los datos locales cambiaron. Genera una nueva vista previa.');
   const result=await commit(draft.source,draft.view.token);
   if(!validPreview(result,draft.source))throw Error('Respuesta de importación incierta. Consulta otra vista previa antes de repetir.');
   setMessage('Importación confirmada. Nuevos registros: '+importKinds.reduce((n,k)=>n+result.counts[k].insert,0)+'. Datos originales conservados.');
  }catch(e){setMessage(e instanceof Error?e.message:'No se pudo confirmar. Genera otra vista previa.');}
  finally{setDraft(null);setBusy(false);}
 }
 return <section className="panel"><h2>Importar datos de demo</h2><p>Operación opcional. No elimina ni modifica datos del navegador. SQLite conserva sus registros; los conflictos impiden la carga completa.</p>
 <button disabled={disabled||busy} onClick={()=>void inspect()}>Leer LocalStorage y generar vista previa</button>
 {message&&<p role="status">{message}</p>}
 {draft&&<><h3>Vista previa de importación</h3><p>Las tareas en progreso o revisión pasan a pendiente: {draft.view.resetTasks}. No se importan ejecuciones ni aprobaciones como evidencia del servidor. El historial se identifica como importado.</p>
 {importKinds.map(k=><details key={k}><summary>{labels[k]}: {draft.view.counts[k].insert} nuevos · {draft.view.counts[k].reuse} reutilizados</summary><div className="activity-log">{draft.view.mapping[k].map(m=><div key={m.sourceId}><strong>{m.action==='insert'?'Nuevo':'Reutilizar'}</strong><small>{m.sourceId} → {m.targetId}</small></div>)}</div></details>)}
 <label><input type="checkbox" checked={approved} disabled={disabled||busy} onChange={e=>setApproved(e.target.checked)}/> Confirmo la importación de los datos revisados y el reinicio a pendiente de las tareas interrumpidas.</label>
 <div className="simulation-controls"><button disabled={disabled||busy||!approved} onClick={()=>void confirm()}>Confirmar importación</button><button disabled={busy} onClick={()=>{setDraft(null);setApproved(false);}}>Descartar</button></div></>}
 </section>;
}
