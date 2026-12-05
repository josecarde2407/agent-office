import { useRef, useEffect, useMemo } from 'react';
import { Group, Vector3 } from 'three';
import { statuses, type AgentStatus, type AgentStates } from '../agentActivity';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import type { Agent } from '../agents';

type Vec = [number, number, number];
type Zone='desk'|'meeting'|'review'|'waiting';
function destination(status:AgentStatus,reviewing:boolean):Zone{return reviewing||status==='approval'?'review':status==='coordinating'?'meeting':status==='available'||status==='offline'?'waiting':'desk';}
function zonePosition(zone:Zone,index:number,home:Vec,meetingZ:number):Vec{
 if(zone==='desk')return [home[0],0,home[2]+.55];
 if(zone==='meeting')return [-4.8+(index%12)*.85,0,meetingZ+1.95+Math.floor(index/12)*.85];
 if(zone==='review')return [-4.8+(index%12)*.85,0,meetingZ+5.2+Math.floor(index/12)*.85];
 return [-4.8+(index%12)*.85,0,meetingZ+8.3+Math.floor(index/12)*.85];
}

function Block({at, size, color}: {at:Vec;size:Vec;color:string}) {
 return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color}/></mesh>;
}
function Station({at, selected, onSelect}: {at:Vec;selected:boolean;onSelect:()=>void}) {
 return <group position={at} onClick={e=>{e.stopPropagation();onSelect();}}>
  <Block at={[0,.025,0]} size={[2.8,.05,2.7]} color={selected?'#7094e8':'#a6b6c4'}/>
  <Block at={[0,.85,-.6]} size={[2.2,.15,.95]} color="#ba936d"/>
  {[-.9,.9].map(x=><Block key={x} at={[x,.4,-.6]} size={[.13,.8,.8]} color="#536579"/>)}
  <Block at={[0,1.22,-.8]} size={[.9,.55,.12]} color="#25334a"/>
  <Block at={[0,1.22,-.73]} size={[.78,.43,.025]} color="#72c6e8"/>
  <Block at={[0,.97,-.25]} size={[.55,.04,.22]} color="#485568"/>
  <Block at={[0,.42,.65]} size={[.7,.12,.7]} color="#40536b"/>
  <Block at={[0,.18,.65]} size={[.12,.35,.12]} color="#40536b"/>
  <Block at={[0,.85,1]} size={[.7,.65,.12]} color="#40536b"/>

 </group>;
}

// Scene reacts to domain state; no state transitions are generated here.
function Avatar({agent,home,status,selected,onSelect,index,meetingZ,reviewing,paused}:{agent:Agent;home:Vec;status:AgentStatus;selected:boolean;onSelect:()=>void;index:number;meetingZ:number;reviewing:boolean;paused:boolean}) {
 const body=useRef<Group>(null);
 const left=useRef<Group>(null);
 const right=useRef<Group>(null);
 const legL=useRef<Group>(null);
 const legR=useRef<Group>(null);
 const invalidate=useThree(s=>s.invalidate);
 const elapsed=useRef(0);
 const route=useRef<Vector3[]>([]);
 const lastTarget=useRef('');
 const zone=destination(status,reviewing);
 const goal=useMemo(()=>zonePosition(zone,index,home,meetingZ),[zone,index,home[0],home[2],meetingZ]);
 const spawn=useRef<Vec>(goal);
 useEffect(()=>{invalidate();},[status,zone,paused,invalidate]);
 useFrame((_,dt)=>{
  const g=body.current;if(!g)return;
  const target=goal;
  const key=target.join(',');
  if(lastTarget.current!==key){
   lastTarget.current=key;
   const p=g.position;
   // Route through the side aisle; exit a desk row via its open front lane.
   const lane=home[2]+1.65,corridor=5.45;
   const fromDesk=p.z<meetingZ-1.3&&Math.abs(p.x-corridor)>.1;
   const exitLane=4*Math.round((p.z+1.35)/4)-1.35;
   const path:Vec[]=[];
   if(fromDesk)path.push([p.x,0,exitLane]);
   path.push([corridor,0,fromDesk?exitLane:p.z]);
   if(zone==='desk')path.push([corridor,0,lane],[home[0],0,lane]);
   else path.push([corridor,0,target[2]]);
   path.push(target);
   route.current=p.distanceTo(new Vector3(...target))<.02?[]:path.map(v=>new Vector3(...v));
  }
  if(paused){if(left.current)left.current.rotation.x=0;if(right.current)right.current.rotation.x=0;if(legL.current)legL.current.rotation.x=0;if(legR.current)legR.current.rotation.x=0;return;}
  let moving=false;
  if(route.current.length){
   const next=route.current[0],dx=next.x-g.position.x,dz=next.z-g.position.z;
   const distance=Math.hypot(dx,dz),speed=Math.min(dt,.05)*5.5;
   if(distance<=speed){g.position.copy(next);route.current.shift();}
   else{g.position.x+=dx/distance*speed;g.position.z+=dz/distance*speed;g.rotation.y=Math.atan2(-dx,-dz);moving=true;}
  }
  elapsed.current+=Math.min(dt,.05);
  const walking=moving||route.current.length>0;
  const working=status==='working'&&!walking;
  const swing=walking?Math.sin(elapsed.current*12)*.48:0;
  if(left.current)left.current.rotation.x=working?-.65+Math.sin(elapsed.current*16)*.12:swing;
  if(right.current)right.current.rotation.x=working?-.65-Math.sin(elapsed.current*16)*.12:-swing;
  if(legL.current)legL.current.rotation.x=walking?-swing:0;
  if(legR.current)legR.current.rotation.x=walking?swing:0;
  if(legL.current)legL.current.position.y=walking?.36:.66;
  if(legR.current)legR.current.position.y=walking?.36:.66;
  if(!walking)g.rotation.y=0;
  if(walking||working)invalidate();
 });
 return <group ref={body} position={spawn.current} onClick={e=>{e.stopPropagation();onSelect();}}>
  <group ref={legL} position={[-.15,.66,0]}><Block at={[0,-.17,0]} size={[.25,.35,.3]} color="#34445a"/></group>
  <group ref={legR} position={[.15,.66,0]}><Block at={[0,-.17,0]} size={[.25,.35,.3]} color="#34445a"/></group>
  <Block at={[0,.99,0]} size={[.64,.57,.38]} color={agent.color}/>
  <group ref={left} position={[-.43,1.16,0]}><Block at={[0,-.18,0]} size={[.2,.45,.25]} color={agent.color}/></group>
  <group ref={right} position={[.43,1.16,0]}><Block at={[0,-.18,0]} size={[.2,.45,.25]} color={agent.color}/></group>
  <Block at={[0,1.52,0]} size={[.48,.47,.46]} color="#e9be95"/>
  <Block at={[0,1.77,0]} size={[.49,.12,.47]} color="#503d32"/>
  <Block at={[0,1.95,0]} size={[.12,.12,.12]} color={statuses[status].color}/>
  <Html position={[0,2.3,0]} center style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className={'agent-tag'+(selected?' active':'')}><i className="status-dot" style={{background:statuses[status].color}}/>{agent.name}<small className="scene-status">{statuses[status].label}</small></span></Html>
 </group>;
}

