import {useState,useEffect,type Dispatch,type SetStateAction} from 'react';
import type {Agent} from './agents';
import {record,priorityLabels,type Workspace} from './projects';
import {propose,planError,acceptPlan,tick,review,cancelRun,MAX_RETRIES,TICK_MS,type Plan,type Run} from './orchestrator';

type Props={data:Workspace;agents:Agent[];onChange:(data:Workspace)=>void;disabled:boolean;run:Run|null;setRun:Dispatch<SetStateAction<Run|null>>};
export default function OrchestratorPanel({data,agents,onChange,disabled,run,setRun}:Props){
 const [projectId,setProjectId]=useState('');
 const project=data.projects.find(p=>p.id===projectId)??data.projects[0];
 const [plan,setPlan]=useState<Plan|null>(null);
 const [approved,setApproved]=useState(false);
 const [error,setError]=useState('');
 const locked=!!run&&!['completed','cancelled'].includes(run.phase);
 const problem=plan?planError(plan,data,agents):'';
 const approvalBlock=disabled?'Detén la demo de oficina y finaliza la edición del agente.':problem;
 useEffect(()=>{if(approvalBlock)setApproved(false);},[approvalBlock]);
 useEffect(()=>{
  if(!run||run.phase!=='running')return;
  const timer=window.setTimeout(()=>{const next=tick(run,data,agents);onChange(next.data);setRun(next.run);},TICK_MS);
  return ()=>window.clearTimeout(timer);
 },[run,data,agents,onChange,setRun]);
 function generate(){
  if(!project||disabled||locked)return;
  setPlan(propose(project,data,agents));setApproved(false);setError('');setRun(null);
 }
 function start(){
  if(!plan||!approved||locked||disabled)return;
  const reason=planError(plan,data,agents);if(reason){setError(reason);return;}
  onChange(acceptPlan(plan,data));setRun({plan,phase:'running',index:0,retries:0,message:'Plan autorizado. Iniciando ejecución.'});setPlan(null);setApproved(false);setError('');
 }
 function decide(approve:boolean){if(!run||run.phase!=='review')return;const next=review(run,data,approve);onChange(next.data);setRun(next.run);}
 function pause(){if(run?.phase==='running'){onChange(record(data,run.plan.projectId,'Ejecución pausada'));setRun({...run,phase:'paused',message:'Ejecución pausada por usuario.'});}}
 function resume(){if(run?.phase==='paused'){onChange(record(data,run.plan.projectId,'Ejecución reanudada'));setRun({...run,phase:'running',message:'Ejecución reanudada.'});}}
 function cancel(){if(run&&locked){onChange(cancelRun(run,data));setRun({...run,phase:'cancelled',message:'Cancelada. Se conservan tareas completadas.'});}}
 function finish(){if(run?.phase==='final'){onChange(record(data,run.plan.projectId,'Proyecto cerrado: aprobación final humana.'));setRun({...run,phase:'completed',message:'Ejecución completada y cerrada.'});}}
 return <section className="panel project-board">
 <div className="section-head"><h2>Orquestador de proyectos</h2><span>Simulado</span></div>
 <p className="note">Procesa tareas del proyecto, no la demostración de oficina. No consulta fuentes externas, ejecuta código ni utiliza modelos reales.</p>
 {project?<label className="status-picker">Proyecto a ejecutar<select disabled={locked||disabled} value={project.id} onChange={e=>{setProjectId(e.target.value);setPlan(null);setApproved(false);setError('');}}>{data.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>:<p>Crea un proyecto en el tablero para comenzar.</p>}
 <div className="simulation-controls"><button disabled={!project||locked||disabled} onClick={generate}>Generar plan</button></div>
 {disabled&&!locked&&<p className="note">Detén la demostración o finaliza la edición antes de ejecutar.</p>}
 {error&&<p role="alert">{error}</p>}
 {plan&&!locked&&<div className="plan-preview">
 <h3>Propuesta para aprobación</h3><p className="note">Objetivo: {plan.objective}</p><p className="note">Alcance: {plan.scope||'Sin definir'}</p>
 <label className="status-picker">Responsable QA<select disabled={disabled} value={plan.reviewerId} onChange={e=>{setApproved(false);setPlan({...plan,reviewerId:e.target.value});}}><option value="">Sin asignar</option>{agents.filter(a=>a.active&&(a.id==='qa'||/\bqa\b|calidad|prueba|validaci[oó]n|testing/i.test(a.name+' '+a.role))).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {plan.tasks.map((t,i)=><div key={t.id} className="task-card"><strong>{i+1}. {t.title}</strong><span>{t.description}</span><small>Prioridad {priorityLabels[t.priority]}</small><label className="status-picker">Responsable<select disabled={disabled} value={t.agentId} onChange={e=>{setApproved(false);setPlan({...plan,tasks:plan.tasks.map(x=>x.id===t.id?{...x,agentId:e.target.value}:x)});}}><option value="">Sin asignar</option>{agents.filter(a=>a.active).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>)}
 {approvalBlock?<p role="alert" className="storage-warning" id="plan-approval-reason"><strong>No se puede aprobar:</strong> {approvalBlock}</p>:<p role="status" id="plan-approval-reason" className="task-notice">Plan válido. Marca la casilla para autorizar su ejecución.</p>}
 <label><input type="checkbox" checked={approved} disabled={!!approvalBlock} aria-describedby="plan-approval-reason" onChange={e=>setApproved(e.target.checked)}/> Apruebo este plan y sus responsables.</label>
 <div className="simulation-controls"><button disabled={!approved||!!approvalBlock} onClick={start}>Ejecutar proyecto</button><button onClick={()=>{setPlan(null);setApproved(false);}}>Descartar plan</button></div>
 </div>}
 {run&&<div className="plan-preview"><h3>Ejecución: {data.projects.find(p=>p.id===run.plan.projectId)?.name}</h3><p role="status">{run.message}</p><progress max={run.plan.tasks.length} value={run.index}/><p>{run.index}/{run.plan.tasks.length} tareas revisadas · Reintentos {run.retries}/{MAX_RETRIES}</p>
 {run.phase==='review'&&<p className="note">QA simulado: {agents.find(a=>a.id===run.plan.reviewerId)?.name}. Revisa el resultado ficticio en el Kanban antes de decidir.</p>}
 <div className="simulation-controls">
 {run.phase==='running'&&<button onClick={pause}>Pausar</button>}
 {run.phase==='paused'&&<button onClick={resume}>Continuar</button>}
 {run.phase==='review'&&<><button onClick={()=>decide(true)}>Aprobar QA</button><button onClick={()=>decide(false)}>Rechazar y reintentar</button></>}
 {run.phase==='final'&&<button onClick={finish}>Aprobar cierre</button>}
 {locked&&<button onClick={cancel}>Cancelar ejecución</button>}
 </div></div>}
 </section>;
}
