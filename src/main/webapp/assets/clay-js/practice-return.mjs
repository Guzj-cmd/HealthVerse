// A single, in-memory source bookmark for the current tab.
let context = null, returning = false, origin;
export function practiceSource() { return context; }
export function requestedReturn() { return returning ? context : null; }
export function finishReturn() { returning = false; }
export function beginPractice(source, cue) {
  if (!source.id || !Number.isFinite(source.time)) return;
  context = {...source, title:cue.title, region:cue.region,
    part:cue.region==='leftKnee'?'LKnee':cue.region==='rightKnee'?'RKnee':cue.region==='knees'?'LKnee':
      /左|右/.test(cue.title)?'lean':'trunk'};
  returning = false;
  if (!origin) {
    origin = document.createElement('p');
    origin.id = 'studioPracticeOrigin';
    const text = document.createElement('span'), back = document.createElement('button');
    back.type = 'button'; back.className = 'secondary-btn'; back.id='returnPracticeVideo';
    back.onclick = () => {
      returning = true;
      document.querySelector('.nav-item[data-view="body"]').click();
    };
    const restore=document.createElement('button');restore.type='button';restore.className='secondary-btn';restore.id='reloadPracticeFrame';restore.textContent='重新载入此帧姿态';
    restore.onclick=()=>window.dispatchEvent(new Event('practice-source-change'));
    origin.append(text,document.createTextNode(' '),back,document.createTextNode(' '),restore);
    document.querySelector('[data-screen="studio"] .screen-head').after(origin);
  }
  origin.firstElementChild.textContent = '练习线索：'+cue.title+' · '+source.name+'。';
  document.getElementById('returnPracticeVideo').textContent = '返回原片 '+source.time.toFixed(2)+' 秒';
  document.querySelector('.nav-item[data-view="studio"]').click();
  window.dispatchEvent(new Event('practice-source-change'));
  window.dispatchEvent(new CustomEvent('hv-practice-start',{detail:context}));
}


export function returnToSource(source){
  context={...source};returning=true;
  document.querySelector('.nav-item[data-view=body]').click();
  window.dispatchEvent(new Event('reflection-open'));
}
