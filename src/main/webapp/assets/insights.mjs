import {showShoulders} from './camera-scene.mjs';
const {localDay, addObservation, summarize, dailyRanking} = window.HealthVerseStats;
const byId = id => document.getElementById(id);
const owner = document.body.dataset.member || '';
const sessionsKey = 'healthverse.sessions.v2' + owner;
const settingsKey = 'healthverse.settings.v2' + owner;
const labels = {posture:'坐姿观测', distance:'距离检测', work:'久坐计时', break:'休息计时'};
const sources = {camera:'摄像头', file:'导入视频', timer:'手动计时'};
const dateTime = new Intl.DateTimeFormat('zh-CN', {month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'});
const historical = new Map();
let view = document.querySelector('.view.active')?.dataset.screen;
let range = 'week';
let draft = [];
let sessionId = crypto.randomUUID();
let archived = [];
let revision = 0;
let refreshTimer;
let goal = 20;
let restMinutes = 2;

function notice(text) {
  for (const node of document.querySelectorAll('.insight-status')) {
    node.textContent = text;
    node.hidden = !text;
  }
}

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    notice('无法读取本机摘要，请检查浏览器存储权限。');
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    notice('保存失败，请检查本机存储空间和写入权限。');
    return false;
  }
}

function settings() {
  const profile = read(settingsKey, {});
  const valid = (v, max) => Number.isInteger(v) && v >= 1 && v <= max;
  goal = valid(profile.dailyGoal, 120) ? profile.dailyGoal : 20;
  restMinutes = valid(profile.restMinutes, 30) ? profile.restMinutes : 2;
  byId('dailyGoal').value = goal;
}

function savedRows() {
  const data = read(sessionsKey, []);
  if (!Array.isArray(data)) return [];
  return data.filter(r => r && typeof r.id === 'string' && Object.hasOwn(labels, r.module)
    && Object.hasOwn(sources, r.source) && /^\d{4}-\d{2}-\d{2}$/.test(r.day)
    && Number.isFinite(r.seconds) && r.seconds > 0 && Number.isFinite(r.endedAt));
}

function saveRows(rows) {
  const merged = new Map(savedRows().map(r => [r.id, r]));
  for (const {previousTime, ...row} of rows) merged.set(row.id, row);
  return write(sessionsKey, [...merged.values()].sort((a,b) => a.endedAt - b.endedAt).slice(-2000));
}

function allRows() {
  const unique = new Map();
  for (const row of [...savedRows(), ...archived, ...draft]) {
    if (row.seconds > 0) unique.set(row.id, row);
  }
  return [...unique.values()].sort((a,b) => b.endedAt - a.endedAt);
}

// Archives made before summaries existed contain only timestamped classifications.
async function archiveRows(session) {
  if (session.observations) return session.observations;
  const cached = historical.get(session.id);
  if (cached?.count === session.frameCount) return cached.rows;
  const rows = [];
  const camera = session.sourceName === '摄像头实时画面' && !session.sourceDigest && !session.sourceDuration;
  const frames = await window.ReflectionStore.frames(session.id);
  for (const frame of frames) {
    const stamp = session.startedAt + (camera ? (frame.t - frames[0].t) * 1000 : 0);
    addObservation(rows, session.id, camera ? 'camera' : 'file', stamp, frame.t, frame.posture);
  }
  historical.set(session.id, {count:session.frameCount, rows});
  return rows;
}

function isReport() {
  return ['analytics','mine','ranking'].includes(view);
}

async function refresh() {
  const current = ++revision;
  if (!isReport()) return;
  try {
    const sessions = await window.ReflectionStore.list();
    const rows = [];
    for (const session of sessions) {
      if (current !== revision) return;
      if (session.complete !== false) rows.push(...await archiveRows(session));
    }
    if (current !== revision) return;
    archived = rows;
  } catch {
    if (current !== revision) return;
    archived = [];
    notice('暂时无法读取动作反思记录，当前仅显示统计摘要。');
  }
  render();
}

function scheduleRefresh() {
  if (!isReport() || refreshTimer) return;
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    refresh();
  }, 1500);
}

function interrupt() {
  if (draft.length) draft.at(-1).previousTime = null;
}

