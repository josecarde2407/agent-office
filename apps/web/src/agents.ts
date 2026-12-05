export const providers = ['simulated','ollama','openai','gemini','anthropic','other'] as const;
export type Provider = typeof providers[number];
export type Agent = {id:string;name:string;role:string;color:string;description:string;instructions:string;provider:Provider;model:string;maxTokens:number;active:boolean};
export const MAX_AGENTS=24;
export const STORAGE_KEY='agent-office.agents.v1';
export const defaultConfig = {description:'',instructions:'Aplica Search First y respeta el alcance autorizado.',provider:'simulated' as Provider,model:'',maxTokens:4096,active:true};
export const agents:Agent[] = [
 {id:'coordinator',name:'Coordinador',role:'Planificación y delegación',color:'#587bf5'},
 {id:'research',name:'Investigador',role:'Búsqueda y documentación',color:'#20a99b'},
 {id:'developer',name:'Desarrollador',role:'Código y soluciones',color:'#a278e8'},
 {id:'data',name:'Analista de datos',role:'SQL, BI y análisis',color:'#e6a34f'},
 {id:'qa',name:'QA',role:'Validación y pruebas',color:'#e87992'}
].map(a=>({...defaultConfig,...a}));
export function isAgent(value:unknown):value is Agent {
 if(!value||typeof value!=='object')return false;
 const a=value as Partial<Agent>;
 return typeof a.id==='string'&&a.id.length>0&&typeof a.name==='string'&&a.name.trim().length>0&&a.name.length<=60&&typeof a.role==='string'&&a.role.trim().length>0&&a.role.length<=80&&typeof a.color==='string'&&/^#[0-9a-f]{6}$/i.test(a.color)&&typeof a.description==='string'&&a.description.length<=1000&&typeof a.instructions==='string'&&a.instructions.length<=10000&&providers.includes(a.provider as Provider)&&typeof a.model==='string'&&a.model.length<=120&&typeof a.maxTokens==='number'&&Number.isInteger(a.maxTokens)&&a.maxTokens>=1&&a.maxTokens<=128000&&typeof a.active==='boolean';
}
export function loadAgents():{catalog:Agent[];warning:string}{
 try{
  const raw=localStorage.getItem(STORAGE_KEY);
  if(raw===null)return {catalog:agents,warning:''};
  const parsed:unknown=JSON.parse(raw);
  if(!Array.isArray(parsed)||parsed.length===0||parsed.length>MAX_AGENTS||!parsed.every(isAgent)||new Set(parsed.map(a=>a.id)).size!==parsed.length)throw new Error('invalid catalog');
  return {catalog:parsed,warning:''};
 }catch{return {catalog:agents,warning:'No se pudo leer el catálogo local. Se muestran los agentes iniciales; guardar un cambio reemplazará el catálogo local.'};}
}
