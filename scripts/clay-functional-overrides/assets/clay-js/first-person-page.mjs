const page=document.querySelector('[data-screen=firstperson]'),stage=document.getElementById('firstPersonStage'),status=document.getElementById('firstPersonStatus');
let frame=null,ready=false,opening=false;
function send(type){if(type==='hv-first-person-resume'&&document.documentElement.dataset.roomIntro==='true')return;frame?.contentWindow?.postMessage({type},location.origin);}
function load(){if(frame)return;frame=document.createElement('iframe');frame.title='第一人称学习任务';frame.allow='fullscreen; autoplay';frame.src=new URL('first-person-clay.jsp',location.href).href;stage.append(frame);status.textContent='正在准备学习空间…';}
async function open(){
 if(opening)return;opening=true;stage.dataset.running='true';load();status.hidden=ready;
 try{if(document.fullscreenElement!==stage)await stage.requestFullscreen();}catch{status.textContent='浏览器未允许全屏，可再次点击进入全屏体验。';}
 finally{opening=false;if(ready){send('hv-first-person-resume');frame.focus();}}
}
function close(){stage.dataset.running='false';send('hv-first-person-pause');if(document.fullscreenElement===stage)document.exitFullscreen().catch(()=>{});status.hidden=false;status.textContent='体验已暂停，点击“进入全屏体验”继续。';}
document.getElementById('firstPersonStart').onclick=open;
document.querySelector('[data-view=firstperson]').addEventListener('click',open);
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==frame?.contentWindow)return;if(e.data?.type==='hv-first-person-ready'){ready=true;status.hidden=true;if(stage.dataset.running==='true'){send('hv-first-person-resume');frame.focus();}else send('hv-first-person-pause');}if(e.data?.type==='hv-first-person-exit')close();if(e.data?.type==='hv-first-person-error'){status.hidden=false;status.textContent='角色加载失败，请刷新后重试。';}});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&stage.dataset.running==='true'&&!opening)close();});
new MutationObserver(()=>{if(!page.classList.contains('active'))close();}).observe(page,{attributes:true,attributeFilter:['class']});

window.addEventListener('hv-room-intro',e=>{if(stage.dataset.running==='true')send(e.detail.active?'hv-first-person-pause':'hv-first-person-resume');});