function startSession() {
  draft = [];
  sessionId = crypto.randomUUID();
}

window.addEventListener('hv-summary-start', startSession);
window.addEventListener('hv-summary-sample', ({detail}) => {
  addObservation(draft, sessionId, detail.source, Date.now(), detail.time, detail.posture);
  scheduleRefresh();
});
window.addEventListener('hv-summary-interrupt', interrupt);
window.addEventListener('hv-vision-state',({detail})=>{
  interrupt();
  if(detail.stopped&&view==='sense')renderRanking(allRows());
});
byId('archiveMotion').addEventListener('change', interrupt);
window.addEventListener('hv-summary-delete', () => {
  const remaining = savedRows().filter(row => !row.id.startsWith(sessionId + ':'));
  write(sessionsKey, remaining);
  startSession();
  refresh();
});
window.addEventListener('reflection-store-change', scheduleRefresh);
window.addEventListener('hv-view-change', event => {
  view = event.detail;
  if(view==='sense')renderRanking(allRows());
  notice('');
  refresh();
});
window.addEventListener('storage', event => {
  if (event.key === settingsKey) settings();
  if (!event.key || event.key === sessionsKey || event.key === settingsKey) refresh();
});

function duration(seconds) {
  if (seconds > 0 && seconds < 1) return '< 1 秒';
  const n = Math.round(seconds);
  const mins = Math.floor(n / 60);
  return mins ? mins + ' 分' + (n % 60 ? ' ' + n % 60 + ' 秒' : '') : n + ' 秒';
}

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function table(container, headers, rows, emptyText) {
  if (!rows.length) {
    container.replaceChildren(element('p', emptyText, 'insight-empty'));
    return;
  }
  const grid = element('table');
  const head = grid.createTHead().insertRow();
  for (const title of headers) head.append(element('th', title));
  const body = grid.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  container.replaceChildren(grid);
}

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDay(date);
}

