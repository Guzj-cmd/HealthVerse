import {getActivity} from './activity-scenes.mjs';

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

function observationQuestion(entry, fallbackLabel, round) {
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

  return identify;
}

const lessonCases={
  writing:{objects:['chair','table','book'],label:'TLF',trunk:11,layout:'练习本和前臂',problem:'练习本放得太远，写字时手臂一直悬着。',try:'把本子移到容易够到的位置，给前臂留出支撑空间',brief:'稍向前倾写完一行，再放下笔',check:'写字是否顺手，前臂能不能放松'},
  reading:{objects:['chair','table','book'],label:'TLF',trunk:14,layout:'书页和视线',problem:'书平放在低处，同学说读久了颈部累。',try:'试着用阅读架抬高书本，再看看读起来是否舒服',brief:'靠近书页看清一个小字，再换回之前的位置',check:'是否看得清书页，头颈感觉如何'},
  computer:{objects:['chair','table','screen','keyboard','mouse'],label:'TLF',trunk:18,layout:'屏幕与键盘',problem:'同学持续向屏幕前凑，说界面里的字太小。',try:'先放大文字或调整屏幕的位置，再询问是否看得清',brief:'向前伸手碰一下键盘，再靠回椅背',check:'屏幕上的字是否清楚，键盘是否够得到'},
  phone:{objects:['chair','table'],label:'TLF',trunk:12,layout:'手机与上肢支撑',problem:'同学把手机从腿上举起来一会儿，又觉得两臂很累。',try:'让手肘有支撑，也可以把手机放到合适的支架上',brief:'低头看一眼新消息，随后将手机放到支架上',check:'手肘是否获得支撑，手机屏幕是否看得清'},
  classroom:{objects:['chair','table','book'],label:'TLB',trunk:-8,layout:'看向讲台',problem:'同学为了看清讲台，总要长时间歪向一侧。',try:'试着把座位朝向讲台，再问是否看得清',brief:'转身看一眼同桌，随后继续面向讲台',check:'能否轻松看清讲台，双脚能否安稳放好'},
  eating:{objects:['chair','table'],label:'TLF',trunk:12,layout:'餐具放在哪里',problem:'餐碗放得太远，同学取食时反复伸长手臂。',try:'把碗移到舒服的位置，再试着用勺子取食',brief:'自然向前舀一口饭，再回到座位上',check:'碗和餐具是否好够，肩颈是否放松'},
  chat:{objects:['chair'],label:'TLB',trunk:-10,layout:'转向交谈对象',problem:'朋友在一侧，同学聊了一阵，说一直扭着腰有点累。',try:'试着转动椅子面向朋友，让腰背能找到支撑',brief:'转头回应身旁的朋友，然后换了个舒服的坐法',check:'能否自然面对朋友，腰背感觉如何'},
  rest:{objects:['chair'],label:'TLB',trunk:-16,layout:'靠背与脚下支撑',problem:'同学想歇一会儿，说脚还悬着，坐得不踏实。',try:'试着调整脚下支撑，让腰背靠在舒服的位置',brief:'向后靠到椅背上，放松肩膀',check:'腰背和双脚是否有支撑，休息是否舒服'}
};

