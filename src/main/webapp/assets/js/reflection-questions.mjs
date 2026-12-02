const poses = {
  TLF: {name:'躯干前倾', trunk:23, lean:0, neck:12},
  TLB: {name:'躯干后倾', trunk:-20, lean:0, neck:-4},
  TLL: {name:'躯干左倾', trunk:0, lean:-16, neck:2},
  TLR: {name:'躯干右倾', trunk:0, lean:16, neck:2},
  TUP: {name:'躯干接近中性', trunk:0, lean:0, neck:0}
};

// Only original archive samples are read here. Playback interpolation never contributes evidence.
function studySegments(frames) {
  const segments = [];
  let run;
  for (const f of [...frames].sort((a,b)=>a.t-b.t)) {
    const p = f.posture?.upper;
    const visible = [11,12,23,24].every(i => {
      const joint=f.landmarks?.[i];
      return joint && Number.isFinite(joint.x) && Number.isFinite(joint.y) && (joint.visibility ?? 1)>=.55;
    });
    if (!visible || !p || !Object.hasOwn(poses,p.label) || p.label==='TUP' ||
      !(p.confidence>=Math.max(.8,f.posture.confidenceThreshold ?? 0)) || !Number.isFinite(f.t)) {
      run=null;
      continue;
    }
    if (!run || run.label!==p.label || f.t-run.end>1) {
      run={label:p.label,start:f.t,end:f.t,count:0,objects:new Set()};
      segments.push(run);
    }
    run.end=f.t;
    run.count++;
    for (const d of f.detections || []) if(d.type && d.score>=.4)run.objects.add(d.type);
  }
  return segments.filter(r=>r.end-r.start>=5 && r.count>=6);
}

function isPersonal(session) {
  if (session.isDemo || session.isTest) return false;
  const name=String(session.sourceName || '').replace(/^本地视频\s*·\s*/,'').trim();
  return !/(教学示例|示例视频|测试视频|合成测试|演示视频|^MUAR4\.mp4$|^workspace\.mp4$|^(demo|sample|test|fixture)(?:[\s._-]|$))/i.test(name);
}

const practiceLabels = ['TLF','TLL','TLB','TLR'];
let roundNumber = 0;
const lastAnswerSlots = new Map();

// Keep a retry on the same learning objective while moving its correct choice.
export function shuffleQuestionOptions(question, previousSlot = question.answerIndex) {
  const options = question.options.filter((_, index) => index !== question.answerIndex);
  for (let i=options.length-1; i>0; i--) {
    const j=Math.floor(Math.random()*(i+1));
    [options[i],options[j]]=[options[j],options[i]];
  }
  const slots=question.options.map((_,index)=>index).filter(index=>index!==previousSlot);
  const answerIndex=slots[Math.floor(Math.random()*slots.length)];
  options.splice(answerIndex,0,question.options[question.answerIndex]);
  return {...question,options,answerIndex};
}

function orderQuestions(entry, fallbackLabel, round) {
  const label=entry?.label || fallbackLabel, pose=poses[label];
  const duration=entry ? Math.round((entry.end-entry.start)*10)/10 : 8;
  const evidence=entry ? {start:entry.start,end:entry.end,sessionCount:entry.sessions.size,sessionId:entry.sessionId} : null;
  const source=evidence ? '个人记录 · '+entry.sessions.size+' 次记录出现此类持续姿势，选取其中 '+duration+' 秒出题' : '通用练习';
  const objects=entry ? [...entry.objects] : ['chair','table','screen'];
  // The angles describe the illustrative rig. They are not measured angles.
  const scene={label,trunk:pose.trunk,lean:pose.lean,neck:pose.neck,objects,duration};
  const common={scene,source,personal:Boolean(evidence),evidence};
  const choose=['TLB','TLR','TLF','TLL'];
  const identify={...common,id:'identify-'+label,kind:'identify',title:'看肩与髋',prompt:'转动视角，观察人物的肩膀相对髋部移向了哪里。哪种描述最符合这个示意姿势？',
    options:choose.map(k=>poses[k].name),answerIndex:choose.indexOf(label),explanation:'这个教学角色呈现的是'+pose.name+'。用肩膀相对髋部的位置判断；伸手和短暂转身也会改变姿势，单凭外形无法判断原因。'};
  if (round%2) {
    const descriptions={TLB:'肩部到了髋部后方',TLR:'肩部偏到人体右侧',TLF:'肩部到了髋部前方',TLL:'肩部偏到人体左侧'};
    identify.id='observe-'+label;
    identify.title='用一句话描述';
    identify.prompt='你想向同学描述模型的动作。转到合适的视角，哪句话最准确？';
    identify.options=choose.map(k=>descriptions[k]);
  }

  const lateral=label==='TLL'||label==='TLR';
  const side=label==='TLL'?'左':'右';
  const adjustment=lateral ? '把要用的本子移近身体中线，请同学试写一下' :
    label==='TLB' ? '把键盘移近，让靠着椅背时也容易够到' : '把正在阅读的材料移近，再请同学试读';
  const context=lateral ? '假设这位同学反复向'+side+'侧伸手拿本子，并且希望拿取方便些。' :
    label==='TLB' ? '假设这位同学靠着椅背时，需要伸直手才能碰到键盘。' : '假设这位同学说，看书时总要往前凑才能读清楚。';
  const layout={...common,id:'layout-'+label,kind:'layout',title:'换个桌面布局',prompt:context+'先试哪项调整？',
    options:['要求他一直保持同一个角度',adjustment,'把所有物品放在桌子最远端'],answerIndex:1,
    explanation:'先解决题设中的任务困难，只改一处，再让本人确认是否方便。记录里的坐姿只用于选题，物品摆放是本题设定。'};
  return {identify,layout};
}

