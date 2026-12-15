(()=>{
  if(window!==top || location.origin!=='http://127.0.0.1:49183')return;
  const host=window.chrome.webview;
  let seq=0;
  const pending=new Map();
  const send=(type,data={})=>host.postMessage({type,...data});
  host.addEventListener('message',({data})=>{
    if(data.type==='applied'){
      const cb=pending.get(data.id);if(cb){pending.delete(data.id);cb(data)}
    }
    if(data.type==='shortcut')window.dispatchEvent(new Event('hv-desktop-toggle'));
    if(data.type==='settings')location.hash='settings';
    if(data.type==='stop')document.getElementById('stopSourceBtn')?.click();
  });
  window.healthVerseDesktop=Object.freeze({
    applyPreferences(prefs){
      return new Promise(resolve=>{
        const id=++seq; pending.set(id,resolve);
        setTimeout(()=>{if(pending.delete(id))resolve({applied:false})},4000);
        send('preferences',{prefs,id});
      })
    },
    remind:()=>send('remind'),
    state:state=>send('state',{state})
  });
  addEventListener('DOMContentLoaded',()=>send('ready'));
})();
