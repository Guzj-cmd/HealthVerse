const $=s=>document.querySelector(s);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const button=(text,fn)=>{const e=make('button','',text);e.type='button';e.onclick=fn;return e;};

// Expand the original DOM node. No cloning, new src assignment, or seek on close.
let focus=null;
const focusBar=make('div','hv-focus-controls');focusBar.hidden=true;
focusBar.append(make('span','','视频专注 · 保留原片、标记与解释'),button('收回视频 · Esc',()=>closeFocus()));document.body.append(focusBar);
function closeFocus(){
 if(!focus)return;const {node,video,controls,button:opener,motion}=focus;
 if(motion?.getAttribute('aria-pressed')==='true')motion.click();
 if(node.matches(':popover-open'))node.hidePopover();node.removeAttribute('popover');
 node.classList.remove('hv-focus-video');video.controls=controls;focus=null;focusBar.hidden=true;opener?.focus();window.dispatchEvent(new Event('resize'));
}
function openFocus(node,opener){
 const video=node.querySelector('video');if(!video || !video.currentSrc){opener.textContent='请先导入或选择视频';return;}
 closeFocus();const motion=[...document.querySelectorAll('.chrome-actions button')].find(b=>b.textContent==='暂停空间动效');
 if(motion)motion.click();
 focus={node,video,controls:video.controls,button:opener,motion};video.controls=true;node.classList.add('hv-focus-video');node.setAttribute('popover','manual');node.showPopover();focusBar.hidden=false;focusBar.querySelector('button').focus();
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{opacity:.55,scale:'.985'},{opacity:1,scale:1}],{duration:260,easing:'ease-out'});
 window.dispatchEvent(new Event('resize'));
}
const expandSense=button('展开视频与建议',()=>openFocus($('.sense-grid'),expandSense));expandSense.id='expandSenseVideo';expandSense.className='hv-expand';$('.camera-toolbar').append(expandSense);
function reflectionExpand(){
 const stage=$('[data-r=scene]');if(!stage)return;if($('#expandReflectionVideo'))return;
 const b=button('放大观看',()=>openFocus(stage,b));b.id='expandReflectionVideo';b.className='hv-expand';$('#reflectionRoot .ref-controls').append(b);
}
reflectionExpand();
new MutationObserver(()=>{reflectionExpand();if(focus&&!focus.node.isConnected)closeFocus();}).observe($('#reflectionRoot'),{childList:true,subtree:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus){e.preventDefault();closeFocus();}});
document.addEventListener('click',e=>{if(e.target.closest('.nav-item'))closeFocus();},true);


window.addEventListener('hv-vision-state',e=>{if(e.detail.stopped && focus?.node.matches('.sense-grid'))closeFocus();});
