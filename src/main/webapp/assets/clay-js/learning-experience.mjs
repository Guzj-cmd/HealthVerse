
import {createLearningRoom} from './learning-room.mjs?v=reference3';
import {defaults,limits,constrain,evaluateLayout} from './learning-layout.mjs?v=reference3';
import {attachFairySpeech} from './fairy-speech.mjs?v=reference3';
import {createStudioFeedback} from './studio-feedback.mjs?v=reference3';
const $=s=>document.querySelector(s);
export const layout={...defaults};
const go=view=>$('.nav-item[data-view="'+view+'"]')?.click();
const emit=(name,detail)=>window.dispatchEvent(new CustomEvent(name,{detail}));
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
const button=(text,fn)=>{const e=make('button','',text);e.type='button';e.onclick=fn;return e;};
// Add a hands-on task alongside the existing history-based judgment quiz.
const task=make('section','hv-task');task.id='learningTask';task.hidden=true;
task.innerHTML='<h2>给作业本留一块地方</h2><p>右侧要写作业，还要看屏幕、用鼠标。拖动三维物件，或用滑杆调整，找到你自己的布局。</p><div class="hv-task-grid"><div><div class="hv-room-stage" aria-label="可操作书桌场景"></div><div class="hv-room-actions"></div><p class="hv-task-status" role="status">先试着把鼠标移出右侧虚线框。</p></div><div><div class="hv-room-controls"></div><ul class="hv-room-feedback"></ul></div></div><small>这是空间关系练习，距离是教学模型的厘米坐标。任务通过不等于医学评估；人物与椅子的联动请进入坐姿练习。</small>';
$('[data-screen=judgment] .screen-head').after(task);
const layoutFeedback=createStudioFeedback($('[data-screen=judgment]'),{id:'layoutFeedbackCard'});
const conversation=make('div','layout-fairy'),speech=make('div');
task.querySelector('h2').before(conversation);speech.append(task.querySelector('h2'),task.querySelector(':scope>p'),task.querySelector('.hv-task-status'));conversation.append(speech);
const conditions=document.createElement('details');conditions.append(make('summary','','查看任务条件'),task.querySelector('.hv-room-feedback'));speech.append(conditions);
const layoutFairy=attachFairySpeech(conversation,speech,{page:$('[data-screen=judgment]'),key:'practice',text:()=>task.querySelector('.hv-task-status').textContent});
conversation.classList.add('fairy-scene-guide');task.querySelector('.hv-room-stage').append(conversation);conversation.hidden=true;
const explainTask=button('小伴，讲讲任务',()=>{conversation.hidden=false;explainTask.hidden=true;layoutFairy.update('practice',true);});explainTask.className='jq-reopen-guide';task.querySelector('.hv-room-stage').append(explainTask);
const beginLayout=button('开始摆放',()=>{conversation.hidden=true;explainTask.hidden=false;layoutFairy.stop();});beginLayout.className='fairy-guide-ready';speech.append(beginLayout);task.prepend(make('h2','','整理桌面'));
const labels={screenX:'显示器左右',screenZ:'显示器前后',screenHeight:'屏幕上沿（距桌面）',mouseX:'鼠标左右',mouseZ:'鼠标前后',chairX:'椅子左右',chairZ:'椅子前后'};
let taskRoom,history=[],pending=null,submitted=null;
const inputs={},outputs={};
for(const [key,label]of Object.entries(labels)){
 const field=make('label','',label),out=make('output'),input=document.createElement('input');input.type='range';input.min=limits[key][0];input.max=limits[key][1];input.step=1;input.value=layout[key];input.dataset.layout=key;
 inputs[key]=input;outputs[key]=out;field.append(out,input);task.querySelector('.hv-room-controls').append(field);
 input.addEventListener('pointerdown',()=>pending={...layout});
 input.addEventListener('keydown',()=>{pending??={...layout};});
 input.oninput=()=>{pending??={...layout};layout[key]=constrain(key,input.value,layout);submitted=null;taskRoom?.sync();refresh(false);};
 input.onchange=()=>{layout[key]=constrain(key,input.value,layout,true);commit(pending);pending=null;};
 input.addEventListener('blur',()=>{if(pending){commit(pending);pending=null;}});
}
function refresh(report=true){
 for(const key in inputs){inputs[key].value=layout[key];outputs[key].textContent=Math.round(layout[key])+' cm';}
 const checks=evaluateLayout(layout),list=task.querySelector('.hv-room-feedback');
 list.replaceChildren(...checks.map(c=>{const li=make('li');li.dataset.check=c.key;li.dataset.pass=String(c.ok);li.append(make('b','',(c.ok?'✓ ':'待调整 · ')+c.label),make('small','',c.detail));return li;}));
 undo.disabled=!history.length;
 if(report)task.querySelector('.hv-task-status').textContent='已落位 · '+checks.filter(c=>c.ok).length+'/4 项任务条件满足。可以继续调整或提交。';
 layoutFairy.update('practice');
 emit('hv-layout-change',{layout:{...layout},checks}); 
}
function commit(before){
 if(before&&JSON.stringify(before)!==JSON.stringify(layout)){history.push(before);if(history.length>20)history.shift();submitted=null;}
 taskRoom?.sync();refresh();

}
const undo=button('撤销上一步',()=>{const old=history.pop();if(old){Object.assign(layout,old);submitted=null;taskRoom?.sync();refresh();}});
undo.id='learningTaskUndo';
const reset=button('恢复任务起点',()=>{const old={...layout};Object.assign(layout,defaults);commit(old);});
const submit=button('提交我的方案',()=>{
 conversation.hidden=true;explainTask.hidden=false;layoutFairy.stop();
 const checks=evaluateLayout(layout),passed=checks.every(c=>c.ok);
 submitted=passed?{layout:{...layout},checks,time:Date.now()}:null;
 task.querySelector('.hv-task-status').textContent=passed?'方案满足本任务的四项条件。还有别的摆法也能完成，不必照着固定答案。':'还有 '+checks.filter(c=>!c.ok).map(c=>c.label).join('、')+' 需要调整；保留当前方案继续试。';
 layoutFairy.update(passed?'complete':'wrong');
 layoutFeedback.show({type:passed?'complete':'wrong',title:passed?'布局挑战完成啦！':'再检查这些位置',text:task.querySelector('.hv-task-status').textContent,actions:[{id:'continue',label:passed?'看看我的布局':'继续调整'}]});
 emit('hv-task-submitted',{passed,layout:{...layout},checks});
 if(passed)taskRoom?.fly('monitor');
});submit.id='learningTaskSubmit';
task.querySelector('.hv-room-actions').append(undo,reset,submit,button('进入人体坐姿练习',()=>go('studio')),button('整个书桌',()=>taskRoom?.home()));
function activateTask(){if(!$('[data-screen=judgment]').classList.contains('active')||task.hidden){taskRoom?.setActive(false);return;}if(!taskRoom)taskRoom=createLearningRoom(task.querySelector('.hv-room-stage'),{task:true,layout,onChange:()=>{submitted=null;refresh(false);},onCommit:(_s,old)=>commit(old)});else taskRoom.setActive(true);}
window.addEventListener('hv-challenge-tab',activateTask);
new MutationObserver(activateTask).observe($('[data-screen=judgment]'),{attributes:true,attributeFilter:['class']});refresh(false);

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
 const stage=$('[data-r=scene]');if(!stage)return;if(stage.previousElementSibling?.classList.contains('hv-expand'))return;
 const b=button('展开原片与提示',()=>openFocus(stage,b));b.id='expandReflectionVideo';b.className='hv-expand';stage.before(b);
}
new MutationObserver(()=>{reflectionExpand();if(focus&&!focus.node.isConnected)closeFocus();}).observe($('#reflectionRoot'),{childList:true,subtree:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus){e.preventDefault();closeFocus();}});
document.addEventListener('click',e=>{if(e.target.closest('.nav-item,[data-practice]'))closeFocus();},true);

