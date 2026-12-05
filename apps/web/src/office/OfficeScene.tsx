import { useRef, useEffect, useMemo } from 'react';
import { Group, Vector3 } from 'three';
import { statuses, type AgentStatus, type AgentStates } from '../agentActivity';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import type { Agent } from '../agents';

type Vec = [number, number, number];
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
function Avatar({agent,home,status,selected,onSelect,index}:{agent:Agent;home:Vec;status:AgentStatus;selected:boolean;onSelect:()=>void;index:number}) {
 const body=useRef<Group>(null);
 const left=useRef<Group>(null);
 const right=useRef<Group>(null);
 const legL=useRef<Group>(null);
 const legR=useRef<Group>(null);
 const invalidate=useThree(s=>s.invalidate);
 const elapsed=useRef(0);
 const route=useRef<Vector3[]>([]);
 const lastTarget=useRef('');
 const homePos=useMemo<Vec>(()=>[home[0],0,home[2]+.55],[home[0],home[2]]);
 const meeting:Vec=[2.1+index*.65,0,3.15];
 useEffect(()=>{invalidate();},[status,invalidate]);
 useFrame((_,dt)=>{
  const g=body.current;if(!g)return;
  const target=status==='coordinating'?meeting:homePos;
  const key=target.join(',');
  if(lastTarget.current!==key){
   lastTarget.current=key;
   const p=g.position;
   // Use corridors between rows and around the meeting table.
   const lane=home[2]===-3?-1.5:2.65;
   const path=status==='coordinating'
    ? [[home[0]+1.35,0,p.z],[home[0]+1.35,0,lane],[1.7,0,lane],[1.7,0,3.15],target]
    : [[1.7,0,3.15],[1.7,0,lane],[home[0]+1.35,0,lane],[home[0]+1.35,0,homePos[2]],target];
   route.current=p.distanceTo(new Vector3(...target))<.02?[]:path.map(v=>new Vector3(v[0],0,v[2]));
  }
  let moving=false;
  if(route.current.length){
   const next=route.current[0],dx=next.x-g.position.x,dz=next.z-g.position.z;
   const distance=Math.hypot(dx,dz),speed=Math.min(dt,.05)*3.5;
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
 return <group ref={body} position={homePos} onClick={e=>{e.stopPropagation();onSelect();}}>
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

export default function OfficeScene({agents,selectedId,onSelect,states}:{agents:Agent[];selectedId:string;onSelect:(a:Agent)=>void;states:AgentStates}) {
 const positions:Vec[]=[[-3.5,0,-3],[0,0,-3],[3.5,0,-3],[-3.5,0,1],[0,0,1]];
 return <div className="office-canvas"><Canvas orthographic camera={{position:[13,14,16],zoom:40,near:.1,far:100}} dpr={[1,1.5]} frameloop="demand" fallback={<p>WebGL no disponible. Utiliza la lista de agentes.</p>}>
 <color attach="background" args={['#dce7f0']}/>
 <ambientLight intensity={1.6}/><directionalLight position={[5,10,4]} intensity={2}/>
 <Block at={[0,-.15,0]} size={[12,.3,10]} color="#d1d9dc"/>
 <gridHelper args={[10,10,'#b0bac5','#bdc8d0']} position={[0,.005,0]}/>
 <Block at={[0,.7,-5]} size={[12,1.4,.2]} color="#eaf0f5"/>
 <Block at={[-6,.7,0]} size={[.2,1.4,10]} color="#eaf0f5"/>
 {agents.slice(0,5).map((a,i)=><Station key={a.id} at={positions[i]} selected={selectedId===a.id} onSelect={()=>onSelect(a)}/>)}
 {agents.slice(0,5).map((a,i)=><Avatar key={a.id} agent={a} home={positions[i]} index={i} status={states[a.id]} selected={selectedId===a.id} onSelect={()=>onSelect(a)}/>)}
 <group position={[3.5,0,1.5]}>
  <Block at={[0,.025,0]} size={[3.5,.05,3.3]} color="#acb9cf"/>
  <Block at={[0,.85,0]} size={[1.7,.15,2.1]} color="#ba936d"/>
  <Block at={[0,.4,0]} size={[.35,.8,1.3]} color="#536579"/>
  {[-1.15,1.15].flatMap(x=>[-.6,.6].map(z=><group key={x+','+z} position={[x,0,z]}><Block at={[0,.45,0]} size={[.55,.12,.55]} color="#536579"/><Block at={[0,.2,0]} size={[.12,.4,.12]} color="#536579"/><Block at={[x>0?.25:-.25,.8,0]} size={[.12,.65,.55]} color="#536579"/></group>))}
  <Html position={[0,1.6,0]} center style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className="agent-tag">Sala de reuniones</span></Html>
 </group>
 <OrbitControls makeDefault target={[0,0,0]} minZoom={20} maxZoom={85} minPolarAngle={.25} maxPolarAngle={Math.PI/2-.12}/>
 </Canvas></div>;
}
