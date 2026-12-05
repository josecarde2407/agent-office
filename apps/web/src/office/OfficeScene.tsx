import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import type { Agent } from '../agents';

type Vec = [number, number, number];
function Block({at, size, color}: {at:Vec;size:Vec;color:string}) {
 return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color}/></mesh>;
}
function Station({agent, at, selected, onSelect}: {agent:Agent;at:Vec;selected:boolean;onSelect:()=>void}) {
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
  <group position={[0,0,.55]}>
   <Block at={[-.15,.57,.02]} size={[.25,.35,.3]} color="#34445a"/>
   <Block at={[.15,.57,.02]} size={[.25,.35,.3]} color="#34445a"/>
   <Block at={[0,.99,0]} size={[.64,.57,.38]} color={agent.color}/>
   {[-.43,.43].map(x=><Block key={x} at={[x,.98,-.07]} size={[.2,.45,.25]} color={agent.color}/>)}
   <Block at={[0,1.52,0]} size={[.48,.47,.46]} color="#e9be95"/>
   <Block at={[0,1.77,0]} size={[.49,.12,.47]} color="#503d32"/>
   <Block at={[0,1.95,0]} size={[.12,.12,.12]} color="#22c55e"/>
  </group>
  <Html position={[0,2.3,.55]} center style={{pointerEvents:'none',whiteSpace:'nowrap'}}><span className={'agent-tag'+(selected?' active':'')}>{agent.name}</span></Html>
 </group>;
}
export default function OfficeScene({agents,selectedId,onSelect}:{agents:Agent[];selectedId:string;onSelect:(a:Agent)=>void}) {
 const positions:Vec[]=[[-3.5,0,-3],[0,0,-3],[3.5,0,-3],[-3.5,0,1],[0,0,1]];
 return <div className="office-canvas"><Canvas orthographic camera={{position:[13,14,16],zoom:40,near:.1,far:100}} dpr={[1,1.5]} frameloop="demand" fallback={<p>WebGL no disponible. Utiliza la lista de agentes.</p>}>
 <color attach="background" args={['#dce7f0']}/>
 <ambientLight intensity={1.6}/><directionalLight position={[5,10,4]} intensity={2}/>
 <Block at={[0,-.15,0]} size={[12,.3,10]} color="#d1d9dc"/>
 <gridHelper args={[10,10,'#b0bac5','#bdc8d0']} position={[0,.005,0]}/>
 <Block at={[0,.7,-5]} size={[12,1.4,.2]} color="#eaf0f5"/>
 <Block at={[-6,.7,0]} size={[.2,1.4,10]} color="#eaf0f5"/>
 {agents.slice(0,5).map((a,i)=><Station key={a.id} agent={a} at={positions[i]} selected={selectedId===a.id} onSelect={()=>onSelect(a)}/>)}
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
