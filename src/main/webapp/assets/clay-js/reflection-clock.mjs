// Advance on presented frames. A late draw or a background tab cannot make
// the student jump over the intervening motion when the next frame appears.
export function playbackStep(elapsedMs,speed,sourceInterval){
  if(!(elapsedMs>0 && speed>0 && sourceInterval>0))return 0;
  return Math.min(elapsedMs/1000*speed, speed/30, sourceInterval);
}


// Keep real time at ordinary frame rates. After a stall, resume nearby
// without replaying the accumulated delay as one large movement.
export function elapsedSourceTime(elapsedMs,speed){
  return Number.isFinite(elapsedMs) && elapsedMs>0 && speed>0 ? Math.min(elapsedMs,1000/15)/1000*speed : 0;
}
