// Serial polling: schedule only after a request settles, never on an interval.
export type PollClock={schedule:(fn:()=>void,ms:number)=>unknown;cancel:(handle:unknown)=>void};
const clock:PollClock={schedule:(fn,ms)=>setTimeout(fn,ms),cancel:handle=>clearTimeout(handle as ReturnType<typeof setTimeout>)};
export function startPolling<T>({load,onValue,onError,intervalMs=2000,timer=clock}:{load:(signal:AbortSignal)=>Promise<T>;onValue:(value:T)=>void;onError:(error:unknown)=>void;intervalMs?:number;timer?:PollClock}){
 let stopped=false;
 let handle:unknown;
 let controller:AbortController|undefined;
 async function poll(){
  if(stopped)return;
  const current=new AbortController();controller=current;
  try{const value=await load(current.signal);if(!stopped&&!current.signal.aborted)onValue(value);}
  catch(error){if(!stopped&&!current.signal.aborted)onError(error);}
  finally{controller=undefined;if(!stopped)handle=timer.schedule(()=>{handle=undefined;void poll();},intervalMs);}
 }
 void poll();
 return ()=>{if(stopped)return;stopped=true;controller?.abort();if(handle!==undefined)timer.cancel(handle);};
}