export default function OfficeScene({agents,selectedId,onSelect,states,reviewerId,pausedIds=[]}:{agents:Agent[];selectedId:string;onSelect:(a:Agent)=>void;states:AgentStates;reviewerId?:string;pausedIds?:string[]}) {
 const rows=Math.max(2,Math.ceil(agents.length/3));
 const depth=rows*4+15, meetingZ=(rows-1)*4-3+4.2, centerZ=(depth-10)/2;
 const positions:Vec[]=agents.map((_,i)=>[(i%3-1)*3.5,0,Math.floor(i/3)*4-3]);
 return <div className="office-canvas"><Canvas key={agents.map(a=>a.id).join('|')} orthographic camera={{position:[13,14,16+centerZ],zoom:40*15/depth,near:.1,far:150}} dpr={[1,1.5]} frameloop="demand" fallback={<p>WebGL no disponible. Utiliza la lista de agentes.</p>}>
 <color attach="background" args={['#dce7f0']}/>
 <ambientLight intensity={1.6}/><directionalLight position={[5,10,4]} intensity={2}/>
 <Block at={[0,-.15,centerZ]} size={[12,.3,depth]} color="#d1d9dc"/>
 
 <Block at={[0,.7,-5]} size={[12,1.4,.2]} color="#eaf0f5"/>
 <Block at={[-6,.7,centerZ]} size={[.2,1.4,depth]} color="#eaf0f5"/>
 {agents.map((a,i)=><Station key={a.id} at={positions[i]} selected={selectedId===a.id} onSelect={()=>onSelect(a)}/>)}
 {agents.map((a,i)=><Avatar key={a.id} agent={a} home={positions[i]} index={i} meetingZ={meetingZ} status={states[a.id]??'available'} reviewing={reviewerId===a.id} paused={pausedIds.includes(a.id)} selected={selectedId===a.id} onSelect={()=>onSelect(a)}/>)}
 <group position={[0,0,meetingZ]}>
  <Block at={[0,.025,1.2]} size={[10.5,.05,4.3]} color="#acb9cf"/>
  <Block at={[0,.85,0]} size={[1.7,.15,2.1]} color="#ba936d"/>
  <Block at={[0,.4,0]} size={[.35,.8,1.3]} color="#536579"/>
  {[-1.15,1.15].flatMap(x=>[-.6,.6].map(z=><group key={x+','+z} position={[x,0,z]}><Block at={[0,.45,0]} size={[.55,.12,.55]} color="#536579"/><Block at={[0,.2,0]} size={[.12,.4,.12]} color="#536579"/><Block at={[x>0?.25:-.25,.8,0]} size={[.12,.65,.55]} color="#536579"/></group>))}
  <Html position={[0,1.6,0]} center style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className="agent-tag">Sala de reuniones</span></Html>
 </group>
 <group position={[0,0,meetingZ+5.2]}>
  <Block at={[0,.025,.35]} size={[10.5,.05,2.4]} color="#e8c98e"/>
  <Block at={[0,.85,-1.05]} size={[2.2,.15,.65]} color="#ba936d"/>
  <Block at={[0,1.25,-1.15]} size={[.85,.5,.12]} color="#25334a"/>
  <Html position={[0,1.65,-1.1]} center style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className="agent-tag">Revisión QA</span></Html>
 </group>
 <group position={[0,0,meetingZ+8.3]}>
  <Block at={[0,.025,.35]} size={[10.5,.05,2.3]} color="#9fc9b7"/>
  <Html position={[0,1.6,-.9]} center style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className="agent-tag">Zona de espera</span></Html>
 </group>
 <OrbitControls makeDefault target={[0,0,centerZ]} minZoom={8} maxZoom={85} minPolarAngle={.25} maxPolarAngle={Math.PI/2-.12}/>
 </Canvas></div>;
}
