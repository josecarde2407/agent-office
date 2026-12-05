import {useState,useEffect,type Dispatch,type SetStateAction} from 'react';
import type {Agent} from './agents';
import {record,priorityLabels,type Workspace} from './projects';
import {propose,planError,acceptPlan,tick,review,cancelRun,MAX_RETRIES,type Plan,type Run} from './orchestrator';

type Props={data:Workspace;agents:Agent[];onChange:(data:Workspace)=>void;disabled:boolean;run:Run|null;setRun:Dispatch<SetStateAction<Run|null>>;projectId:string;onStart:()=>void;onPlanningChange:(active:boolean)=>void};
export default function OrchestratorPanel({data,agents,onChange,disabled,run,setRun,projectId,onStart,onPlanningChange}:Props){

 const project=data.projects.find(p=>p.id===projectId)??data.projects[0];
 const [plan,setPlan]=useState<Plan|null>(null);

 const [error,setError]=useState('');
 const locked=!!run&&!['completed','cancelled'].includes(run.phase);
 const problem=plan?planError(plan,data,agents):'';
 const approvalBlock=disabled?'Detén la demo de oficina y finaliza la edición del agente.':problem;
 useEffect(()=>{setPlan(null);setError('');},[projectId]);
 useEffect(()=>{onPlanningChange(!!plan&&!locked&&!disabled);},[plan,locked,disabled,onPlanningChange]);
 function generate(){
  if(!project||disabled||locked)return;
  setPlan(propose(project,data,agents));setError('');setRun(null);
 }
 function start(){
  if(!plan||locked||disabled||plan.projectId!==project?.id)return;
  const reason=planError(plan,data,agents);if(reason){setError(reason);return;}
  const initial:Run={plan,phase:'running',index:0,retries:0,message:'Plan autorizado.'};
  const next=tick(initial,acceptPlan(plan,data),agents);onChange(next.data);setRun(next.run);setPlan(null);setError('');onPlanningChange(false);onStart();
 }
 function decide(approve:boolean){if(!run||run.phase!=='review')return;const next=review(run,data,approve);onChange(next.data);setRun(next.run);}
 function pause(){if(run?.phase==='running'){onChange(record(data,run.plan.projectId,'Ejecución pausada'));setRun({...run,phase:'paused',message:'Ejecución pausada por usuario.'});}}
 function resume(){if(run?.phase==='paused'){onChange(record(data,run.plan.projectId,'Ejecución reanudada'));setRun({...run,phase:'running',message:'Ejecución reanudada.'});}}
 function cancel(){if(run&&locked){onChange(cancelRun(run,data));setRun({...run,phase:'cancelled',message:'Cancelada. Se conservan tareas completadas.'});}}
 function finish(){if(run?.phase==='final'){onChange(record(data,run.plan.projectId,'Proyecto cerrado: aprobación final humana.'));setRun({...run,phase:'completed',message:'Ejecución completada y cerrada.'});}}
 return <section className="panel project-board">
 <div className="section-head"><h2>2. Plan y ejecución</h2><span>Simulado</span></div>
 <p className="note">Procesa tareas del proyecto, no la demostración de oficina. No consulta fuentes externas, ejecuta código ni utiliza modelos reales.</p>
 {project?<p><strong>{project.name}</strong> · {project.objective}</p>:<p>Primero guarda el objetivo en Proyectos.</p>}
 <div className="simulation-controls"><button disabled={!project||locked||disabled} onClick={generate}>Generar plan</button></div>
 {disabled&&!locked&&<p className="note">Detén la demostración o finaliza la edición antes de ejecutar.</p>}
 {error&&<p role="alert">{error}</p>}
 {plan&&!locked&&<div className="plan-preview">
 <h3>Propuesta para aprobación</h3><p className="note">Objetivo: {plan.objective}</p><p className="note">Alcance: {plan.scope||'Sin definir'}</p>
 <label className="status-picker">Responsable QA<select disabled={disabled} value={plan.reviewerId} onChange={e=>{setPlan({...plan,reviewerId:e.target.value});}}><option value="">Sin asignar</option>{agents.filter(a=>a.active&&(a.id==='qa'||/\bqa\b|calidad|prueba|validaci[oó]n|testing/i.test(a.name+' '+a.role))).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {plan.tasks.map((t,i)=><div key={t.id} className="task-card"><strong>{i+1}. {t.title}</strong><span>{t.description}</span><small>Prioridad {priorityLabels[t.priority]}</small><label className="status-picker">Responsable<select disabled={disabled} value={t.agentId} onChange={e=>{setPlan({...plan,tasks:plan.tasks.map(x=>x.id===t.id?{...x,agentId:e.target.value}:x)});}}><option value="">Sin asignar</option>{agents.filter(a=>a.active).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>)}
 {approvalBlock?<p role="alert" className="storage-warning" id="plan-approval-reason"><strong>No se puede aprobar:</strong> {approvalBlock}</p>:<p role="status" id="plan-approval-reason" className="task-notice">Plan válido. Al pulsar Aprobar e iniciar, autorizas el plan y sus responsables.</p>}
 <div className="simulation-controls"><button className="primary-action" disabled={!!approvalBlock} onClick={start}>Aprobar e iniciar ejecución</button><button onClick={()=>{setPlan(null);}}>Descartar plan</button></div>
 </div>}
 {run&&<div className="plan-preview"><h3>Ejecución: {data.projects.find(p=>p.id===run.plan.projectId)?.name}</h3><p role="status">{run.message}</p><progress max={run.plan.tasks.length} value={run.index}/><p>{run.index}/{run.plan.tasks.length} tareas revisadas · Reintentos {run.retries}/{MAX_RETRIES}</p>
 {run.phase==='review'&&<p className="note">QA simulado: {agents.find(a=>a.id===run.plan.reviewerId)?.name}. Revisa el resultado ficticio antes de decidir.</p>}
 {run.phase==='review'&&<div className="task-card"><strong>{run.plan.tasks[run.index]?.title}</strong><p>{data.tasks.find(t=>t.id===run.plan.tasks[run.index]?.id)?.result}</p></div>}
 <div className="simulation-controls">
 {run.phase==='running'&&<button onClick={pause}>Pausar</button>}
 {run.phase==='paused'&&<button onClick={resume}>Continuar</button>}
 {run.phase==='review'&&<><button onClick={()=>decide(true)}>Aprobar QA</button><button onClick={()=>decide(false)}>Rechazar y reintentar</button></>}
 {run.phase==='final'&&<button onClick={finish}>Aprobar cierre</button>}
 {locked&&<button onClick={cancel}>Cancelar ejecución</button>}
 </div></div>}
 </section>;
}
