import type {AgentStates,AgentStatus} from '../agentActivity';
import type {Snapshot} from '../api/client';

// Pure projection of the last server snapshot. Never advances a run.
export function connectedOffice(snapshot:Snapshot,connected:boolean,planning=false){
 const {agents,tasks}=snapshot.workspace;
 const run=snapshot.execution&& !['completed','cancelled'].includes(snapshot.execution.phase)?snapshot.execution:null;
 const coordinator=agents.find(a=>a.active&&a.id==='coordinator')??agents.find(a=>a.active&&/coordin|planific/i.test(a.name+' '+a.role));
 const step=run?.steps[run.index];
 const reviewerId=connected&&run?.phase==='review'&&agents.some(a=>a.active&&a.id===run.plan.reviewerId)?run.plan.reviewerId:undefined;
 const states:AgentStates={};
 for(const a of agents){
  const assigned=tasks.filter(t=>t.agentId===a.id);
  let status:AgentStatus='available';
  if(!connected||!a.active)status='offline';
  else if(reviewerId===a.id)status='working';
  else if(step?.agentId===a.id&&run?.phase==='review')status='approval';
  else if(step?.agentId===a.id&&run?.phase==='blocked')status='blocked';
  else if(step?.agentId===a.id&&(run?.phase==='running'||run?.phase==='paused'))status=step.status==='working'?'working':'available';
  else if(assigned.some(t=>t.status==='working'))status='working';
  else if(assigned.some(t=>t.status==='review'))status='approval';
  else if(assigned.some(t=>t.status==='blocked'))status='blocked';
  else if(((planning&&!run)||run?.phase==='final')&&coordinator?.id===a.id)status='coordinating';
  states[a.id]=status;
 }
 const activeAgents=agents.filter(a=>a.active);
 const pausedIds=!connected?activeAgents.map(a=>a.id):run?.phase==='paused'&&step?[step.agentId]:[];
 return {activeAgents,states,reviewerId,pausedIds};
}