let chartMode='balance';
for(const button of document.querySelectorAll('[data-chart]')){
  button.onclick=()=>{
    chartMode=button.dataset.chart;
    for(const b of document.querySelectorAll('[data-chart]'))b.setAttribute('aria-pressed',b===button);
    renderAnalytics(allRows());
  };
}
function renderChart(rows) {
  const chart=byId('dailyChart'),legend=byId('chartLegend');
  const time=chartMode==='time',trend=chartMode==='trend';
  const grouped=new Map();
  for(const r of rows){
    if(r.source==='timer'||(!time&&(r.source!=='camera'||r.module!=='posture')))continue;
    if(!grouped.has(r.day))grouped.set(r.day,[]);
    grouped.get(r.day).push(r);
  }
  const count=range==='today'?1:range==='month'?30:7;
  const days=range==='all'?[...grouped.keys()].sort():Array.from({length:count},(_,i)=>dateOffset(i-count+1));
  const values=days.map(day=>summarize(grouped.get(day)||[]));
  const shoulders=!time&&showShoulders(byId('hvScene')?.value,{
    shoulderSeconds:values.some(v=>v.shoulderSeconds),trunkSeconds:values.some(v=>v.trunkSeconds)
  });
  const metric=shoulders?'肩线较平':'躯干中性';
  byId('chartPeriod').textContent={all:'全部记录',today:'今天',week:'近 7 天',month:'近 30 天'}[range];
  byId('chartTitle').textContent={balance:shoulders?'肩线变化':'坐姿占比',trend:metric+'占比趋势',time:'每日观测时长'}[chartMode];
  legend.replaceChildren(...(time?['摄像头','导入视频']:trend?[metric+'占比']:[metric,shoulders?'肩线倾斜 ≥ 13°':'其他姿势']).map(x=>element('span',x)));
  chart.replaceChildren();
  const totalFor=v=>time?v.liveSeconds+v.fileSeconds:shoulders?v.shoulderSeconds:v.trunkSeconds;
  const empty=!values.some(totalFor);
  chart.classList.toggle('no-readings',empty);
  legend.hidden=empty;
  if(empty){
    const box=element('div',null,'blank-chart');
    box.innerHTML='<svg viewBox="0 0 94 66" aria-hidden="true"><rect x="7" y="5" width="80" height="55" rx="13" fill="#cde5ff"/><rect x="7" y="1" width="80" height="55" rx="13" fill="#fff" stroke="#bedbff" stroke-width="2"/><path fill="none" stroke="#4997ef" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M22 40 37 26 50 34 70 17"/><circle cx="70" cy="17" r="6" fill="#ffac42" stroke="#fff" stroke-width="2"/></svg>';
    box.append(element('strong','这段时间还没有'+(time?'观测记录':'坐姿记录')),
      element('small',time?'开启摄像头或导入视频后，可在这里查看时长。':'有了摄像头记录，就能查看每天的坐姿变化。'));
    chart.append(box);return;
  }
  const max=values.reduce((n,v)=>Math.max(n,v.liveSeconds+v.fileSeconds),1);
  let prev=null;
  const today=dateOffset(0);
  values.forEach((v,i)=>{
    const day=days[i],total=totalFor(v);
    const measured=shoulders?v.shoulderSeconds-v.tiltedSeconds:v.neutralSeconds;
    const ratio=total?measured/total:0;
    const column=element('div',null,'insight-column');
    const track=element('div',null,'insight-track');
    column.title=day+(time?' · 摄像头 '+duration(v.liveSeconds)+' · 导入 '+duration(v.fileSeconds):
      total?' · '+metric+' '+duration(measured)+' / '+duration(total):' · 暂无有效观测');
    column.setAttribute('aria-label',column.title);
    if(trend){
      track.classList.add('trend-track');
      if(total){
        const dot=element('i');
        dot.style.bottom=100*ratio+'%';
        track.append(dot);
        if(prev&&new Date(day)-new Date(prev.day)===86400000){
          const segment=document.createElementNS('http://www.w3.org/2000/svg','svg');
          segment.setAttribute('viewBox','0 0 100 100');
          segment.setAttribute('preserveAspectRatio','none');
          const line=document.createElementNS(segment.namespaceURI,'line');
          for(const [k,val] of Object.entries({x1:0,y1:100-prev.ratio*100,x2:100,y2:100-ratio*100}))line.setAttribute(k,val);
          segment.append(line);track.append(segment);
        }
      }
      prev=total?{day,ratio}:null;
    }else if(total){
      for(const fraction of time?[v.liveSeconds/max,v.fileSeconds/max]:[ratio,1-ratio]){
        const bar=element('i');bar.style.height=100*fraction+'%';track.append(bar);
      }
    }
    column.append(element('small',!total?'—':time?duration(total):Math.round(ratio*100)+'%'),track,
      element('span',day===today?'今天':day.slice(5).replace('-','/')));
    chart.append(column);
  });
  chart.scrollLeft=chart.scrollWidth;
}

