// Each clip uses the same words as its bubble. The timeline owns the clip position.
export function createLessonVoice(button) {
  const audio = new Audio();
  audio.preload = 'auto';
  let enabled = true, blocked = false, clip, attempt = 0;
  try { enabled = sessionStorage.getItem('hv-demo-sound') !== 'off'; } catch {}
  function label() {
    button.textContent = !enabled || blocked ? '开启讲解声音' : '讲解静音';
    button.setAttribute('aria-label', button.textContent);
  }
  function pause() { attempt++; audio.pause(); }
  function play() {
    if (!enabled || !clip) return;
    const token = ++attempt;
    audio.play().then(() => {
      if (token === attempt) { blocked = false; label(); }
    }).catch(error => {
      if (token === attempt && error.name !== 'AbortError') { blocked = true; label(); }
    });
  }
  function select(id, index, offset = 0) {
    pause();
    try { enabled = sessionStorage.getItem('hv-demo-sound') !== 'off'; } catch {}
    label();
    const next = id+'-'+index;
    if (clip !== next) audio.src = new URL('../audio/demonstration/'+next+'.wav', import.meta.url).href;
    clip = next;
    audio.currentTime = Math.max(0, offset);
  }
  function clear() { pause(); clip = null; }
  button.onclick = () => {
    enabled = blocked || !enabled;
    blocked = false;
    try { sessionStorage.setItem('hv-demo-sound', enabled?'on':'off'); } catch {}
    if (enabled) { if (audio.ended) audio.currentTime=0; play(); } else pause();
    label();
  };
  label();
  return {select, play, pause, clear, setSpeed(value) { audio.playbackRate=value; }};
}