export async function buildJudgmentRound() {
  let recent=[], unreadable=false;
  const groups=new Map();
  try {
    const store=globalThis.ReflectionStore;
    if (store) {
      recent=(await store.list()).filter(isPersonal).sort((a,b)=>b.startedAt-a.startedAt).slice(0,5);
      for (const session of recent) {
        let frames;
        try {frames=await store.frames(session.id);} catch {unreadable=true;continue;}
        for (const r of studySegments(frames)) {
          const group=groups.get(r.label) || {sessions:new Set(),total:0,best:null};
          group.sessions.add(session.id);
          group.total+=r.end-r.start;
          if (!group.best || r.end-r.start>group.best.end-group.best.start)
            group.best={...r,sessionId:session.id};
          groups.set(r.label,group);
        }
      }
    }
  } catch {unreadable=true;}
  const ranked=[...groups.values()].sort((a,b)=>b.sessions.size-a.sessions.size || b.total-a.total)
    .map(g=>({...g.best,sessions:g.sessions}));
  const round=roundNumber++;
  const first=ranked.length ? ranked[round%ranked.length] : null;
  const second=ranked.length>1 ? ranked[(round+1)%ranked.length] : (round%2 ? null : first);
  const defaultPose=practiceLabels[round%practiceLabels.length];
  const alternatives=practiceLabels.filter(label=>label!==(first?.label || defaultPose));
  const layoutPose=alternatives[round%alternatives.length];
  const identify=orderQuestions(first,defaultPose,round).identify;
  const layout=orderQuestions(second,layoutPose,round).layout;
  const generic={source:'通用练习',personal:false,evidence:null};
  let timing={...generic,id:'timing-reach',kind:'timing',title:'何时提醒',prompt:'同学前倾 1 秒拿起铅笔，随后继续自然书写。此刻适合怎么做？',
    options:['立即暂停他的学习','给这次动作记一次错误','让他继续，观察姿势是否持续或重复'],answerIndex:2,
    explanation:'短暂伸手有明确任务目的。持续且可信的变化才适合拿来询问本人；一次动作不足以说明习惯。',
    scene:{label:'TLF',trunk:15,lean:0,neck:5,objects:['chair','table','book'],duration:1}};
  let verify={...generic,id:'verify-change',kind:'verify',title:'确认调整效果',prompt:'把书移近后，模型观察到躯干回到中性。接下来怎样判断这次调整对本人是否有帮助？',
    options:['在相同任务下对照前后片段，并问本人读写是否更舒服','只看调整后的一个画面','把这次摆放当作所有人的标准'],answerIndex:0,
    explanation:'前后记录能显示这次动作的变化，舒适度需要本人表达。任务、镜头和观察时间尽量一致，对比才有意义。',
    scene:{label:'TUP',trunk:0,lean:0,neck:0,objects:['chair','table','book'],duration:6}};
  if(round%3===1) {
    timing={...timing,id:'timing-occlusion',prompt:'同学被书架挡住几秒，模型丢失肩部位置。如果要提醒他坐直，此刻应该怎么做？',
      options:['把缺失几秒都算作侧倾','等肩和髋重新看清，再判断姿势是否持续','根据上一个画面猜出动作'],answerIndex:1,
      explanation:'遮挡会让模型失去判断依据。等待重新看清肩和髋，也给同学留下继续学习的空间。',
      scene:{label:'TLR',trunk:0,lean:12,neck:2,objects:['table','book'],duration:3}};
    verify={...verify,id:'verify-camera',prompt:'第一次从正面拍，第二次从侧面拍，看起来身体更直了。怎样比较这两次调整？',
      options:['只比较两个画面的肩膀高度','把更好看的角度当结果','用同一机位重复同一任务，再一起看'],answerIndex:2,
      explanation:'换机位就会改变姿势的投影。相似的机位与任务能帮助你辨认真实变化。'};
  } else if(round%3===2) {
    timing={...timing,id:'timing-check-in',prompt:'连续几次写作业时，同学都会长时间偏向一侧。今天也看清了同样的动作，第一句怎么问比较合适？',
      options:['你这样坐一定有问题','刚才是不是在找东西？需要试着挪挪书吗？','马上替他把书桌重新摆好'],answerIndex:1,
      explanation:'重复观察值得轻声询问。先了解动作目的，再由本人决定是否调整。',
      scene:{label:'TLL',trunk:2,lean:-15,neck:2,objects:['table','book'],duration:12}};
    verify={...verify,id:'verify-preference',prompt:'调整后肩与髋更对齐，同学却觉得写字更费劲。接下来该怎么做？',
      options:['保留模型偏好的方案','让同学试调或撤回，再一起观察','只记录模型分数'],answerIndex:1,
      explanation:'写字是否顺手是本人才能确认的信息。调整可以撤回，再比较哪一种摆法更适合当前任务。'};
  }
  const summary=ranked.length ? '结合最近 '+recent.length+' 次个人记录中的持续姿势生成练习。' :
    unreadable ? '部分本机记录暂时无法读取，本轮使用通用情境。' :
    recent.length ? '最近 '+recent.length+' 次个人记录尚无足够的持续姿势证据，本轮使用通用情境。' : '本轮使用通用学习情境。';
  const questions=[identify,layout,timing,verify].map(question=>{
    const shuffled=shuffleQuestionOptions(question,lastAnswerSlots.get(question.kind) ?? -1);
    lastAnswerSlots.set(question.kind,shuffled.answerIndex);
    return shuffled;
  });
  return {questions,summary,sessionsConsidered:recent.length};
}