const alternatives = {
 writing:{observe:'从握笔一侧看肩膀',timingTitle:'写完一行要不要提醒',stay:'只要字迹清楚，就无需考虑连续坐了多久',layout:['把本子推到桌面最远端','要求写每一笔时都紧贴靠背'],timing:['马上收起笔，要求保持直立','只要写得快就忽略前臂是否悬空','让他写完这一行，再看是否需要挪本子'],pause:'一页作业写完，铅笔刚放下',change:'把本子挪近后，再抄一行时'},
 reading:{observe:'从书架旁看肩髋',timingTitle:'凑近看一个小字',stay:'只要书架高度合适，读多久都不用活动',layout:['把书平放到膝上再低头读','只凭书页在画面里的大小推算眼书距离'],timing:['一靠近小字就暂停阅读','把短暂看小字计为长期低头','让他继续读，若反复贴近再调整书架或字号'],pause:'一章刚刚读完，手停在书签处',change:'换了书架倾角，再读同一段时'},
 computer:{observe:'沿键盘边缘看肩膀',timingTitle:'伸手按键的一瞬',stay:'只要键盘够得到，整个下午都不必动',layout:['只把键盘推向桌子深处','要求他挺直腰，继续辨认原来的小字'],timing:['伸手按键就要求停止输入','只记录肩髋相对屏幕的单帧距离','等这次按键完成，只有持续前凑再询问'],pause:'文件刚保存，下一项输入尚未开始',change:'把文字放大后，再读同一行时'},
 phone:{observe:'从支架旁辨认躯干方向',timingTitle:'低头看一条消息',stay:'只要手机架起来了，就可以一直坐着刷',layout:['要求两只手一直悬空把手机举到眼前','让手机继续放在膝上，要求眼睛向前看'],timing:['要求他每看一眼消息就抬头','只要手机位置变高，就认定双肘一定有支撑','等他把手机放稳，再看看手肘是否有地方靠'],pause:'消息刚发完，手机已放回支架',change:'换成支架，再看一条消息时'},
 classroom:{observe:'朝讲台方向看肩髋',timingTitle:'回应同桌后继续听',stay:'只要看得清板书，就不必在课间活动',layout:['要求同学保持朝前，继续看被挡住的字','让他整堂课单手托住头'],timing:['把一次转头记成整节课偏坐','直接替同学移走座椅','让他自然回到听讲，反复歪头才一起检查视线'],pause:'老师讲完一段，课间刚开始',change:'座椅转向讲台，再看板书时'},
 eating:{observe:'从餐桌一侧辨认前倾',timingTitle:'舀饭时向前靠',stay:'只要能轻松够到碗，就一直留在原座位',layout:['把碗再推远一些','要求每次舀饭时腰背都紧贴椅背'],timing:['夹菜前要求他保持固定角度','看到餐勺动了就要求他离开餐桌','让他完成取食，若反复够不到再挪碗'],pause:'用餐结束，餐勺已经放下',change:'把碗移近，再舀一口时'},
 chat:{observe:'从朋友一侧看肩部方向',timingTitle:'聊天时转一下头',stay:'只要面向朋友，聊多久都不用换姿势',layout:['让两个人各看正前方继续说话','只移动茶杯，仍让同学拧腰面对朋友'],timing:['要求他每次回应别人都转回正中','把短暂回头当成持续扭身','继续聊天，换个方向还能舒适说话就好'],pause:'朋友说完一个话题，两个人稍作停顿',change:'转动座椅，继续面对面交谈时'},
 rest:{observe:'从靠背旁看躯干方向',timingTitle:'刚靠上椅背时',stay:'只要有靠背，累了也始终保持原姿势',layout:['要求放松时两脚始终悬空','只要靠背入镜，就认定脚下已经有支撑'],timing:['一后靠就要求他立刻坐直','要求休息时一直固定靠在同一处','允许他靠着歇一会儿，想活动时再换姿势'],pause:'刚放下手中的活儿，准备歇一会儿',change:'找到脚下支撑，试着放松肩膀时'}
};

export async function buildJudgmentRound(activityId='writing') {
  const activity=getActivity(activityId),lesson=lessonCases[activity.id];
  const caseText=alternatives[activity.id];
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
  const identify=observationQuestion(first,practiceLabels[round%practiceLabels.length],round);
  identify.title=caseText.observe;
  identify.prompt=activity.name+'情境中，'+identify.prompt;
  if(identify.personal)identify.source+='。模型借用肩髋方向，当前活动为题设。';
  const scene={label:lesson.label,trunk:lesson.trunk,lean:0,neck:4,objects:lesson.objects,activity:activity.id};
  const common={source:activity.name+' · 教学情境',personal:false,evidence:null,scene};
  const layout={...common,id:'layout-'+activity.id,kind:'layout',title:lesson.layout,prompt:lesson.problem+'先试哪项调整？',
    options:[caseText.layout[0],lesson.try,caseText.layout[1]],answerIndex:1,
    explanation:lesson.try+'。同学能描述自己的感受，画面只能辅助观察。'};
  const timing={...common,id:'timing-'+activity.id,kind:'timing',title:caseText.timingTitle,prompt:'同学'+lesson.brief+'，本人表示舒服。此刻适合怎样做？',
    options:caseText.timing,answerIndex:2,
    explanation:activity.recommended+' 单次动作或放松休息的姿势，都要结合当时在做什么来理解。'};
  const verify=round%2===0?{...common,id:'duration-'+activity.id,kind:'verify',title:'连续静坐了四十分钟',
    prompt:'同学此前已经连续坐了 40 分钟，活动提醒设为 30 分钟。现在'+caseText.pause+'。这时怎样回应？',
    options:['要求从头再做一遍刚才的动作','趁这个停顿邀请换个姿势或走走，由本人决定是否现在活动',caseText.stay],answerIndex:1,
    explanation:'本题的依据是本人设定的提醒间隔和连续静坐时间。可以选择此刻活动或稍后再做，也可以调整提醒间隔。'}:
    {...common,id:'verify-'+activity.id,kind:'verify',title:'确认环境是否合适',
    prompt:caseText.change+'，怎样判断这次调整适不适合他？',
    options:['请他试一试，并问'+lesson.check,'只挑出看起来最直的一帧','把本次调整当成所有人的答案'],answerIndex:0,
    explanation:'调整是可撤回的。用同一项活动对比，并请本人确认舒适度和支撑。'};
  identify.scene={...identify.scene,activity:activity.id,objects:lesson.objects};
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
