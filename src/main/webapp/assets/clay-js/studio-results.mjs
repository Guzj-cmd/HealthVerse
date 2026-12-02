import {createGrowthStore} from './studio-growth-store.mjs?v=reference3';
export function createStudioResults(page){
 const store=createGrowthStore(),screen=document.createElement('section');screen.id='studioGrowth';screen.hidden=true;
 screen.innerHTML='<header class="growth-heading"><div><p>MY GROWTH</p><h1>每一次尝试，都算数</h1><span>看看自己怎样一步步找到更舒服的姿态。</span></div><button type="button" data-growth="back">← 返回练习</button></header><p class="growth-save-warning" role="status" hidden></p><div class="growth-stats"></div><div class="growth-layout"><aside class="growth-sessions"><h2>我的练习记录</h2><div class="growth-run-list"></div></aside><main class="growth-detail"><div class="growth-story"><span class="growth-status"></span><h2></h2><p></p></div><div class="growth-preview"><div class="growth-preview-heading"><h3>我的变化</h3><span></span><button type="button" data-growth="overview">整体对比</button></div><div class="growth-images"><figure><figcaption>调整前</figcaption><img data-growth-image="before" alt="这次调整前的三维姿态"></figure><figure><figcaption>调整后</figcaption><img data-growth-image="after" alt="这次调整后的三维姿态"></figure></div></div><section class="growth-process"><h3>尝试的每一步</h3><p>点选一步，回看当时的调整与提示。</p><ol></ol></section><div class="growth-empty" hidden>还没有练习记录。完成一次调整，就能在这里看到自己的尝试。</div></main></div>';
 page.append(screen);const q=s=>screen.querySelector(s);let selected=null;
 const entry=document.createElement('button');entry.type='button';entry.id='studioGrowthOpen';entry.className='secondary-btn';entry.textContent='我的成长记录';page.querySelector('.screen-head').append(entry);entry.onclick=()=>show();
 const typeNames={wrong:'需要再试试',budget:'超过步数',correct:'调整正确',complete:'挑战成功',undo:'已撤销',info:'继续探索'};
 function close(){if(screen.hidden)return;page.classList.remove('show-growth');screen.hidden=true;history.replaceState(history.state,'',location.pathname+location.search+'#studio');window.dispatchEvent(new Event('resize'));entry.focus({preventScroll:true});}
 q('[data-growth=back]').onclick=close;
 function count(label,value){const d=document.createElement('div'),s=document.createElement('strong'),p=document.createElement('span');s.textContent=value;p.textContent=label;d.append(s,p);return d;}
 function display(run){
  selected=run?.id;
  for(const b of q('.growth-run-list').children)b.setAttribute('aria-pressed',String(b.dataset.run===selected));
  const empty=!run;q('.growth-empty').hidden=!empty;for(const s of ['.growth-story','.growth-preview','.growth-process'])q(s).hidden=empty;if(empty)return;
  if(run.legacy){q('.growth-status').textContent='以前完成的挑战';q('.growth-story h2').textContent=run.name;q('.growth-story p').textContent='你曾完成这次挑战'+(Number.isFinite(run.steps)?'，用了 '+run.steps+' 步':'')+'。当时未保存逐步过程，新的尝试会完整留下记录。';q('.growth-preview').hidden=true;q('.growth-process').hidden=true;return;}
  const retries=run.events.filter(e=>['wrong','budget'].includes(e.type)).length,good=run.events.filter(e=>['correct','complete'].includes(e.type)).length;
  q('.growth-status').textContent=run.completed?'这次挑战已完成':'这次探索已留下记录';q('.growth-story h2').textContent=run.name;
  q('.growth-story p').textContent=run.completed?(retries?'你遇到了 '+retries+' 次需要改进的调整，仍继续尝试并完成了挑战。发现问题、再调整，就是进步。':'你完成了这次挑战。试着把这份观察带回自己的学习空间。'):(good?'你已经做对了 '+good+' 次调整。接下来沿着提示，再试一个小改变。':'没关系，发现不合适的方向也是收获。先从最近的一条提示开始。');
  const list=q('.growth-process ol');list.replaceChildren();
  function frame(index){const event=run.events[index];q('[data-growth-image=before]').src=index?run.events[index-1].frame:run.initial;q('[data-growth-image=after]').src=event.frame;q('.growth-preview-heading span').textContent='第 '+(index+1)+' 次操作 · '+typeNames[event.type];for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.index===index));}
  run.events.forEach((e,i)=>{const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.dataset.index=i;b.dataset.outcome=e.type;const number=document.createElement('span'),body=document.createElement('div'),tag=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('p');number.className='growth-step-number';number.textContent=String(i+1).padStart(2,'0');tag.className='growth-step-tag';tag.textContent=typeNames[e.type];title.textContent=(e.type==='undo'?'':(e.action||'姿态调整')+' · ')+e.title;desc.textContent=e.text;body.append(tag,title,desc);b.append(number,body);b.onclick=()=>{frame(i);q('.growth-preview').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};li.append(b);list.append(li);});
  const overview=()=>{q('[data-growth-image=before]').src=run.initial;q('[data-growth-image=after]').src=run.events.at(-1).frame;q('.growth-preview-heading span').textContent='从开始到现在';for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed','false');};
  q('[data-growth=overview]').onclick=overview;
  if(run.events.length)overview();else q('.growth-preview').hidden=true;
 }
 async function show({preferCurrent=false}={}){
  await store.ready;page.classList.add('show-growth');screen.hidden=false;history.replaceState(history.state,'',location.pathname+location.search+'#studio-growth');
  const runs=store.list(),events=runs.flatMap(r=>r.events);
  q('.growth-stats').replaceChildren(count('留下的练习',runs.length),count('认真尝试',events.filter(e=>e.type!=='undo').length),count('正确的调整',events.filter(e=>['correct','complete'].includes(e.type)).length),count('完成的挑战',runs.filter(r=>r.completed).length));
  const warning=store.error();q('.growth-save-warning').hidden=!warning;q('.growth-save-warning').textContent=warning;
  q('.growth-run-list').replaceChildren(...runs.map(run=>{const b=document.createElement('button');b.type='button';b.dataset.run=run.id;const title=document.createElement('strong'),meta=document.createElement('span');title.textContent=run.name;meta.textContent=new Date(run.startedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+' · '+(run.legacy?'以前的通关记录':run.events.length+' 次操作')+' · '+(run.completed?'已完成':'探索中');b.append(title,meta);b.onclick=()=>display(run);return b;}));
  display(runs.find(r=>r.id===(preferCurrent?store.current()?.id:selected))||runs[0]);screen.scrollIntoView({block:'start'});q('[data-growth=back]').focus({preventScroll:true});
 }
 new MutationObserver(()=>{if(!page.classList.contains('active')){screen.hidden=true;if(page.classList.contains('show-growth'))page.classList.remove('show-growth');}}).observe(page,{attributes:true,attributeFilter:['class']});
 window.addEventListener('hashchange',()=>{if(location.hash==='#studio-growth')show();else if(location.hash==='#studio'&&!screen.hidden)close();});
 if(location.hash==='#studio-growth')queueMicrotask(()=>show());
 return {start:options=>store.start(options),record:event=>store.add(event),show:()=>show({preferCurrent:true}),close};
}
