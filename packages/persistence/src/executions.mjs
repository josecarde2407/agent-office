// Persisted execution state. Every write is called inside the service's transaction.
export function createExecutionRepository(db) {
  const active = () => db.prepare("SELECT id FROM executions WHERE phase NOT IN ('completed','cancelled')").get()?.id;
  const revision = () => ({logs:db.prepare('SELECT coalesce(max(rowid),0) AS n FROM activity_logs').get().n,runs:db.prepare('SELECT coalesce(max(rowid),0) AS n FROM executions').get().n});
  function get(id) {
    const row=db.prepare('SELECT * FROM executions WHERE id=?').get(id);
    if(!row)return undefined;
    const steps=db.prepare('SELECT id,task_id AS taskId,position,agent_id AS agentId,title,description,priority,status,retries,result FROM execution_steps WHERE execution_id=? ORDER BY position').all(id);
    const approvals=db.prepare('SELECT id,step_id AS stepId,kind,decision,attempt,decided_at AS decidedAt,note FROM approvals WHERE execution_id=? ORDER BY rowid').all(id);
    const plan=row.plan_snapshot===null?null:JSON.parse(row.plan_snapshot);
    if(!plan||plan.projectId!==row.project_id||plan.reviewerId!==row.reviewer_id||plan.objective!==row.objective||plan.scope!==row.scope)throw Error('Execution has no consistent approved plan snapshot');
    if(steps.length!==row.task_count||steps.some((s,i)=>s.position!==i))throw Error('Invalid persisted execution steps');
    return {id:row.id,plan,phase:row.phase,index:row.current_index,retries:row.retries,message:row.message,createdAt:row.created_at,updatedAt:row.updated_at,steps,approvals};
  }
  function insert(id,run,time,data,newId) {
    const p=run.plan;
    db.prepare('INSERT INTO executions(id,project_id,reviewer_id,objective,scope,phase,task_count,current_index,retries,message,created_at,updated_at,plan_snapshot) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,p.projectId,p.reviewerId,p.objective,p.scope,run.phase,p.tasks.length,run.index,run.retries,run.message,time,time,JSON.stringify(p));
    const statement=db.prepare('INSERT INTO execution_steps(id,execution_id,project_id,task_id,position,agent_id,title,description,priority,status,retries,result) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    for(const [position,t] of p.tasks.entries()){
      const current=data.tasks.find(x=>x.id===t.id);
      statement.run(newId(),id,p.projectId,t.id,position,t.agentId,t.title,t.description,t.priority,current.status,0,current.result);
    }
  }
  function update(id,run,time,data,previous) {
    db.prepare('UPDATE executions SET phase=?,current_index=?,retries=?,message=?,updated_at=? WHERE id=?').run(run.phase,run.index,run.retries,run.message,time,id);
    const statement=db.prepare('UPDATE execution_steps SET status=?,retries=?,result=? WHERE id=? AND execution_id=?');
    for(const s of previous.steps){
      const current=data.tasks.find(t=>t.id===s.taskId);
      if(!current)throw Error('Execution task missing');
      const retries=s.position===run.index?run.retries:s.retries;
      statement.run(current.status,retries,current.result,s.id,id);
    }
  }
  function approve(id,stepId,kind,decision,attempt,time,newId,note='') {
    db.prepare('INSERT INTO approvals(id,execution_id,step_id,kind,decision,attempt,decided_at,note) VALUES (?,?,?,?,?,?,?,?)').run(newId(),id,stepId,kind,decision,attempt,time,note);
  }
  function log(id,h,eventType) {
    db.prepare('INSERT INTO activity_logs(id,project_id,execution_id,event_type,message,occurred_at) VALUES (?,?,?,?,?,?)').run(h.id,h.projectId,id,eventType,h.message,h.time);
  }
  return {active,revision,get,insert,update,approve,log};
}
