// Single server timer. No catch-up work after restart; recovery pauses running runs.
// A failed transaction stops scheduling until explicit control or process restart.
export const TICK_MS=8000;
const systemClock={setTimeout:(fn,ms)=>setTimeout(fn,ms),clearTimeout:handle=>clearTimeout(handle)};
export function createExecutionScheduler(service,{clock=systemClock,onError=()=>{}}={}){
  let handle,closed=false,generation=0;
  function clear(){
    generation++;
    if(handle!==undefined){clock.clearTimeout(handle);handle=undefined;}
  }
  function sync(run){
    clear();
    if(closed||run?.phase!=='running')return;
    const epoch=generation;
    handle=clock.setTimeout(()=>{
      if(closed||epoch!==generation)return;
      handle=undefined;
      try{sync(service.tick(run.id));}
      catch(error){clear();onError(error);}
    },TICK_MS);
    handle?.unref?.();
  }
  return {sync,close(){closed=true;clear();}};
}
