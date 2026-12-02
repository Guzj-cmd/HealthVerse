import {activities, getActivity} from './activity-scenes.mjs';
import {currentContext, chooseContext} from './context-scenes.mjs?v=scenes91';
import {playRoomEntrance} from './scene-entrance.mjs?v=single92';

const names = {studio:'坐姿练习', judgment:'判断挑战', demonstration:'标准动作示范', firstperson:'第一人称体验'};
const embedded = document.body.dataset.firstPerson === 'true';
let selected = 'writing';
try { selected = getActivity(sessionStorage.getItem('hv-activity')).id; } catch {}
const childWindow = () => document.querySelector('#firstPersonStage iframe')?.contentWindow;

function sendSelection() {
  childWindow()?.postMessage({type:'hv-context-selection', id:selected}, location.origin);
}
function selectActivity(id, fromParent = false) {
  if (!activities.some(a => a.id === id) || selected === id) return;
  selected = id;
  try { sessionStorage.setItem('hv-activity', id); } catch {}
  for (const kind of embedded ? ['firstperson'] : Object.keys(names)) chooseContext(kind, id);
  window.dispatchEvent(new CustomEvent('hv-activity-change', {detail:{activity:id}}));
  if (embedded && !fromParent) parent.postMessage({type:'hv-user-activity', id}, location.origin);
  if (!embedded) sendSelection();
}
window.HVPostureContext = Object.freeze({currentActivity:() => selected, selectActivity});
for (const kind of embedded ? ['firstperson'] : Object.keys(names)) {
  if (currentContext(kind).id !== selected) chooseContext(kind, selected);
}
window.addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  if (embedded && e.source === parent && e.data?.type === 'hv-context-selection') selectActivity(e.data.id, true);
  if (!embedded && e.source === childWindow()) {
    if (e.data?.type === 'hv-first-person-ready' || e.data?.type === 'hv-request-activity') sendSelection();
    if (e.data?.type === 'hv-user-activity') selectActivity(e.data.id);
  }
});

function selector() {
  const label = document.createElement('label');
  label.className = 'activity-choice';
  label.append('活动场景');
  const select = document.createElement('select');
  select.dataset.activityChoice = '';
  for (const a of activities) select.add(new Option(a.name, a.id));
  select.value = selected;
  select.onchange = () => selectActivity(select.value);
  label.append(select);
  return label;
}

function installSceneNavigation() {
  let active, opening, observer;
  const slots = [];
  function sync() {
    const activity = getActivity(selected);
    for (const s of document.querySelectorAll('[data-activity-choice]')) s.value = selected;
    for (const {recommended, avoid} of slots) {
      recommended.textContent = activity.recommended;
      avoid.textContent = activity.avoid;
    }
  }
  function showIntro(stage, kind, page) {
    opening?.();
    opening = playRoomEntrance(stage, kind, currentContext(kind), () => { opening = null; page.scrollTop = 0; });
    const header = stage.querySelector('.room-journey:not(.context-cinema-leaving) .journey-header');
    header?.insertBefore(selector(), header.lastElementChild);
  }
  window.addEventListener('hv-activity-change', () => {
    sync();
    if (!opening) return;
    const layer = document.querySelector('.room-journey:not(.context-cinema-leaving)');
    const page = layer?.closest('[data-screen]');
    if (page) showIntro(layer.parentElement, page.dataset.screen, page);
  });
  function leave() {
    opening?.(); opening = null;
    observer?.disconnect();
    document.body.classList.remove('context-immersed');
    const page = active;
    active?.classList.remove('context-fullscreen','context-tools-open');
    active?.querySelector('.context-toolbar')?.remove();
    active = null;
    if (page && document.fullscreenElement === page) {
      document.exitFullscreen().catch(() => {});
    }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && active) leave(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && active) leave(); });
  for (const [kind, name] of Object.entries(names)) {
    const page = document.querySelector('[data-screen="'+kind+'"]');
    const nav = document.querySelector('[data-view="'+kind+'"]');
    if (!page || !nav) continue;
    const strip = document.createElement('section');
    strip.className = 'activity-strip';
    strip.setAttribute('aria-label', name+'场景');
    const recommended = document.createElement('p'), avoid = document.createElement('p');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '本场景坐姿参考';
    details.append(summary,recommended,avoid);
    strip.append(selector(),details);
    page.querySelector('.screen-head').after(strip);
    slots.push({recommended,avoid});
    nav.addEventListener('click', () => {
      opening?.(); opening = null; observer?.disconnect();
      active?.classList.remove('context-fullscreen'); active?.querySelector('.context-toolbar')?.remove(); active = null;
      const stage = kind === 'firstperson' ? document.getElementById('firstPersonStage') : page;
      if (kind === 'firstperson') {
        document.body.classList.remove('context-immersed'); sendSelection();
      } else {
        active = page; document.body.classList.add('context-immersed'); page.classList.remove('context-tools-open');
        page.classList.add('context-fullscreen');
        const bar = document.createElement('header');
        bar.className = 'context-toolbar';
        bar.innerHTML = '<span>'+name+'<small class="context-task"></small></span><div><button type="button" data-context-tools aria-expanded="false"></button><button type="button" data-context-exit>退出 ×</button></div>';
        bar.lastElementChild.prepend(selector());
        const tools = bar.querySelector('[data-context-tools]');
        tools.textContent = kind === 'judgment' ? '查看题目 / 作答' : kind === 'demonstration' ? '选择活动 / 播放' : '调整工具';
        tools.onclick = () => tools.setAttribute('aria-expanded',String(page.classList.toggle('context-tools-open')));
        bar.querySelector('[data-context-exit]').onclick = leave;
        page.prepend(bar);
        const caption = bar.querySelector('.context-task');
        function updateTask() {
          const title = page.querySelector(kind === 'studio' ? '#lessonTitle' : kind === 'demonstration' ? '#demoTaskTitle' : '.jq-sheet h3')?.textContent || '';
          const steps = kind === 'studio' ? page.querySelector('#lessonSteps')?.textContent || '' : '';
          const text = [title,steps].filter(Boolean).join(' · ');
          if (caption.textContent !== text) caption.textContent = text;
        }
        updateTask();
        observer = new MutationObserver(updateTask);
        observer.observe(page,{childList:true, subtree:true, characterData:true});
        if (document.fullscreenElement !== page) {
          page.requestFullscreen?.().then(() => {
            if (active !== page && document.fullscreenElement === page) document.exitFullscreen().catch(() => {});
          }).catch(() => {});
        }
      }
      showIntro(stage,kind,page);
    });
    // The navigation transition may activate the page after its fullscreen request.
    new MutationObserver(changes => {
      const wasActive = changes.some(change => change.oldValue?.split(/\s+/).includes('active'));
      if (wasActive && active === page && !page.classList.contains('active')) leave();
    }).observe(page,{attributes:true,attributeFilter:['class'],attributeOldValue:true});
  }
  sync();
}
if (embedded) parent.postMessage({type:'hv-request-activity'},location.origin);
else installSceneNavigation();