function renderAnalytics(records) {
  const today = dateOffset(0);
  const start = dateOffset(range === 'today' ? 0 : range === 'month' ? -29 : -6);
  const rows = records.filter(r => range === 'all' || (r.day >= start && r.day <= today));
  const stats = summarize(rows);
  window.dispatchEvent(new CustomEvent('hv-stats-period',{detail:{stats,start:range==='all'?null:start,end:today}}));
  const live=summarize(records.filter(r=>r.day===today&&r.source==='camera'));
  const shoulders=showShoulders(byId('hvScene')?.value,live);
  const measured=shoulders?live.shoulderSeconds-live.tiltedSeconds:live.neutralSeconds;
  const total=shoulders?live.shoulderSeconds:live.trunkSeconds;
  const percent=total?Math.round(measured/total*100):null;
  byId('ratioLabel').textContent=shoulders?'肩线较平占比':'躯干中性占比';
  byId('neutralPercent').textContent=percent==null?'—':percent+'%';
  byId('neutralRing').style.setProperty('--progress',(percent||0)+'%');
  byId('neutralNote').textContent=percent==null?'暂无记录':duration(measured)+' / '+duration(total);
  const now=new Date();
  const greeting=now.getHours()<12?'上午好':now.getHours()<18?'下午好':'晚上好';
  byId('todayWelcome').textContent=greeting+' · 今日观测';
  byId('dailyAmount').replaceChildren(element('b',Math.floor(live.liveSeconds/60)),element('span',' / '+goal+' 分钟'));
  byId('dailyAmount').title=duration(live.liveSeconds);
  byId('dailyMeter').value=live.liveSeconds/(goal*60);
  byId('dailyHint').textContent=live.liveSeconds>=goal*60?'已完成今天的观测目标':'还需观测 '+duration(goal*60-live.liveSeconds);
  renderChart(rows);
  const metrics = [['坐姿有效观测', duration(stats.postureSeconds)], ['摄像头观测', duration(stats.liveSeconds)],
    ['导入视频', duration(stats.fileSeconds)], ['完成休息', stats.breaks + ' 次']];
  if(stats.headSeconds)metrics.push(['仅头肩入镜',duration(stats.headSeconds)]);
  if(stats.shoulderSeconds)metrics.push(['肩线倾斜 ≥ 13°',duration(stats.tiltedSeconds)]);
  if (stats.workSeconds) metrics.push(['久坐计时',duration(stats.workSeconds)]);
  for (const [target, name] of [['screen','屏幕平均距离'], ['book','书本平均距离']]) {
    const items = rows.filter(r => r.module === 'distance' && r.target === target && r.distanceSeconds > 0 && Number.isFinite(r.distanceSum));
    if (items.length) metrics.push([name, '约 ' + Math.round(items.reduce((sum,r)=>sum+r.distanceSum,0) /
      items.reduce((sum,r)=>sum+r.distanceSeconds,0)) + ' 厘米']);
  }
  byId('analyticsCards').replaceChildren(...metrics.map(([label, value]) => {
    const item = element('div');
    item.append(element('span', label), element('strong', value));
    return item;
  }));
  const unsaved = draftsToSave();
  byId('saveSummary').hidden = !unsaved.length;
  byId('exportRecords').disabled = !records.length;
  table(byId('sessionRecords'), ['时间','内容','来源','时长'], rows.slice(0,30).map(r => [
    dateTime.format(r.startedAt || r.endedAt), labels[r.module], sources[r.source] + (unsaved.includes(r) ? ' · 临时' : ''), duration(r.seconds)
  ]), '这段时间还没有记录。可在视频分析里开启摄像头或导入视频。');
  byId('recordsStatus').textContent = unsaved.length
    ? '临时统计会在更换视频或刷新后清除。保存摘要只保留时间与统计数字。'
    : '显示最近 30 条。暂停、未识别到人体和低置信度时段不计入有效观测。';
}

function draftsToSave() {
  const saved = new Map(savedRows().map(row => [row.id, row.seconds]));
  return draft.filter(row => row.seconds > 0 && row.seconds !== saved.get(row.id));
}

window.addEventListener('hv-progress-request',()=>{
  const rows=allRows();
  if(view==='analytics')renderAnalytics(rows);
  renderRanking(rows);
});
window.addEventListener('hv-preferences',()=>{
  const personal=document.querySelector('[data-pref="breakLength"]');
  restMinutes=Number(personal?.value)||2;
  updateClock();
  render();
});
function renderRanking(records) {
  window.dispatchEvent(new CustomEvent('hv-progress',{detail:records}));
  const today = localDay(Date.now());
  byId('rankingScope').textContent = draftsToSave().some(row => row.source === 'camera')
    ? '含本次临时观测，可在数据分析保存' : '仅本机记录';
  const ranks = dailyRanking(records, goal);
  const current = ranks.find(r => r.day === today) || {liveSeconds:0, breaks:0, score:0};
  const week=new Map(ranks.map(r=>[r.day,r.liveSeconds]));
  byId('weekDays').replaceChildren(...Array.from({length:7},(_,i)=>{
    const day=dateOffset(i-6),seconds=week.get(day)||0;
    const tile=element('div',null,seconds>=300?'lit':'');
    tile.append(element('span',i===6?'今天':day.slice(5).replace('-','/')),element('b',seconds>=300?'✓':'·'),element('small',duration(seconds)));
    return tile;
  }));
  byId('todayScore').textContent = current.score;

  byId('liveAmount').textContent = duration(current.liveSeconds) + ' / ' + goal + ' 分';
  byId('liveGoal').value = current.liveSeconds / (goal * 60);
  byId('todayBrief').textContent=byId('liveAmount').textContent;
  byId('briefMeter').value=byId('liveGoal').value;
  byId('breakAmount').textContent = current.breaks + ' / 4 次';
  byId('breakGoal').value = current.breaks;
  table(byId('rankingList'), ['名次','日期','摄像头观测','休息','进度分'], ranks.slice(0,30).map((r,i) =>
    [i+1, r.day + (r.day === today ? ' · 今天' : ''), duration(r.liveSeconds), r.breaks + ' 次', r.score+' / 100']),
    '完成一次摄像头观测或休息计时，即可上榜。');
}

