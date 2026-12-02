const page=document.querySelector('[data-screen=studio]');
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent)return;if(e.data?.type==='hv-first-person-pause'){window.dispatchEvent(new Event('blur'));page.classList.remove('active');}if(e.data?.type==='hv-first-person-resume'){page.classList.add('active');window.HealthVerseImmersiveStudio?.enter();document.querySelector('#studioScene>canvas')?.focus();}});
const watcher=new MutationObserver(()=>{if(window.HealthVerseImmersiveStudio){document.getElementById('firstPersonLoading').remove();watcher.disconnect();}});watcher.observe(document.body,{childList:true,subtree:true});
window.addEventListener('error',()=>parent.postMessage({type:'hv-first-person-error'},location.origin));
