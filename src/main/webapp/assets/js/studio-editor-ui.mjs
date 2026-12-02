// Contextual editing inspired by observed PoseMy.Art interactions; no external assets/code copied.
export function installStudioEditor({page,host,part,range,picker}) {
 const $=id=>document.getElementById(id), layout=page.querySelector('.studio-layout');
 layout.classList.add('pose-editor');
 const header=layout.querySelector('header'), panel=page.querySelector('.lesson-controls');
 const tools=document.createElement('div');tools.className='pose-editor-tools';
 tools.innerHTML='<div class="pose-tool-group" role="group" aria-label="场景工具"><button type="button" id="studioObjectsToggle" aria-expanded="true" aria-controls="studioObjectPicker">▦ <span>对象</span></button><button type="button" data-studio-tool="adjust" aria-pressed="true" title="选中部位，拖动蓝色手柄调整（G）">↗ <span>拖动调整</span></button><button type="button" data-studio-tool="orbit" aria-pressed="false" title="拖动画面旋转视角，不改变姿态（V）">⟳ <span>环绕查看</span></button></div><button type="button" id="studioExpand" aria-pressed="false">⛶ <span>展开</span></button>';
 header.querySelector('h2').replaceWith(tools);header.append($('studioHistory'));
 const objects=$('studioObjectPicker');layout.insertBefore(objects,layout.firstChild);
 const inspector=document.createElement('div');inspector.className='pose-inspector-heading';
 inspector.innerHTML='<span>当前对象</span><h2 id="studioObjectName">头颈</h2><p id="studioObjectAction">拖动场景中的手柄调整</p>';
 panel.querySelector('h2').replaceWith(inspector);
 panel.querySelector(':scope > h2')?.remove();
 const axes=document.createElement('div');axes.id='studioDirectionChips';axes.setAttribute('aria-label','调整方向');
 $('studioPart').after(axes);
 const short={neck:'低头 / 抬头',trunk:'前倾 / 后仰',lean:'左右倾斜',LElbow:'肘部弯曲',RElbow:'肘部弯曲',LKnee:'膝部弯曲',RKnee:'膝部弯曲',seat:'高度',chairX:'左右',chairZ:'前后',back:'椅背倾角',desk:'高度',deskX:'左右',deskDistance:'前后',screen:'高度',screenX:'左右',screenZ:'前后'};
 for(const opt of part.options){const b=document.createElement('button');b.type='button';b.dataset.direction=opt.value;b.textContent=short[opt.value]||opt.textContent;b.onclick=()=>{part.value=opt.value;part.dispatchEvent(new Event('change'));};axes.append(b);}
 let tool='adjust';
 function setTool(value){tool=value;host.dataset.tool=value;tools.querySelectorAll('[data-studio-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.studioTool===value)));picker.sync();sync();}
 tools.querySelectorAll('[data-studio-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.studioTool));
 $('studioObjectsToggle').onclick=()=>{const hidden=layout.classList.toggle('objects-collapsed');$('studioObjectsToggle').setAttribute('aria-expanded',String(!hidden));};
 $('studioExpand').onclick=()=>{const open=layout.classList.toggle('editor-expanded');$('studioExpand').setAttribute('aria-pressed',String(open));$('studioExpand').querySelector('span').textContent=open?'收起':'展开';};
 window.addEventListener('keydown',e=>{if(!page.classList.contains('active')||page.classList.contains('show-growth')||$('studioFeedbackCard')?.open||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
  if(e.key.toLowerCase()==='v')setTool('orbit');if(e.key.toLowerCase()==='g')setTool('adjust');if(e.key==='Escape'){layout.classList.remove('editor-expanded');$('studioExpand').setAttribute('aria-pressed','false');$('studioExpand').querySelector('span').textContent='展开';}
 });
 const observer=new MutationObserver(()=>{if(!page.classList.contains('active'))layout.classList.remove('editor-expanded');});observer.observe(page,{attributes:true,attributeFilter:['class']});
 function sync(){
  const selected=objects.querySelector('[aria-pressed=true]');$('studioObjectName').textContent=selected?.getAttribute('aria-label')||'选择对象';
  $('studioObjectAction').textContent=host.dataset.tool==='orbit'?'拖动画面看不同角度，不改变姿态':/neck|trunk|lean|Elbow|Knee/.test(part.value)?'沿蓝色圆环拖动可转动；拖圆心可微调':'拖动蓝色箭头调整位置';
  axes.querySelectorAll('button').forEach(b=>{const o=[...part.options].find(o=>o.value===b.dataset.direction);b.hidden=o.hidden;b.disabled=o.disabled||range.disabled;b.setAttribute('aria-pressed',String(part.value===b.dataset.direction));});
 }
 new MutationObserver(sync).observe(objects,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
 part.addEventListener('change',sync);setTool('adjust');sync();
 return {isOrbit:()=>tool==='orbit',sync};
}
