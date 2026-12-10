import domain from './domain.mjs';

const string = maxLength => ({type:'string',maxLength});
const identifier = {type:'string',minLength:1,maxLength:100};
const object = (properties,required=Object.keys(properties)) => ({type:'object',properties,required,additionalProperties:false});
const array = items => ({type:'array',items});
const agentFields = {name:string(60),role:string(80),color:{type:'string',pattern:'^#[0-9a-fA-F]{6}$'},description:string(1000),instructions:string(10000),provider:{type:'string',enum:[...domain.providers]},model:string(120),maxTokens:{type:'integer',minimum:1,maximum:128000},active:{type:'boolean'}};
const projectFields = {name:string(100),objective:string(2000),scope:string(4000)};
const taskFields = {title:string(120),description:string(4000),agentId:string(100),priority:{type:'string',enum:[...domain.priorities]},status:{type:'string',enum:[...domain.taskStatuses]},result:string(4000)};
const agent = object({id:identifier,...agentFields});
const project = object({id:identifier,...projectFields});
const task = object({id:identifier,projectId:identifier,...taskFields});
const history = object({id:identifier,projectId:identifier,time:string(100),message:string(500)});
const workspace = object({agents:array(agent),projects:array(project),tasks:array(task),history:array(history)});

export function registerEntityRoutes(app,service,errorSchema,imports) {
  const base='/api/v1';
  function route(method,url,handler,output,{params=false,fields,required=[],created=false}={}) {
    const schema={querystring:object({}),response:{[created?201:200]:output,'4xx':errorSchema,'5xx':errorSchema}};
    if(params) schema.params=object({id:identifier});
    if(fields) schema.body={...object(fields,required),minProperties:1};
    app.route({method,url:base+url,schema,handler:async(request,reply)=>{
      const result=handler(request);
      if(created) reply.code(201);
      return result;
    }});
  }
  route('GET','/agents',()=>service.agents(),array(agent));
  route('POST','/agents',r=>service.createAgent(r.body),agent,{fields:agentFields,required:['name','role','color'],created:true});
  route('GET','/agents/:id',r=>service.agent(r.params.id),agent,{params:true});
  route('PATCH','/agents/:id',r=>service.updateAgent(r.params.id,r.body),agent,{params:true,fields:agentFields});
  route('GET','/projects',()=>service.projects(),array(project));
  route('POST','/projects',r=>service.createProject(r.body),project,{fields:projectFields,required:['name','objective'],created:true});
  route('GET','/projects/:id',r=>service.project(r.params.id),project,{params:true});
  route('PATCH','/projects/:id',r=>service.updateProject(r.params.id,r.body),project,{params:true,fields:projectFields});
  route('GET','/projects/:id/tasks',r=>service.tasks(r.params.id),array(task),{params:true});
  route('POST','/projects/:id/tasks',r=>service.createTask(r.params.id,r.body),task,{params:true,fields:taskFields,required:['title'],created:true});
  route('GET','/tasks/:id',r=>service.task(r.params.id),task,{params:true});
  route('PATCH','/tasks/:id',r=>service.updateTask(r.params.id,r.body),task,{params:true,fields:taskFields});
  route('GET','/projects/:id/history',r=>service.history(r.params.id),array(history),{params:true});
  route('GET','/workspace',()=>service.workspace(),workspace);
  const token={type:'string',pattern:'^[a-f0-9]{64}
}
};
  const source=object({agents:{...array(agent),minItems:1,maxItems:24},projects:{...array(project),maxItems:500},tasks:{...array(task),maxItems:3000},history:{...array(history),maxItems:500}});
  const mappingEntry=object({sourceId:identifier,targetId:identifier,action:{type:'string',enum:['insert','reuse']}});
  const count=object({insert:{type:'integer',minimum:0},reuse:{type:'integer',minimum:0}});
  const kinds=['agents','projects','tasks','history'];
  const preview=object({token,mapping:object(Object.fromEntries(kinds.map(k=>[k,array(mappingEntry)]))),counts:object(Object.fromEntries(kinds.map(k=>[k,count]))),resetTasks:{type:'integer',minimum:0}});
  for(const [url,body,handler] of [
    ['/imports/preview',object({source}),r=>imports.preview(r.body.source)],
    ['/imports/commit',object({source,token,approved:{type:'boolean',const:true}}),r=>imports.commit(r.body.source,r.body.token,r.body.approved)]
  ])app.post(base+url,{bodyLimit:2*1024*1024,schema:{querystring:object({}),body,response:{200:preview,'4xx':errorSchema,'5xx':errorSchema}}},async r=>handler(r));
}
