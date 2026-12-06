import {useState,useEffect,type Dispatch,type SetStateAction} from 'react';
import type {Agent} from './agents';
import {priorityLabels,type Workspace} from './projects';
import {propose,planError,startRun,review,stopRun,pauseRun,resumeRun,finishRun,MAX_RETRIES,type Plan,type Run} from './orchestrator';

import type {Execution,Proposal,ExecutionAction} from './api/client';
type Remote={propose:(projectId:string)=>Promise<Proposal>;start:(proposal:Proposal)=>Promise<Execution>;review:(run:Execution,approve:boolean)=>Promise<Execution>;control:(run:Execution,action:Exclude<ExecutionAction,'review'>)=>Promise<Execution>};
type Props={remote?:Remote;data:Workspace;agents:Agent[];onChange:(data:Workspace)=>void;disabled:boolean;run:Run|null;setRun:Dispatch<SetStateAction<Run|null>>;projectId:string;onStart:()=>void;onPlanningChange:(active:boolean)=>void};
export default function OrchestratorPanel({remote,data,agents,onChange,disabled,run,setRun,projectId,onStart,onPlanningChange}:Props){

 const project=data.projects.find(p=>p.id===projectId)??data.projects[0];
 const [plan,setPlan]=useState<Plan|null>(null);
 const [proposal,setProposal]=useState<Proposal|null>(null);
 const [saving,setSaving]=useState(false);

 const [error,setError]=useState('');
 const locked=!!run&&!['completed','cancelled'].includes(run.phase);
 const problem=plan&&!remote?planError(plan,data,agents):'';
 const approvalBlock=disabled||saving?'Finaliza la edición o comprueba la disponibilidad del entorno.':problem;
 useEffect(()=>{setPlan(null);setProposal(null);setError('');},[projectId]);
 useEffect(()=>{onPlanningChange(!!plan&&!locked&&!disabled);},[plan,locked,disabled,onPlanningChange]);
 async function request<T>(fn:()=>Promise<T>,success:(result:T)=>void,onFailure?:()=>void){
  if(disabled||saving)return;
  setSaving(true);setError('');
  try{success(await fn());}catch(reason){setError(reason instanceof Error?reason.message:'Operación rechazada.');onFailure?.();}finally{setSaving(false);}
 }
 function generate(){
  if(!project||disabled||locked)return;
  if(remote){setPlan(null);setProposal(null);void request(()=>remote.propose(project.id),value=>{setProposal(value);setPlan(value.plan);});return;}
  setPlan(propose(project,data,agents));setError('');setRun(null);
 }
 function start(){
  if(!plan||locked||disabled||plan.projectId!==project?.id)return;
  if(remote){if(!proposal)return;void request(()=>remote.start(proposal),()=>{setPlan(null);setProposal(null);onPlanningChange(false);onStart();},()=>{setPlan(null);setProposal(null);});return;}
  const next=startRun(plan,data,agents);if('error' in next){setError(next.error);return;}onChange(next.data);setRun(next.run);setPlan(null);setError('');onPlanningChange(false);onStart();
 }
 function decide(approve:boolean){if(!run||run.phase!=='review')return;if(remote){void request(()=>remote.review(run as Execution,approve),()=>{});return;}const next=review(run,data,approve);onChange(next.data);setRun(next.run);}
 function pause(){if(run?.phase==='running'){if(remote){void request(()=>remote.control(run as Execution,'pause'),()=>{});return;}const next=pauseRun(run,data);onChange(next.data);setRun(next.run);}}
 function resume(){if(run?.phase==='paused'){if(remote){void request(()=>remote.control(run as Execution,'resume'),()=>{});return;}const next=resumeRun(run,data);onChange(next.data);setRun(next.run);}}
 function cancel(){if(run&&locked){if(remote){void request(()=>remote.control(run as Execution,'cancel'),()=>{});return;}const next=stopRun(run,data);onChange(next.data);setRun(next.run);}}
 function finish(){if(run?.phase==='final'){if(remote){void request(()=>remote.control(run as Execution,'finish'),()=>{});return;}const next=finishRun(run,data);onChange(next.data);setRun(next.run);}}
 return <section className="panel project-board">
 <div className="section-head"><h2>2. Plan y ejecución</h2><span>{remote?'Servidor · simulado':'Simulado'}</span></div>
 <p className="note">Procesa tareas del proyecto, no la demostración de oficina. No consulta fuentes externas, ejecuta código ni utiliza modelos reales.</p>
 {project?<p><strong>{project.name}</strong> · {project.objective}</p>:<p>Primero guarda el objetivo en Proyectos.</p>}
 <div className="simulation-controls"><button disabled={!project||locked||disabled||saving} onClick={generate}>Generar plan</button></div>
 {disabled&&!locked&&<p className="note">Finaliza la edición o comprueba la conexión antes de ejecutar.</p>}
 {error&&<p role="alert">{error}</p>}
 {plan&&!locked&&<div className="plan-preview">
 <h3>Propuesta para aprobación</h3><p className="note">Objetivo: {plan.objective}</p><p className="note">Alcance: {plan.scope||'Sin definir'}</p>
 <label className="status-picker">Responsable QA<select disabled={disabled||saving||!!remote} value={plan.reviewerId} onChange={e=>{setPlan({...plan,reviewerId:e.target.value});}}><option value="">Sin asignar</option>{agents.filter(a=>a.active&&(a.id==='qa'||/\bqa\b|calidad|prueba|validaci[oó]n|testing/i.test(a.name+' '+a.role))).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {remote&&<p className="note">El plan del servidor es inmutable. Para modificar responsables, descarta el plan, edita las tareas y genera uno nuevo.</p>}
 {plan.tasks.map((t,i)=><div key={t.id} className="task-card"><strong>{i+1}. {t.title}</strong><span>{t.description}</span><small>Prioridad {priorityLabels[t.priority]}</small><label className="status-picker">Responsable<select disabled={disabled||saving||!!remote} value={t.agentId} onChange={e=>{setPlan({...plan,tasks:plan.tasks.map(x=>x.id===t.id?{...x,agentId:e.target.value}:x)});}}><option value="">Sin asignar</option>{agents.filter(a=>a.active).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>)}
 {approvalBlock?<p role="alert" className="storage-warning" id="plan-approval-reason"><strong>No se puede aprobar:</strong> {approvalBlock}</p>:<p role="status" id="plan-approval-reason" className="task-notice">Plan válido. Al pulsar Aprobar e iniciar, autorizas el plan y sus responsables.</p>}
 <div className="simulation-controls"><button className="primary-action" disabled={!!approvalBlock} onClick={start}>Aprobar e iniciar ejecución</button><button disabled={saving} onClick={()=>{setPlan(null);setProposal(null);}}>Descartar plan</button></div>
 </div>}
 {run&&<div className="plan-preview"><h3>Ejecución: {data.projects.find(p=>p.id===run.plan.projectId)?.name}</h3><p role="status">{run.message}</p><progress max={run.plan.tasks.length} value={run.index}/><p>{run.index}/{run.plan.tasks.length} tareas revisadas · Reintentos {run.retries}/{MAX_RETRIES}</p>
 {run.phase==='review'&&<p className="note">QA simulado: {agents.find(a=>a.id===run.plan.reviewerId)?.name}. Revisa el resultado ficticio antes de decidir.</p>}
 {run.phase==='review'&&<div className="task-card"><strong>{run.plan.tasks[run.index]?.title}</strong><p>{remote?(run as Execution).steps[run.index]?.result:data.tasks.find(t=>t.id===run.plan.tasks[run.index]?.id)?.result}</p></div>}
 <div className="simulation-controls">
 {run.phase==='running'&&<button disabled={!!remote&&(disabled||saving)} onClick={pause}>Pausar</button>}
 {run.phase==='paused'&&<button disabled={!!remote&&(disabled||saving)} onClick={resume}>Continuar</button>}
 {run.phase==='review'&&<><button disabled={!!remote&&(disabled||saving)} onClick={()=>decide(true)}>Aprobar QA</button><button disabled={!!remote&&(disabled||saving)} onClick={()=>decide(false)}>Rechazar y reintentar</button></>}
 {run.phase==='final'&&<button disabled={!!remote&&(disabled||saving)} onClick={finish}>Aprobar cierre</button>}
 {locked&&<button disabled={!!remote&&(disabled||saving)} onClick={cancel}>Cancelar ejecución</button>}
 </div></div>}
 </section>;
}
