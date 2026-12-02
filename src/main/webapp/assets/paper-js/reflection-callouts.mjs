// Keep the observation in one place while the camera and the person move.
export function createFrameCallouts(host){
  const layer=document.createElement('div'),note=document.createElement('div');
  const time=document.createElement('small'),title=document.createElement('strong');
  const detail=document.createElement('span'),pin=document.createElement('button');
  layer.className='ref-frame-overlay';note.className='ref-frame-note';
  pin.type='button';pin.setAttribute('aria-pressed','false');pin.textContent='保留提示';
  let pinned=false,latest=null;
  function display(cue){
    note.hidden=!cue;
    if(!cue)return;
    time.textContent='姿势回看 · '+cue.start.toFixed(1)+' 秒';
    title.textContent=cue.title;detail.textContent=cue.detail;
  }
  pin.onclick=()=>{
    pinned=!pinned;pin.setAttribute('aria-pressed',String(pinned));pin.textContent=pinned?'取消保留':'保留提示';
    if(!pinned)display(latest);
  };
  note.append(time,title,detail,pin);layer.append(note);host.append(layer);note.hidden=true;
  return {update(cue){
    if(cue===latest)return;
    latest=cue;if(!pinned)display(cue);
  },allows(regionTitle){return !pinned || title.textContent===regionTitle;},dispose:()=>layer.remove()};
}
