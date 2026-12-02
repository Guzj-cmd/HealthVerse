"""Loopback-only, exact-text synthetic child narration. Cache/model stay on D:."""
import os, json, hashlib, threading, time, re
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

ROOT=Path(__file__).resolve().parents[2]
CACHE=Path('D:/CodexData/HealthVerse/fairy-voice-cache');CACHE.mkdir(parents=True,exist_ok=True)
os.environ['HF_HOME']='D:/CodexData/HealthVerse/hf-cache'
os.environ['TEMP']=os.environ['TMP']=str(CACHE)
os.environ['HF_HUB_OFFLINE']='1'
jobs={};condition=threading.Condition();ready=False;model_error=None

def worker():
 global ready,model_error
 try:
  import torch, soundfile as sf
  from qwen_tts import Qwen3TTSModel
  torch.set_num_threads(4);torch.set_num_interop_threads(1)
  model=Qwen3TTSModel.from_pretrained('D:/CodexData/HealthVerse/runtime-models/qwen3-tts-0.6b',device_map='cpu',dtype=torch.float32,attn_implementation='sdpa')
  prompt=model.create_voice_clone_prompt(ref_audio=str(ROOT/'src/main/webapp/assets/audio/fairy/welcome.wav'),ref_text='你好呀，我是蓝蓝！我们一起慢慢学习。',x_vector_only_mode=False)
  ready=True;print('READY exact-text child narration',flush=True)
 except Exception as e:
  model_error=str(e);print('MODEL ERROR',str(e),flush=True);return
 while True:
  with condition:
   pending=[j for j in jobs.values() if j['state']=='queued']
   if not pending:condition.wait(2);continue
   job=min(pending,key=lambda j:(j['priority'],j['created']));job['state']='generating'
  try:
   started=time.monotonic();print('GENERATE',job['id'],len(job['text']),flush=True)
   with torch.inference_mode():
    wavs,sr=model.generate_voice_clone(text=job['text'],language='Chinese',voice_clone_prompt=prompt,max_new_tokens=1800)
   tmp=CACHE/(job['id']+'.tmp.wav');sf.write(str(tmp),wavs[0],sr);tmp.replace(CACHE/(job['id']+'.wav'))
   (CACHE/(job['id']+'.json')).write_text(json.dumps({'text':job['text'],'duration':len(wavs[0])/sr,'engine':'Qwen3-TTS 0.6B CPU','syntheticChild':True},ensure_ascii=False),encoding='utf-8')
   job['state']='ready';print('DONE',job['id'],round(time.monotonic()-started),flush=True)
  except Exception as e:job['state']='error';job['error']='童声生成未完成，请重试。';print('ERROR',str(e),flush=True)

class Handler(BaseHTTPRequestHandler):
 def reply(self,value,status=200):
  data=json.dumps(value,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def do_POST(self):
  if urlparse(self.path).path!='/jobs':return self.reply({'error':'not found'},404)
  try:
   size=int(self.headers.get('Content-Length','0'))
   if not 0<size<=10000:return self.reply({'error':'invalid request'},400)
   payload=json.loads(self.rfile.read(size));text=payload.get('text','')
   if not isinstance(text,str) or not text.strip() or len(text)>600:return self.reply({'error':'text must contain 1–600 characters'},400)
   text=text.strip();key=hashlib.sha256(text.encode()).hexdigest()
   if model_error:return self.reply({'state':'error','error':'本机童声模型尚未就绪'},503)
   with condition:
    if key not in jobs:
     if len([j for j in jobs.values() if j['state'] in ('queued','generating')])>=100:return self.reply({'error':'queue full'},429)
     jobs[key]={'id':key,'text':text,'state':'ready' if (CACHE/(key+'.wav')).exists() else 'queued','priority':10 if payload.get('prefetch') else 0,'created':time.monotonic()}
    elif jobs[key]['state']=='error':jobs[key]['state']='queued'
    if not payload.get('prefetch'):jobs[key]['priority']=0
    condition.notify()
   return self.reply({'id':key,'state':jobs[key]['state']})
  except Exception:return self.reply({'error':'invalid JSON'},400)
 def do_GET(self):
  u=urlparse(self.path)
  if u.path=='/health':return self.reply({'ready':ready,'engine':'Qwen3-TTS 0.6B CPU'})
  key=parse_qs(u.query).get('id',[''])[0]
  if not re.fullmatch('[0-9a-f]{64}',key):return self.reply({'error':'invalid id'},400)
  if u.path=='/audio':
   file=CACHE/(key+'.wav')
   if not file.exists():return self.reply({'error':'not ready'},404)
   data=file.read_bytes();self.send_response(200);self.send_header('Content-Type','audio/wav');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
  if u.path=='/jobs':
   job=jobs.get(key);state='ready' if (CACHE/(key+'.wav')).exists() else job['state'] if job else 'missing'
   return self.reply({'id':key,'state':state})
  self.reply({'error':'not found'},404)

if __name__=='__main__':
 threading.Thread(target=worker,daemon=True).start()
 ThreadingHTTPServer(('127.0.0.1',8796),Handler).serve_forever()
