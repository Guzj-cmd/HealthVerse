import {readCoach,writeCoach} from '../coach-storage.mjs';
import {scenes,setScene} from '../camera-scene.mjs';

const questions=[
  {key:'cameraScene',title:'你打算用哪种摄像头检测坐姿？',hint:'跳过本题，小伴会根据画面自动判断。',
    options:['laptop','wide'].map(key=>[key,scenes[key].label,scenes[key].description,scenes[key].icon])},
  {key:'reminder',title:'坐姿需要调整时，要用声音提醒你吗？',hint:'想安静学习，可以选择「专注学习」，结束后再到「数据分析」查看结果。',
    options:[['sound','声音提醒','播放提示音并显示提醒','bell'],['visual','仅屏幕提醒','显示提醒，不发出声音','quiet'],['focus','专注学习','只统计，不弹坐姿提醒','chart']]},
  {key:'level',title:'希望检测有多灵敏？',hint:'以后记录了自己的舒适坐姿，小伴就会按这个灵敏度判断坐姿变化。',
    options:[[3,'宽松','留意明显变化','low'],[5,'适中','兼顾灵敏度与误报','medium'],[8,'灵敏','留意细微变化','high']]},
  {key:'delay',title:'姿势偏离多久后提醒你？',hint:'只在实时监测时生效。经常低头记笔记的话，可以多等几秒。',
    options:[[3,'3 秒','尽快提醒'],[5,'5 秒','过滤短暂动作'],[12,'12 秒','减少打断']]},
  {key:'rest',title:'多久提醒你休息一次？',hint:'从开启摄像头监测时开始计时，可以在「设置」中修改间隔。',
    options:[[20,'20 分钟'],[30,'30 分钟'],[45,'45 分钟'],[0,'不提醒']]}
];

const icons={
  laptop:'M4 17V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v12M4 17h16l2 3H2l2-3Zm8-10h.01',
  camera:'M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm10 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 16v4m-5 0h10',
  chart:'M3 4v16h18M7 15v-4m5 4V5m5 10V8',
  quiet:'M3 3l18 18M5 8v6l-2 3h13M9 5q8-4 10 4v5m-9 6q2 3 4 0',
  bell:'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3ZM10 20q2 3 4 0',
  low:'M5 19v-5',medium:'M5 19v-5m7 5V9',high:'M5 19v-5m7 5V9m7 10V4'
};

export function offerSurvey(enter,approach){
  const owner=document.body.dataset.member;
  const initial=readCoach(owner);
  const returning=initial.seen;
  if(returning&&new URLSearchParams(location.search).get('setup')!=='1')return enter();

  const $=id=>document.getElementById(id);
  const dialog=$('firstVisit'),title=$('setupTitle'),hint=$('setupHint');
  const choices=$('setupOptions'),progress=$('setupProgress');
  const back=$('setupBack'),skip=$('setupSkip'),next=$('setupNext'),exit=$('setupExit');
  const answers={};
  let index=-1,selected;

  function finish(){
    // Merge only confirmed answers. Never clear calibration data or skipped preferences.
    const {reminder,cameraScene,...settings}=answers;
    const config={...readCoach(owner),...settings,seen:true};
    if(cameraScene)setScene(config,cameraScene);
    if(reminder!==undefined){
      config.nudge=reminder!=='focus';
      config.sound=reminder==='sound';
      if(!config.sound)config.correct=false;
      if(config.nudge&&config.style==='关闭')config.style='助手';
    }
    writeCoach(owner,config);
    dialog.close();
    enter();
  }
  function show(step){
    index=step;
    const question=questions[index];
    const intro=index===-1;
    dialog.classList.toggle('intro',intro);
    skip.hidden=intro;
    back.hidden=index<1;
    choices.replaceChildren();
    if(intro){
      progress.textContent=returning?'重新设置 · 坐姿检测':'首次使用 · 坐姿检测';
      title.textContent='你好，我是小伴！';
      hint.textContent='我会根据摄像头拍到的范围观察坐姿变化，按需提醒你调整姿势和休息。结束后，可以在「数据分析」回顾这段时间的坐姿和监测时长。先用几道小问题设置适合你的检测方式吧。';
      next.textContent='开始设置';
      next.disabled=false;
      exit.textContent='跳过设置';
    }else{
      progress.textContent='第 '+(index+1)+' 题 / 共 '+questions.length+' 题';
      for(let i=0;i<questions.length;i++){
        const mark=document.createElement('i');
        if(i<=index)mark.className='filled';
        progress.append(mark);
      }
      title.textContent=question.title;
      hint.textContent=question.hint;
      if(question.key==='cameraScene'){
        const current=scenes[initial.cameraScene];
        if(current&&current!==scenes.auto){
          hint.textContent='跳过本题将保留「'+current.label+'」。';
        }
        hint.textContent+='之后可在「设置 → 摄像头」中更改使用场景。';
      }
      const focusOnly=answers.reminder===undefined?initial.nudge===false:answers.reminder==='focus';
      if(focusOnly&&question.key==='delay'){
        title.textContent='以后开启坐姿提醒时，等多久再提示？';
        hint.textContent='当前只统计坐姿。这项设置会在你开启坐姿提醒后生效。';
      }
      if(focusOnly&&question.key==='rest'){
        hint.textContent='休息提醒可以单独开启。如果学习时不想被打断，请选「不提醒」。';
      }
      next.textContent=index===questions.length-1?'完成并进入':'下一题';
      exit.textContent='跳过剩余问题';
      selected=answers[question.key];
      next.disabled=selected===undefined;
      for(const [value,label,description,icon] of question.options){
        const row=document.createElement('label');
        const radio=document.createElement('input');
        radio.type='radio';
        radio.name='preference';
        radio.checked=selected===value;
        radio.onchange=()=>{selected=value;next.disabled=false};
        row.append(radio);
        if(icon)row.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[icon]+'"/></svg>');
        const name=document.createElement('strong');
        name.textContent=label;
        row.append(name);
        if(description){
          const detail=document.createElement('small');
          detail.textContent=description;
          row.append(detail);
        }
        choices.append(row);
      }
    }
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    title.focus({preventScroll:true});
  }
  back.onclick=()=>show(index-1);
  exit.onclick=()=>{
    if(index>=0&&selected!==undefined)answers[questions[index].key]=selected;
    finish();
  };
  next.onclick=()=>{
    if(index>=0)answers[questions[index].key]=selected;
    if(index===questions.length-1)finish();
    else show(index+1);
  };
  skip.onclick=()=>{
    delete answers[questions[index].key];
    if(index===questions.length-1)finish();
    else show(index+1);
  };
  approach(()=>show(-1));
}
