-- AO-008.2. Do not edit after application; add a new numbered migration.
CREATE TABLE agents (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id)>0),
 name TEXT NOT NULL CHECK(length(trim(name))>0 AND length(name)<=60),
 role TEXT NOT NULL CHECK(length(trim(role))>0 AND length(role)<=80),
 color TEXT NOT NULL CHECK(length(color)=7 AND substr(color,1,1)='#' AND substr(color,2) NOT GLOB '*[^0-9a-fA-F]*'),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description)<=1000),
 instructions TEXT NOT NULL DEFAULT '' CHECK(length(instructions)<=10000),
 provider TEXT NOT NULL CHECK(provider IN ('simulated','ollama','openai','gemini','anthropic','other')),
 model TEXT NOT NULL DEFAULT '' CHECK(length(model)<=120),
 max_tokens INTEGER NOT NULL CHECK(max_tokens BETWEEN 1 AND 128000),
 active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;

CREATE TABLE projects (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id))>0 AND length(id)<=100),
 name TEXT NOT NULL CHECK(length(trim(name))>0 AND length(name)<=100),
 objective TEXT NOT NULL CHECK(length(trim(objective))>0 AND length(objective)<=2000),
 scope TEXT NOT NULL DEFAULT '' CHECK(length(scope)<=4000)
) STRICT;

CREATE TABLE tasks (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id))>0 AND length(id)<=100),
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
 title TEXT NOT NULL CHECK(length(trim(title))>0 AND length(title)<=120),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description)<=4000),
 agent_id TEXT REFERENCES agents(id) ON DELETE RESTRICT,
 priority TEXT NOT NULL CHECK(priority IN ('low','medium','high')),
 status TEXT NOT NULL CHECK(status IN ('pending','working','review','done','blocked')),
 result TEXT NOT NULL DEFAULT '' CHECK(length(result)<=4000),
 CHECK(status!='working' OR agent_id IS NOT NULL),
 UNIQUE(project_id,id)
) STRICT;
CREATE INDEX tasks_project_status_idx ON tasks(project_id,status);
CREATE INDEX tasks_agent_idx ON tasks(agent_id);
CREATE UNIQUE INDEX tasks_one_working_per_agent ON tasks(agent_id) WHERE status='working';

CREATE TABLE executions (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id))>0),
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
 reviewer_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
 objective TEXT NOT NULL CHECK(length(trim(objective))>0 AND length(objective)<=2000),
 scope TEXT NOT NULL DEFAULT '' CHECK(length(scope)<=4000),
 phase TEXT NOT NULL CHECK(phase IN ('running','paused','review','final','completed','cancelled','blocked')),
 task_count INTEGER NOT NULL CHECK(task_count BETWEEN 1 AND 30),
 current_index INTEGER NOT NULL CHECK(current_index BETWEEN 0 AND task_count),
 retries INTEGER NOT NULL DEFAULT 0 CHECK(retries BETWEEN 0 AND 2),
 message TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(id,project_id),
 CHECK(phase NOT IN ('final','completed') OR current_index=task_count)
) STRICT;
CREATE INDEX executions_project_idx ON executions(project_id);
CREATE INDEX executions_reviewer_idx ON executions(reviewer_id);
-- The current application permits one non-terminal execution globally, including blocked.
CREATE UNIQUE INDEX executions_one_active ON executions((1)) WHERE phase NOT IN ('completed','cancelled');

CREATE TABLE execution_steps (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id))>0),
 execution_id TEXT NOT NULL,
 project_id TEXT NOT NULL,
 task_id TEXT NOT NULL,
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 29),
 agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
 title TEXT NOT NULL CHECK(length(trim(title))>0 AND length(title)<=120),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description)<=4000),
 priority TEXT NOT NULL CHECK(priority IN ('low','medium','high')),
 status TEXT NOT NULL CHECK(status IN ('pending','working','review','done','blocked')),
 retries INTEGER NOT NULL DEFAULT 0 CHECK(retries BETWEEN 0 AND 2),
 result TEXT NOT NULL DEFAULT '' CHECK(length(result)<=4000),
 FOREIGN KEY(execution_id,project_id) REFERENCES executions(id,project_id) ON DELETE RESTRICT,
 FOREIGN KEY(project_id,task_id) REFERENCES tasks(project_id,id) ON DELETE RESTRICT,
 UNIQUE(execution_id,position),
 UNIQUE(execution_id,task_id),
 UNIQUE(execution_id,id)
) STRICT;
CREATE INDEX steps_task_idx ON execution_steps(project_id,task_id);
CREATE INDEX steps_agent_idx ON execution_steps(agent_id);

CREATE TABLE approvals (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id))>0),
 execution_id TEXT NOT NULL REFERENCES executions(id) ON DELETE RESTRICT,
 step_id TEXT,
 kind TEXT NOT NULL CHECK(kind IN ('plan','qa','final')),
 decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 attempt INTEGER NOT NULL DEFAULT 0 CHECK(attempt BETWEEN 0 AND 2),
 decided_at TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT '',
 CHECK((kind='qa' AND step_id IS NOT NULL) OR (kind!='qa' AND step_id IS NULL AND attempt=0)),
 FOREIGN KEY(execution_id,step_id) REFERENCES execution_steps(execution_id,id) ON DELETE RESTRICT
) STRICT;
CREATE UNIQUE INDEX approvals_step_attempt ON approvals(execution_id,step_id,attempt) WHERE kind='qa';
CREATE UNIQUE INDEX approvals_execution_kind ON approvals(execution_id,kind) WHERE kind!='qa';

CREATE TABLE activity_logs (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(trim(id))>0),
 project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
 execution_id TEXT,
 event_type TEXT NOT NULL CHECK(length(trim(event_type))>0),
 message TEXT NOT NULL CHECK(length(trim(message))>0),
 occurred_at TEXT NOT NULL,
 FOREIGN KEY(execution_id,project_id) REFERENCES executions(id,project_id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX logs_project_time_idx ON activity_logs(project_id,occurred_at);
CREATE INDEX logs_execution_idx ON activity_logs(execution_id);
