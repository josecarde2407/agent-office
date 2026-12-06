import { useState, type FormEvent } from 'react';
import { defaultConfig, providers, isAgent, type Agent, type Provider } from './agents';

export default function AgentEditor({agent,onSave,onCancel,disabled=false}:{agent?:Agent;onSave:(a:Agent)=>void|Promise<void>;onCancel:()=>void;disabled?:boolean}){
 const [draft,setDraft]=useState<Agent>(()=>agent??{...defaultConfig,id:crypto.randomUUID(),name:'',role:'',color:'#587bf5'});
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');
 function patch<K extends keyof Agent>(key:K,value:Agent[K]){setDraft(d=>({...d,[key]:value}));}
 async function submit(e:FormEvent){e.preventDefault();if(saving||disabled)return;const next={...draft,name:draft.name.trim(),role:draft.role.trim(),model:draft.model.trim()};if(!isAgent(next)){setError('Revisa los campos y el límite de tokens.');return;}setSaving(true);try{await onSave(next);}catch(reason){setError(reason instanceof Error?reason.message:'No se pudo guardar.');}finally{setSaving(false);}}
 return <form className="agent-editor" onSubmit={submit}>
 <fieldset disabled={saving} style={{border:0,padding:0,margin:0,minWidth:0}}><h2>{agent?'Editar agente':'Nuevo agente'}</h2>
 <label>Nombre<input required maxLength={60} value={draft.name} onChange={e=>patch('name',e.target.value)}/></label>
 <label>Especialidad<input required maxLength={80} value={draft.role} onChange={e=>patch('role',e.target.value)}/></label>
 <label>Descripción<textarea maxLength={1000} rows={2} value={draft.description} onChange={e=>patch('description',e.target.value)}/></label>
 <label>Color del personaje<input type="color" value={draft.color} onChange={e=>patch('color',e.target.value)}/></label>
 <label>Proveedor<select value={draft.provider} onChange={e=>patch('provider',e.target.value as Provider)}>{providers.map(p=><option key={p} value={p}>{p==='simulated'?'Simulado':p}</option>)}</select></label>
 <label>Modelo<input maxLength={120} value={draft.model} onChange={e=>patch('model',e.target.value)} placeholder="Nombre del modelo (opcional)"/></label>
 <label>Instrucciones<textarea maxLength={10000} rows={5} value={draft.instructions} onChange={e=>patch('instructions',e.target.value)}/></label>
 <label>Límite de tokens<input type="number" required min={1} max={128000} step={1} value={Number.isNaN(draft.maxTokens)?'':draft.maxTokens} onChange={e=>patch('maxTokens',e.target.valueAsNumber)}/></label>
 <p className="note">Configuración declarativa. No se ejecutan modelos ni herramientas; las acciones sensibles requerirán aprobación humana. No introduzcas credenciales.</p>
 {error&&<p role="alert">{error}</p>}
 <div className="simulation-controls"><button disabled={disabled||saving} type="submit">Guardar agente</button><button type="button" onClick={onCancel}>Cancelar</button></div>
 </fieldset></form>;
}