function render() {
  if(!isReport()&&view!=='sense')return;
  const rows=allRows();
  if(view==='analytics')renderAnalytics(rows);
  renderRanking(rows);
}

for (const button of document.querySelectorAll('[data-range]')) {
  button.onclick = () => {
    range = button.dataset.range;
    for (const option of document.querySelectorAll('[data-range]')) {
      option.setAttribute('aria-pressed', String(option === button));
      option.classList.toggle('active', option === button);
    }
    render();
  };
}

byId('saveSummary').onclick = () => {
  if (saveRows(draftsToSave())) notice('已在本机保存截至此刻的统计摘要。');
  render();
};

byId('goalForm').onsubmit = event => {
  event.preventDefault();
  const dailyGoal = byId('dailyGoal').valueAsNumber;
  if (write(settingsKey, {...read(settingsKey, {}), dailyGoal})) {
    goal = dailyGoal;
    notice('目标已保存，每日进度分已按新目标更新。');
    render();
  }
};

byId('exportRecords').onclick = () => {
  const records = allRows().map(({previousTime, ...row}) => row);
  const payload = {schema:sessionsKey, exportedAt:new Date().toISOString(), records};
  const link = element('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)], {type:'application/json'}));
  link.download = 'HealthVerse-' + localDay(Date.now()) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

// Use the elapsed time, including background-tab time, rather than counting ticks.
let rest = null;
function updateClock() {
  const now = Date.now();
  if (rest?.end && now >= rest.end) {
    const row = {id:rest.id, day:localDay(rest.end), endedAt:rest.end, source:'timer',
      module:'break', seconds:rest.duration / 1000, completed:true};
    rest = null;
    window.dispatchEvent(new CustomEvent('hv-rest',{detail:'restFinish'}));
    byId('restNotice').textContent = saveRows([row]) ? '已完成一次休息，今天的进度已更新。' : '计时结束，记录未保存。';
    render();
  }
  const seconds = rest ? Math.ceil((rest.end ? rest.end - now : rest.remaining) / 1000) : restMinutes * 60;
  const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
  byId('restClock').textContent = time;
  byId('restAction').textContent = !rest ? '开始休息' : rest.end ? '暂停' : '继续休息';
  byId('restCancel').hidden = !rest;
}

byId('restAction').onclick = () => {
  updateClock();
  const now = Date.now();
  if (!rest) {
    const duration = restMinutes * 60000;
    window.dispatchEvent(new CustomEvent('hv-rest',{detail:'restStart'}));
    rest = {id:crypto.randomUUID(), duration, end:now + duration};
  } else if (rest.end) {
    rest.remaining = rest.end - now;
    rest.end = null;
  } else rest.end = now + rest.remaining;
  byId('restNotice').textContent = rest.end ? '请保持本页打开，切换栏目可继续计时。' : '已暂停计时。';
  updateClock();
};
byId('restCancel').onclick = () => {
  rest = null;
  window.dispatchEvent(new CustomEvent('hv-rest',{detail:'restCancel'}));
  byId('restNotice').textContent = '本次提前结束，未计入休息次数。';
  updateClock();
};
window.addEventListener('hv-attempts-cleared', () => {
  rest = null;
  startSession();
  historical.clear();
  archived = [];
  updateClock();
  refresh();
});
settings();
updateClock();
refresh();
let today = dateOffset(0);
setInterval(() => {
  if (rest) updateClock();
  if (today !== dateOffset(0)) {
    today = dateOffset(0);
    render();
  }
}, 1000);
