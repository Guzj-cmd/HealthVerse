
import {practiceSource,returnToSource} from './practice-return.mjs?v=reference3';
const $=s=>document.querySelector(s),go=v=>$('.nav-item[data-view="'+v+'"]')?.click();
const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const btn=(text,fn)=>{const b=make('button',text);b.type='button';b.onclick=fn;return b;};
const panel=make('section');panel.className='hv-journey';panel.id='learningJourney';panel.hidden=true;$('#reflectionRecordsPanel').prepend(panel);
const head=make('div');head.className='hv-journey-header';head.append(make('strong','验证这次调整'),btn('收起指引',()=>{panel.hidden=true;}));
const steps=make('ol');['练习调整','新片段验证','保存记录'].forEach((s,i)=>steps.append(make('li',(i+1)+' · '+s)));
const message=make('p'),actions=make('div');actions.className='hv-journey-actions';
const fields=make('div');
fields.innerHTML='<label>这次实际改了什么？<br><input id="journeyAction" type="text" maxlength="180" placeholder="例如：把鼠标移近，并把屏幕移回正前方"></label><label>实际体验<br><select id="journeyFeeling"><option value="">请选择自己的体验</option><option>更舒服</option><option>差不多</option><option>更不舒服</option><option>还不确定</option></select></label><label><input id="journeyConfirm" type="checkbox"> 我确认验证片段是在实际调整后重新录制的，并同意保存这次尝试。</label>';
const status=make('p');status.id='journeyStatus';status.setAttribute('role','status');
panel.append(head,steps,message,actions,fields,status);
let active=false,source=null,sourceStart=null,latestStudio=null,practiceChanged=false,taskResult=null,verification=null,expecting=false,verifyStarted=0,revision=0;
const storageKey='healthverse.learning.attempts.v1';
function read(){try{const a=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&x.source&&x.verification).slice(0,20):[];}catch{return [];}}
function stage(){return verification?4:practiceChanged?3:source?2:1;}
function render(){
 if(!active)return;
 const step=stage();[...steps.children].forEach((li,i)=>li.setAttribute('aria-current',i+2===step?'step':'false'));
 fields.hidden=step!==4;actions.replaceChildren();
 if(!source){
  message.textContent='先观察一段自己的视频，在原片的解释框中点击“试着调整”。示例可体验流程，最终验证必须使用另一个实际录制片段。';
  actions.append(btn('导入自己的视频',()=>{go('body');$('#reflectionVideoTab').click();$('#reflectionImports').click();}),btn('打开已有反思记录',()=>{go('body');$('#reflectionVideoTab').click();}),btn('用示例体验观察',()=>{go('body');location.hash='reflection-example';window.dispatchEvent(new Event('reflection-open'));}));
 }else if(step===2){
  message.textContent='已保留「'+source.name+'」的 '+source.time.toFixed(2)+' 秒。先在练习室试一次调整，再用新视频验证。'+(practiceChanged?' 已检测到练习调整。':' 尚未调整练习姿态。');
  actions.append(btn('去坐姿练习',()=>go('studio')),btn('返回原片这一刻',()=>returnToSource(source)));
 }else if(step===3){
  message.textContent='现在请在现实中尝试选定调整，再录制一段新视频。导入后会运行现有姿态模型；没有真实可用证据时不会标成验证完成。';
  actions.append(btn(expecting?'重新选择验证视频':'导入调整后的新片段',()=>{expecting=true;verifyStarted=Date.now();status.textContent='等待选取新片段。分析进度显示在动作反思页。';go('body');$('#reflectionVideoTab').click();$('#reflectionImports').click();}),btn('去首页录制（勾选本机保存）',()=>{expecting=true;verifyStarted=Date.now();go('sense');const c=$('#archiveMotion');if(c.checked){c.checked=false;c.dispatchEvent(new Event('change'));}c.checked=true;c.dispatchEvent(new Event('change'));status.textContent='请启用摄像头，完成调整后录制，再停止输入；停止后将核对新记录。';}),btn('返回原片同一时刻',()=>returnToSource(source)));
 }else{
  message.textContent='新片段「'+verification.name+'」已完成分析：'+verification.observed+' 个可信躯干观测 / '+verification.total+' 个采样。原片所选问题「'+source.title+'」在新片段中的模型标签占比为 '+verification.issueShare+'。该占比只描述当前片段，不代表临床改善。';
  actions.append(btn('看新片段证据',()=>returnToSource({id:verification.id,name:verification.name,time:verification.firstTime,speed:1})),btn('回看原片',()=>returnToSource(source)),btn('保存我的尝试',save),btn('换一个验证片段',()=>{verification=null;expecting=false;$('#journeyConfirm').checked=false;render();}));
 }
}
function openRecords(){go('body');$('#reflectionRecordsTab').click();}
let verifyButton;
function syncVerifyButton(){if(verifyButton)verifyButton.disabled=!practiceChanged;}
window.addEventListener('hv-journey-start',()=>{
 active=true;panel.hidden=false;render();go('body');$('#reflectionVideoTab').click();
});
window.addEventListener('hv-practice-start',e=>{
 active=true;panel.hidden=false;source={...e.detail};sourceStart=latestStudio?structuredClone(latestStudio):null;practiceChanged=false;verification=null;expecting=false;revision++;taskResult=null;
 if(!verifyButton){
  verifyButton=btn('用新片段验证调整',()=>{openRecords();panel.scrollIntoView({block:'start'});});
  verifyButton.id='studioVerifyAttempt';verifyButton.className='secondary-btn';$('#studioPracticeOrigin').append(verifyButton);
 }
 if(verifyButton)verifyButton.hidden=false;syncVerifyButton();$('#journeyConfirm').checked=false;status.textContent='已记录原片位置。';render();
});
window.addEventListener('hv-studio-state',e=>{
 const previous=latestStudio;latestStudio=e.detail;if(!active||!source)return;
 if(verification&&previous&&JSON.stringify(previous.values)!==JSON.stringify(e.detail.values)){verification=null;render();}
 if(!sourceStart){sourceStart=structuredClone(e.detail);return;}
 const differs=Object.entries(e.detail.values).some(([k,v])=>Math.abs(v-(sourceStart.values[k]??v))>.05);
 if(differs!==practiceChanged){practiceChanged=differs;syncVerifyButton();if(!differs)verification=null;render();}
});
window.addEventListener('hv-source-pose-ready',()=>{if(!active||!source)return;sourceStart=latestStudio?structuredClone(latestStudio):null;practiceChanged=false;verification=null;syncVerifyButton();render();});
async function digest(blob){if(!blob)return null;const n=65536,parts=[String(blob.size),await blob.slice(0,n).arrayBuffer(),await blob.slice(Math.max(0,Math.floor(blob.size/2)-n/2),Math.floor(blob.size/2)+n/2).arrayBuffer(),await blob.slice(Math.max(0,blob.size-n)).arrayBuffer()];return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await new Blob(parts).arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');}
let checking=false;
async function verify(id,allowLive=false){
 if(checking||!active||!expecting||!source||!practiceChanged)return;
 const rev=revision;checking=true;
 try{
  const all=await ReflectionStore.list(),meta=all.find(x=>x.id===id);
  if(!meta||meta.startedAt<verifyStarted||meta.id===source.id)return;
  if(meta.complete!==true&&!allowLive)return;
  const media=await ReflectionStore.media(id);
  if(!media?.blob)return;
  const frames=await ReflectionStore.frames(id);
  const valid=frames.filter(f=>!f.coverageGap&&f.subjectVisible!==false&&f.posture?.upper?.confidence>=(f.posture?.confidenceThreshold??.65));
  if(meta.duration<5||valid.length<5){status.textContent='新片段还不足以验证：需要至少 5 秒视频和 5 个可信躯干观测。请改善取景后重新录制。';return;}
  let original=(await ReflectionStore.media(source.id))?.blob;
  if(!original&&String(source.id).includes('workspace'))original=await fetch(document.querySelector('meta[name=app-context]').content+'/demo/workspace.mp4').then(r=>r.ok?r.blob():null);
  if(original&&await digest(original)===await digest(media.blob)){status.textContent='这与原片是同一个视频，不能当成调整后的验证。请重新录制。';return;}
  if(rev!==revision)return;
  const label=source.frame?.posture?.upper?.label;
  verification={id:meta.id,name:meta.sourceName,observed:valid.length,total:frames.length,duration:meta.duration,firstTime:frames[0]?.t??0,issueLabel:label??null,issueShare:label?Math.round(valid.filter(f=>f.posture.upper.label===label).length/valid.length*100)+'%':'原片此处标签不确定，未计算',completedAt:Date.now()};
  expecting=false;status.textContent='已获得新片段证据。请填写真实体验并确认后保存。';render();openRecords();
 }catch(error){status.textContent='验证记录读取失败，请重试：'+error.message;}
 finally{checking=false;}
}
window.addEventListener('hv-archive-complete',e=>verify(e.detail.id));
// Camera archives finalize asynchronously after stop; no synthetic frames or fabricated results.
$('#stopSourceBtn')?.addEventListener('click',()=>{
 if(!expecting)return;const rev=revision;
 let attempts=0;
 async function poll(){
  if(!expecting||revision!==rev)return;
  const records=await ReflectionStore.list();
  for(const r of records)if(r.startedAt>=verifyStarted)await verify(r.id,true);
  if(expecting&&++attempts<6)setTimeout(poll,1000);
 }
 setTimeout(poll,1000);
});
window.addEventListener('reflection-store-change',e=>{if(expecting&&e.detail.id&&!$('#stopSourceBtn')?.disabled)return; if(expecting&&e.detail.id)verify(e.detail.id);});
async function save(){
 if(!verification||!source||!practiceChanged)return;
 const action=$('#journeyAction').value.trim(),feeling=$('#journeyFeeling').value,confirmed=$('#journeyConfirm').checked;
 if(!action||!feeling||!confirmed){status.textContent='请填写实际调整、体验，并确认新片段来源与保存意愿。';return;}
 const record={id:crypto.randomUUID(),createdAt:Date.now(),source:{id:source.id,name:source.name,time:source.time,speed:source.speed,title:source.title},adjustment:{values:latestStudio?.values,notes:latestStudio?.notes,layout:taskResult?.layout??null},action,feeling,verification};
 try{localStorage.setItem(storageKey,JSON.stringify([record,...read()].slice(0,20)));renderRecords();status.textContent='已保存。可以在动作反思的调整记录中回看原片、验证片段或删除。';active=false;fields.hidden=true;actions.replaceChildren(btn('查看我的记录',()=>openRecords()),btn('开始另一次',()=>{source=null;sourceStart=null;verification=null;practiceChanged=false;taskResult=null;$('#journeyAction').value='';$('#journeyFeeling').value='';$('#journeyConfirm').checked=false;window.dispatchEvent(new Event('hv-journey-start'));}));}
 catch{status.textContent='浏览器存储不可用，未保存。请释放空间后重试。';}
}
const recordsPanel=make('section');recordsPanel.className='hv-attempts';recordsPanel.id='learningAttempts';$('#reflectionAttempts').append(recordsPanel);
async function openRecord(source){
 const found=(await ReflectionStore.list()).some(x=>x.id===source.id);
 if(!found&&!String(source.id).includes('workspace')){recordsPanel.querySelector('[role=status]').textContent='这段原视频记录已被删除，无法回看；文字尝试记录仍在。';return;}
 returnToSource(source);
}
function renderRecords(){
 recordsPanel.replaceChildren(make('h2','我的调整记录'),make('p','记录真实尝试和主观感受；不把任务通过、一次模型分类当成健康改善。'));
 const info=make('p');info.setAttribute('role','status');recordsPanel.append(info);
 const records=read();if(!records.length)recordsPanel.append(make('p','还没有调整记录。从视频提示进入坐姿练习，调整后可导入新片段验证。'));
 for(const r of records){
  const card=make('article');card.className='hv-attempt-card';card.dataset.attempt=r.id;
  card.append(make('strong',new Date(r.createdAt).toLocaleString('zh-CN')),make('p',r.action+' · '+r.feeling),make('p','原片：'+r.source.name+' · '+Number(r.source.time).toFixed(2)+' 秒。验证：'+r.verification.name+' · '+r.verification.observed+' 个可信观测。'));
  card.append(btn('回原片这一刻',()=>openRecord(r.source)),btn('查看验证片段',()=>openRecord({id:r.verification.id,name:r.verification.name,time:r.verification.firstTime,speed:1})),btn('删除这次尝试',()=>{try{localStorage.setItem(storageKey,JSON.stringify(read().filter(x=>x.id!==r.id)));renderRecords();}catch{info.textContent='删除失败，请检查浏览器存储。';}}));
  recordsPanel.append(card);
 }
 recordsPanel.append(btn('从原片开始练习',()=>window.dispatchEvent(new Event('hv-journey-start'))));
}
renderRecords();


window.addEventListener('hv-attempts-cleared',()=>{revision++;active=false;source=null;sourceStart=null;verification=null;taskResult=null;expecting=false;practiceChanged=false;panel.hidden=true;renderRecords();});
window.addEventListener('storage',e=>{if(e.key===storageKey)renderRecords();});

window.addEventListener('hv-lesson-start',e=>{if(!e.detail.fromSource){active=false;panel.hidden=true;source=null;sourceStart=null;practiceChanged=false;verification=null;expecting=false;if(verifyButton)verifyButton.hidden=true;}else if(verifyButton)verifyButton.hidden=false;});
