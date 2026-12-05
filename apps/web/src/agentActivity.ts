import { agents, type Agent } from './agents';

export const statuses = {
 available: {label:'Disponible',color:'#22c55e'},
 working: {label:'Trabajando',color:'#3b82f6'},
 coordinating: {label:'Coordinando',color:'#a855f7'},
 approval: {label:'Esperando aprobación',color:'#f59e0b'},
 blocked: {label:'Bloqueado',color:'#ef4444'},
 offline: {label:'Desconectado',color:'#64748b'}
} as const;
export type AgentStatus = keyof typeof statuses;
export type AgentStates = Record<string,AgentStatus>;
export type ActivityEvent = {id:number;agentId:string;status:AgentStatus;time:string};
export const initialStates = (catalog:Agent[]=agents):AgentStates => Object.fromEntries(catalog.map(a=>[a.id,a.active?'available':'offline']));
export const demoSteps: readonly {agentId:string;status:AgentStatus}[] = [
 {agentId:'coordinator',status:'coordinating'},
 {agentId:'research',status:'working'},
 {agentId:'coordinator',status:'approval'},
 {agentId:'research',status:'available'},
 {agentId:'coordinator',status:'available'},
 {agentId:'developer',status:'working'},
 {agentId:'data',status:'working'},
 {agentId:'developer',status:'blocked'},
 {agentId:'data',status:'available'},
 {agentId:'developer',status:'working'},
 {agentId:'qa',status:'working'},
 {agentId:'developer',status:'available'},
 {agentId:'qa',status:'approval'},
 {agentId:'qa',status:'available'},
 {agentId:'data',status:'offline'},
 {agentId:'data',status:'available'}
];
