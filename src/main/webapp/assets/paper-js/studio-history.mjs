export function createStudioHistory({page,host,read,apply,retain,release,isReadOnly,limit=20}){
  const toolbar=document.createElement('div');toolbar.className='studio-actions';toolbar.id='studioHistory';
  const undo=document.createElement('button'),redo=document.createElement('button'),status=document.createElement('span');
  undo.id='studioUndo';redo.id='studioRedo';undo.type=redo.type='button';undo.textContent='撤销调整';redo.textContent='重做调整';
  undo.title='撤销（Ctrl+Z）';redo.title='重做（Ctrl+Shift+Z / Ctrl+Y）';
  status.id='studioHistoryStatus';status.setAttribute('role','status');toolbar.append(undo,redo,status);host.append(toolbar);
  let current=null,past=[],future=[],group=0,restoring=false;
  const same=(a,b)=>a&&b&&a.profile===b.profile&&JSON.stringify(a.pose)===JSON.stringify(b.pose)&&JSON.stringify(a.environment)===JSON.stringify(b.environment)&&
    a.surface.meshes.every(([m,g],i)=>g===b.surface.meshes[i][1])&&
    a.surface.history.length===b.surface.history.length&&a.surface.history.every((h,i)=>h.mesh===b.surface.history[i].mesh&&h.before===b.surface.history[i].before);
  function buttons(){
    undo.disabled=!past.length||isReadOnly();redo.disabled=!future.length||isReadOnly();
    status.textContent='';status.hidden=true;
    window.dispatchEvent(new CustomEvent('hv-studio-history',{detail:{steps:past.length}}));
  }
  function discard(stack){for(const state of stack)release(state);}
  function checkpoint(){
    if(restoring||group||!current){buttons();return;}
    const next=read();if(same(current,next)){buttons();return;}
    retain(next);past.push(current);current=next;discard(future);future=[];
    if(past.length>limit)release(past.shift());buttons();
  }
  function reset(){
    const next=read();retain(next);discard(past);discard(future);if(current)release(current);
    past=[];future=[];current=next;group=0;buttons();
  }
  function travel(from,to){
    if(!from.length||isReadOnly()||restoring||group)return;
    const next=from[from.length-1];restoring=true;
    try{apply(next);from.pop();to.push(current);current=next;}finally{restoring=false;buttons();}
  }
  undo.onclick=()=>travel(past,future);redo.onclick=()=>travel(future,past);
  const begin=()=>{if(!restoring)group++;};
  const end=()=>{group=Math.max(0,group-1);if(!group)checkpoint();};
  // Finalize after the target handler has completed geometry normals and undo bookkeeping.
  let pointer=false,key=false;
  page.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.target.closest('canvas,input[type="range"]'))return;
    if(!pointer){pointer=true;begin();}
  },true);
  const endPointer=()=>{if(pointer){pointer=false;setTimeout(end,0);}};
  window.addEventListener('pointerup',endPointer,true);window.addEventListener('pointercancel',endPointer,true);window.addEventListener('lostpointercapture',endPointer,true);
  page.addEventListener('click',e=>{
    if(!e.target.closest('button')||toolbar.contains(e.target)||e.target.closest('dialog,.immersive-hud'))return;
    begin();setTimeout(end,0);
  },true);
  page.addEventListener('keydown',e=>{
    if(e.target.matches('input[type="range"]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)&&!key){key=true;begin();}
  },true);
  window.addEventListener('keyup',()=>{if(key){key=false;setTimeout(end,0);}},true);
  window.addEventListener('blur',()=>{endPointer();if(key){key=false;setTimeout(end,0);}});
  window.addEventListener('keydown',e=>{
    if(!page.classList.contains('active')||page.classList.contains('show-growth')||isReadOnly()||!(e.ctrlKey||e.metaKey)||e.altKey)return;
    if(e.target.isContentEditable||e.target.closest('textarea,input:not([type="range"]):not([type="checkbox"])'))return;
    const k=e.key.toLowerCase();if(k!=='z'&&k!=='y')return;
    e.preventDefault();if(k==='y'||e.shiftKey)travel(future,past);else travel(past,future);
  });
  return {checkpoint,reset,refresh:buttons,begin,end};
}

