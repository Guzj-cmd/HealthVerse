export function createGrowthStore(){
 const runs=new Map();let current=null,db=null,error='';
 const legacyNames={screen:'看屏幕总要低头',reach:'键盘够得费劲',align:'作业区偏在一边',feet:'椅子和桌面都偏高',source:'我的视频 · 纠错练习'};
 let legacy={};try{legacy=JSON.parse(localStorage.getItem('healthverse.studio.lessons.v1')||'{}');}catch{}
 const ready=new Promise(resolve=>{
  const req=indexedDB.open('healthverse-practice-growth',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('runs',{keyPath:'id'});
  req.onerror=()=>{error='本次记录暂未保存，先不要关闭页面。';resolve();};
  req.onsuccess=()=>{db=req.result;const q=db.transaction('runs').objectStore('runs').getAll();q.onsuccess=()=>{
   for(const run of q.result)if(!runs.has(run.id))runs.set(run.id,run);
   for(const [lesson,old] of Object.entries(legacy)){
    if(!Number.isFinite(old.completedAt))continue;
    const represented=[...runs.values()].some(r=>r.lesson===lesson&&(r.legacy&&r.startedAt===old.completedAt||r.events.some(e=>e.type==='complete'&&Math.abs(e.time-old.completedAt)<5000)));
    if(represented)continue;
    const run={id:'legacy-'+lesson+'-'+old.completedAt,lesson,name:legacyNames[lesson]||'之前的练习',startedAt:old.completedAt,events:[],completed:true,legacy:true,steps:old.steps};runs.set(run.id,run);
    db.transaction('runs','readwrite').objectStore('runs').put(run);
   }
   resolve();
  };q.onerror=()=>{error='历史记录暂时无法读取。';resolve();};};
 });
 async function persist(run){await ready;if(!db)return;try{const tx=db.transaction('runs','readwrite');tx.objectStore('runs').put(structuredClone(run));tx.onerror=()=>{error='本次记录暂未保存，先不要关闭页面。';};}catch{error='本次记录暂未保存，先不要关闭页面。';}}
 return {ready,error:()=>error,start({name,lesson,budget,initial}){current={id:crypto.randomUUID(),name,lesson,budget,startedAt:Date.now(),initial,events:[],completed:false};return current;},
  add(event){if(!current)return;current.events.push({...event,id:crypto.randomUUID(),time:Date.now()});current.completed=event.type==='complete';runs.set(current.id,current);persist(current);},
  current:()=>current,list:()=>[...runs.values()].sort((a,b)=>b.startedAt-a.startedAt)
 };
}
