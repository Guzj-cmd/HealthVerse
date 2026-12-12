export const INTRO_TIMING=Object.freeze({assembled:3200,split:3650,ready:4750,leave:440});
export function workspaceHash(hash) {
  return /^#(?:questions|analytics|ranking|sense(?:\/(?:posture|distance|sitting))?)$/.test(hash)?hash:'#sense';
}
// State changes are independent of rendering; stale timers cannot restart a skipped intro.
export function createIntroFlow({onPhase,navigate,setTimer=setTimeout,clearTimer=clearTimeout,reduced=false}) {
  let phase='ready',timers=[],disposed=false,instant=reduced;
  const clear=()=>{timers.forEach(clearTimer);timers=[];};
  const change=next=>{phase=next;onPhase(next);};
  const later=(fn,ms)=>timers.push(setTimer(()=>{if(!disposed)fn();},ms));
  return {
    get phase(){return phase;},
    get reduced(){return instant;},
    play(){
      if(disposed||phase==='entering')return;clear();
      if(instant){change('ready');return;}
      change('building');later(()=>change('assembled'),INTRO_TIMING.assembled);later(()=>change('split'),INTRO_TIMING.split);later(()=>change('ready'),INTRO_TIMING.ready);
    },
    skip(){if(disposed||phase==='entering')return;clear();change('ready');},
    setReduced(value){instant=value;if(value&&phase!=='entering')this.skip();},
    enter(){
      if(disposed||phase!=='ready')return false;clear();change('entering');
      if(instant)navigate();else later(navigate,INTRO_TIMING.leave);return true;
    },
    restore(){if(!disposed){clear();change('ready');}},
    dispose(){disposed=true;clear();}
  };
}
