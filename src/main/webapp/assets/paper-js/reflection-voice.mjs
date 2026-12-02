const clips = new Set(['observe', 'brief', 'sustained-TLF', 'sustained-TLB', 'sustained-TLL', 'sustained-TLR', 'recovery', 'unknown']);
let active = null;

export function stopReflectionVoice() {
  active?.finish('cancelled');
}

export function speakReflection(text, key, options = {}) {
  stopReflectionVoice();
  return new Promise(resolve => {
    const synth = window.speechSynthesis;
    let audio = null;
    let utterance = null;
    let startTimeout;
    let played = false;
    const session = { finish };
    active = session;

    function cancelSpeech() {
      clearTimeout(startTimeout);
      if (!utterance) return;
      utterance.onstart = utterance.onend = utterance.onerror = null;
      utterance = null;
      synth?.cancel();
    }

    function finish(result) {
      if (active !== session) return;
      active = null;
      cancelSpeech();
      if (audio) {
        audio.onended = audio.onerror = null;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      resolve(result);
    }

    function unavailable() {
      if (active !== session) return;
      options.onError?.('讲解音频未能播放。请检查浏览器声音权限，再点击朗读。');
      finish('unavailable');
    }

    function playClip() {
      if (active !== session || played) return;
      played = true;
      cancelSpeech();
      const clip = clips.has(key) ? key : 'unknown';
      try {
        audio = new Audio(new URL('../audio/reflection/' + clip + '.wav', import.meta.url).href);
        audio.onended = () => finish('ended');
        audio.onerror = unavailable;
        options.onFallback?.('正在播放此类动作的本机预录讲解。');
        audio.play().catch(unavailable);
      } catch { unavailable(); }
    }

    try {
      const chinese = (synth?.getVoices() || []).filter(v => /^(zh|cmn)(-|_|$)/i.test(v.lang));
      const voice = chinese.find(v => v.localService && /CN|Hans/i.test(v.lang))
        || chinese.find(v => v.localService);
      if (!voice || !text?.trim() || !window.SpeechSynthesisUtterance) {
        playClip();
        return;
      }
      utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = .95;
      utterance.onstart = () => clearTimeout(startTimeout);
      utterance.onend = () => finish('ended');
      utterance.onerror = playClip;
      startTimeout = setTimeout(playClip, 2200);
      synth.speak(utterance);
    } catch { playClip(); }
  });
}
