import {returnToSource} from './practice-return.mjs?v=reference3';
const $=s=>document.querySelector(s);
const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const btn=(text,fn)=>{const b=make('button',text);b.type='button';b.onclick=fn;return b;};
const storageKey='healthverse.learning.attempts.v1'+(document.body.dataset.member||'');
function read(){try{const a=JSON.parse(localStorage.getItem(storageKey)||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.id==='string'&&x.source&&x.verification).slice(0,20):[];}catch{return [];}}

const recordsPanel=make('section');recordsPanel.className='hv-attempts';recordsPanel.id='learningAttempts';$('#reflectionAttempts').append(recordsPanel);
async function openRecord(source){
 const found=(await ReflectionStore.list()).some(x=>x.id===source.id);
 if(!found&&!String(source.id).includes('workspace')){recordsPanel.querySelector('[role=status]').textContent='这段原视频记录已被删除，无法回看；文字尝试记录仍在。';return;}
 returnToSource(source);
}
function renderRecords(){
 recordsPanel.replaceChildren(make('h2','历史调整记录'));
 const info=make('p');info.setAttribute('role','status');recordsPanel.append(info);
 const records=read();recordsPanel.hidden=!records.length;
 for(const r of records){
  const card=make('article');card.className='hv-attempt-card';card.dataset.attempt=r.id;
  card.append(make('strong',new Date(r.createdAt).toLocaleString('zh-CN')),make('p',r.action+' · '+r.feeling),make('p','原片：'+r.source.name+' · '+Number(r.source.time).toFixed(2)+' 秒。验证：'+r.verification.name+' · '+r.verification.observed+' 个可信观测。'));
  card.append(btn('回原片这一刻',()=>openRecord(r.source)),btn('查看验证片段',()=>openRecord({id:r.verification.id,name:r.verification.name,time:r.verification.firstTime,speed:1})),btn('删除这次尝试',()=>{try{localStorage.setItem(storageKey,JSON.stringify(read().filter(x=>x.id!==r.id)));renderRecords();}catch{info.textContent='删除失败，请检查浏览器存储。';}}));
  recordsPanel.append(card);
 }
}
renderRecords();

window.addEventListener('hv-attempts-cleared', renderRecords);
window.addEventListener('storage', event => {
  if (event.key === storageKey) renderRecords();
});
