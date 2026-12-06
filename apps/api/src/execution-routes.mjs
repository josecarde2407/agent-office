import domain from './domain.mjs';

const str={type:'string'};
const id={type:'string',minLength:1,maxLength:100};
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const arr=items=>({type:'array',items});
const integer=(maximum)=>({type:'integer',minimum:0,maximum});
const status={type:'string',enum:[...domain.taskStatuses]};
const priority={type:'string',enum:[...domain.priorities]};
const attempt=integer(domain.MAX_RETRIES);
const task=obj({id,projectId:id,title:str,description:str,agentId:id,priority,status,result:str});
const plan=obj({projectId:id,reviewerId:id,objective:str,scope:str,tasks:arr(task)});
const token={type:'string',pattern:'^[0-9a-f]{64}$'};
const step=obj({id,taskId:id,position:integer(domain.MAX_TASKS-1),agentId:id,title:str,description:str,priority,status,retries:attempt,result:str});
const approval=obj({id,stepId:{anyOf:[id,{type:'null'}]},kind:{type:'string',enum:['plan','qa','final']},decision:{type:'string',enum:['approved','rejected']},attempt,decidedAt:str,note:str});
const run=obj({id,plan,phase:{type:'string',enum:['running','paused','review','final','completed','cancelled','blocked']},index:integer(domain.MAX_TASKS),retries:attempt,message:str,createdAt:str,updatedAt:str,steps:arr(step),approvals:arr(approval)});
const yes={type:'boolean',const:true};

export function registerExecutionRoutes(app,service,scheduler,errorSchema){
  function route(method,url,handler,output,{params=false,body,created=false}={}){
    const schema={querystring:obj({}),response:{[created?201:200]:output,'4xx':errorSchema,'5xx':errorSchema}};
    if(params)schema.params=obj({id});
    if(body)schema.body=body;
    app.route({method,url:'/api/v1'+url,schema,handler:async(request,reply)=>{
      const result=handler(request);
      if(created)reply.code(201);
      return result;
    }});
  }
  route('POST','/projects/:id/plan',r=>service.plan(r.params.id),obj({plan,token}),{params:true});
  route('POST','/executions',r=>{
    const result=service.start(r.body);
    scheduler.sync(result);
    return result;
  },run,{created:true,body:obj({projectId:id,token,approved:yes})});
  route('GET','/executions/active',()=>service.active(),{anyOf:[run,{type:'null'}]});
  route('GET','/executions/:id',r=>service.get(r.params.id),run,{params:true});
  for(const action of ['pause','resume','review','cancel','finish']){
    const body=action==='review'?obj({approve:{type:'boolean'},stepId:id,attempt}):action==='finish'?obj({approved:yes}):undefined;
    route('POST','/executions/:id/'+action,r=>{
      const result=service.action(r.params.id,action,r.body);
      scheduler.sync(result);
      return result;
    },run,{params:true,body});
  }
}
