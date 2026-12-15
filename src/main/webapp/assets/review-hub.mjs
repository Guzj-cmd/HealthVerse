import {scenes,cuts} from './pose-lessons.mjs?v=posture2';
const byId=id=>document.getElementById(id);
const routes={
  '#reflection':['home','动作反思纠正','回看自己的动作，或跟着示范练习不同场景下的坐姿。'],
  '#reflection-demo':['demo','标准姿势示范','选一个场景，跟着小同学试一试。姿势可以随活动自然变化。'],
  '#reflection-example':['example','书桌示例','点选关键时刻，查看原片和调整建议。']
};
const mine=['mine','回看我的视频','选择记录，回到原片查看关键时刻和调整建议。'];
byId('myVideosBtn').onclick=()=>{location.hash='#reflection-mine';};
byId('showDemosBtn').onclick=()=>{location.hash='#reflection-demo';};
byId('reviewBack').onclick=()=>{location.hash='#reflection';};

let current,studio,resume,initial=0;
const lessonKey='hv-recent-lesson:'+(document.body.dataset.member||'guest');
function lastLesson(){
  try{
    const record=JSON.parse(localStorage.getItem(lessonKey));
    if(record&&Number.isInteger(record.scene)&&Number.isInteger(record.variant)&&
       scenes[record.scene]?.[2][record.variant]&&Number.isFinite(record.time))return record;
  }catch{}
  return null;
}
function showLastLesson(){
  const record=lastLesson();
  const [,name,lessons]=scenes[record?.scene??0];
  byId('recentLesson').textContent=record?'最近练习':'试试跟练';
  byId('recentTitle').textContent=name+' · '+lessons[record?.variant??0][0];
  byId('resumeLesson').textContent=!record?'开始练习 →':record.time>=cuts.at(-1)?'重新练习 →':'继续练习 →';
}
function rememberLesson(){
  if(!studio)return;
  try{localStorage.setItem(lessonKey,JSON.stringify(studio.snapshot()));}catch{}
}
window.addEventListener('pagehide',rememberLesson);
window.addEventListener('hv-attempts-cleared',()=>{
  try{localStorage.removeItem(lessonKey);}catch{}
  showLastLesson();
});
byId('resumeLesson').onclick=()=>{
  resume=lastLesson();
  initial=resume?.scene??0;
  location.hash='#reflection-demo';
};
byId('sceneShortcuts').addEventListener('click',event=>{
  const button=event.target.closest('[data-lesson]');
  if(!button)return;
  initial=Number(button.dataset.lesson);
  location.hash='#reflection-demo';
});
export function showReview(hash){
  const [mode,title,subtitle]=hash?(routes[hash]||mine):['closed'];
  if(current===mode)return mode;
  const previous=current;
  current=mode;
  rememberLesson();
  studio?.dispose();
  if(mode==='home')showLastLesson();
  if(mode!=='demo'){resume=null;initial=0;}
  studio=null;
  if(!hash)return mode;
  byId('bodyTitle').textContent=title;
  byId('reviewIntro').textContent=subtitle;
  byId('reviewLaunch').hidden=mode!=='home';
  byId('reviewBack').hidden=mode==='home';
  byId('importReview').hidden=mode!=='mine';
  byId('reflectionVideoPanel').hidden=mode!=='mine'&&mode!=='example';
  byId('reflectionRecordsPanel').hidden=mode!=='mine';
  byId('poseStudio').hidden=mode!=='demo';
  if(previous && previous!=='closed'){
    const focus=mode==='home'?byId(previous==='demo'?'showDemosBtn':'myVideosBtn'):byId('bodyTitle');
    focus.focus({preventScroll:true});
  }
  if(mode==='demo'){
    byId('poseViewport').textContent='正在准备示范…';
    import('./pose-studio.mjs?v=layout23').then(({createStudio})=>{
      if(current==='demo'&&!studio){studio=createStudio(byId('poseStudio'),initial,resume);initial=0;resume=null;}
    }).catch(error=>{
      console.error(error);
      if(current==='demo')byId('poseViewport').textContent='暂时无法显示三维示范，请检查浏览器硬件加速或刷新重试。';
    });
  }
  return mode;
}