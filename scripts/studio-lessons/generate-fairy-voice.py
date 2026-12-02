"""Generate authored lesson clips with a wholly synthetic Qwen child persona.

No real person's recording or user video is sent. All caches go to D:.
"""
import os, sys, re, json, shutil, hashlib
from pathlib import Path

cache = Path('D:/CodexData/HealthVerse/temp-artifacts/demo52/voice')
cache.mkdir(parents=True, exist_ok=True)
os.environ['TEMP'] = os.environ['TMP'] = os.environ['TMPDIR'] = str(cache)
os.environ['HF_HOME'] = 'D:/CodexData/HealthVerse/hf-cache'
local = '--local' in sys.argv
if not local:
    sys.path.insert(0, 'D:/CodexData/HealthVerse/voice-tools')
    from gradio_client import Client, handle_file

project = Path(__file__).resolve().parents[2]
web = project / 'src/main/webapp'
out = web / 'assets/audio/fairy'
out.mkdir(parents=True, exist_ok=True)
known=json.loads((out/'manifest.json').read_text(encoding='utf-8')).get('clips',{}) if (out/'manifest.json').exists() else {}
def filename(i,text):return known.get(text,'lesson-'+hashlib.sha256(text.encode()).hexdigest()[:12]+'.wav')
reference = cache / 'synthetic-child-reference.wav'
if not reference.exists():
    source = out / 'welcome.wav'
    shutil.copyfile(source, reference)
ref_text = '你好呀，我是蓝蓝！我们一起慢慢学习。'
source = (web / 'assets/js/posture-demonstration.mjs').read_text(encoding='utf-8')
scripts = re.findall(r"say:'([^']+)'", source)
shared = (web / 'assets/js/fairy-speech.mjs').read_text(encoding='utf-8')
prompt_block = shared.split('export const fairyPrompts={',1)[1].split('};',1)[0]
scripts.extend(re.findall(r"\w+:'([^']+)'", prompt_block))
scripts.append(ref_text)
scripts = list(dict.fromkeys(scripts))
if local:
    import torch, soundfile as sf
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(4)
    torch.set_num_interop_threads(1)
    torch.manual_seed(53)
    print('Loading local child narration model',flush=True)
    model = Qwen3TTSModel.from_pretrained('D:/CodexData/HealthVerse/runtime-models/qwen3-tts-0.6b',device_map='cpu',dtype=torch.float32,attn_implementation='sdpa')
    prompt = model.create_voice_clone_prompt(ref_audio=str(reference),ref_text=ref_text,x_vector_only_mode=False)
    print('Local synthetic voice prompt ready',flush=True)
else:
    client = Client('Qwen/Qwen3-TTS', verbose=False, download_files=str(cache))
manifest = {'engine':'Qwen3-TTS-12Hz-'+('0.6B-Base CPU' if local else '1.7B-Base'), 'persona':'Synthetic child voice created with Qwen VoiceDesign; no real child cloned', 'clips':dict(known)}
if local and '--batch' in sys.argv:
    import time
    pending=[(i,t) for i,t in enumerate(scripts) if t!=ref_text and not (out/filename(i,t)).exists()]
    for offset in range(0,len(pending),3):
        group=pending[offset:offset+3]
        started=time.monotonic()
        print('Generating batch',[i for i,t in group],flush=True)
        with torch.inference_mode():
            wavs,sr=model.generate_voice_clone(text=[t for i,t in group],language=['Chinese']*len(group),voice_clone_prompt=prompt,max_new_tokens=800)
        for (i,t),wav in zip(group,wavs):
            sf.write(str(out/filename(i,t)),wav,sr)
        print('Batch seconds',round(time.monotonic()-started),flush=True)
for i, text in enumerate(scripts):
    name = filename(i,text)
    dest = out / name
    if not dest.exists():
        if text == ref_text:
            shutil.copyfile(reference, dest)
        elif local:
            import time
            started=time.monotonic()
            print('Generating',name,flush=True)
            with torch.inference_mode():
                wavs,sr=model.generate_voice_clone(text=text,language='Chinese',voice_clone_prompt=prompt,max_new_tokens=800)
            sf.write(str(dest),wavs[0],sr)
            print('Seconds',round(time.monotonic()-started),flush=True)
        else:
            result, status = client.predict(ref_audio=handle_file(str(reference)), ref_text=ref_text,
                target_text=text, language='Chinese', use_xvector_only=False, model_size='1.7B',
                api_name='/generate_voice_clone')
            if not result: raise RuntimeError(status)
            shutil.copyfile(result, dest)
    manifest['clips'][text] = name
    (out / 'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    print('READY', name, flush=True)
print('COMPLETE',len(manifest['clips']),flush=True)
