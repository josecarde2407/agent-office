// SQLite mapping only. Business rules are applied by the API service.
export function createEntityRepository(db) {
  const agentColumns = 'id,name,role,color,description,instructions,provider,model,max_tokens AS maxTokens,active';
  const taskColumns = "id,project_id AS projectId,title,description,coalesce(agent_id,'') AS agentId,priority,status,result";
  const mapAgent = row => row ? { ...row, active: Boolean(row.active) } : undefined;
  const agents = () => db.prepare('SELECT '+agentColumns+' FROM agents ORDER BY rowid').all().map(mapAgent);
  const projects = () => db.prepare('SELECT id,name,objective,scope FROM projects ORDER BY rowid').all();
  const tasks = () => db.prepare('SELECT '+taskColumns+' FROM tasks ORDER BY rowid').all();
  const history = (projectId) => (projectId === undefined
    ? db.prepare('SELECT id,project_id AS projectId,occurred_at AS time,message FROM activity_logs ORDER BY occurred_at DESC,rowid DESC LIMIT 500').all()
    : db.prepare('SELECT id,project_id AS projectId,occurred_at AS time,message FROM activity_logs WHERE project_id=? ORDER BY occurred_at DESC,rowid DESC LIMIT 500').all(projectId));
  return {
    transaction(fn) {
      db.exec('BEGIN IMMEDIATE');
      try { const result=fn(); db.exec('COMMIT'); return result; }
      catch(error) { db.exec('ROLLBACK'); throw error; }
    },
    agents, projects, tasks, history,
    workspace: () => ({projects:projects(),tasks:tasks(),history:history()}),
    agent: id => mapAgent(db.prepare('SELECT '+agentColumns+' FROM agents WHERE id=?').get(id)),
    project: id => db.prepare('SELECT id,name,objective,scope FROM projects WHERE id=?').get(id),
    task: id => db.prepare('SELECT '+taskColumns+' FROM tasks WHERE id=?').get(id),
    hasActiveExecution: () => Boolean(db.prepare("SELECT 1 FROM executions WHERE phase NOT IN ('completed','cancelled') LIMIT 1").get()),
    insertAgent(a) {
      db.prepare('INSERT INTO agents(id,name,role,color,description,instructions,provider,model,max_tokens,active) VALUES (?,?,?,?,?,?,?,?,?,?)').run(a.id,a.name,a.role,a.color,a.description,a.instructions,a.provider,a.model,a.maxTokens,Number(a.active));
    },
    updateAgent(a) {
      db.prepare('UPDATE agents SET name=?,role=?,color=?,description=?,instructions=?,provider=?,model=?,max_tokens=?,active=? WHERE id=?').run(a.name,a.role,a.color,a.description,a.instructions,a.provider,a.model,a.maxTokens,Number(a.active),a.id);
    },
    insertProject(p) { db.prepare('INSERT INTO projects(id,name,objective,scope) VALUES (?,?,?,?)').run(p.id,p.name,p.objective,p.scope); },
    updateProject(p) { db.prepare('UPDATE projects SET name=?,objective=?,scope=? WHERE id=?').run(p.name,p.objective,p.scope,p.id); },
    insertTask(t) { db.prepare('INSERT INTO tasks(id,project_id,title,description,agent_id,priority,status,result) VALUES (?,?,?,?,?,?,?,?)').run(t.id,t.projectId,t.title,t.description,t.agentId||null,t.priority,t.status,t.result); },
    updateTask(t) { db.prepare('UPDATE tasks SET title=?,description=?,agent_id=?,priority=?,status=?,result=? WHERE id=?').run(t.title,t.description,t.agentId||null,t.priority,t.status,t.result,t.id); },
    insertHistory(h,eventType) { db.prepare('INSERT INTO activity_logs(id,project_id,event_type,message,occurred_at) VALUES (?,?,?,?,?)').run(h.id,h.projectId,eventType,h.message,h.time); }
  };
}
