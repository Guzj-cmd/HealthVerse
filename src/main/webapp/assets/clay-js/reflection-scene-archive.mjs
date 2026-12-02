// Local video job ownership is persisted in the IndexedDB session itself.
// The example is a published, read-only recording and never owns a user session.
export function createSceneArchive(store,archiveFile,exampleUrl){
  const active=new Map();
  function valid(id){
    if(typeof id!=='string'||!id.trim()||id.length>200)throw Error('缺少有效的视频任务编号。');
    return id;
  }
  function locked(id,work){
    return navigator.locks ? navigator.locks.request('healthverse-reflection-job:'+id,work) : work();
  }
  const owned=async id=>(await store.list()).filter(r=>r.denseJobId===id);
  function subscribe(entry,signal,onProgress){
    const listener={onProgress};entry.listeners.add(listener);
    return new Promise((resolve,reject)=>{
      function release(){
        signal?.removeEventListener('abort',cancel);
        entry.listeners.delete(listener);
      }
      function cancel(){
        release();
        if(!entry.listeners.size)entry.controller.abort();
        reject(signal.reason||new DOMException('已取消','AbortError'));
      }
      signal?.addEventListener('abort',cancel,{once:true});
      if(signal?.aborted){cancel();return;}
      entry.done.then(value=>{release();resolve(structuredClone(value));},error=>{release();reject(error);});
    });
  }
  async function forJob(jobId,file,{example=false,signal,onProgress}={}){
    const id=valid(jobId);signal?.throwIfAborted();
    if(example){
      const response=await fetch(exampleUrl,{signal});
      if(!response.ok)throw Error('书桌示例的逐帧记录无法读取。');
      const frames=await response.json();onProgress?.(100);return frames;
    }
    let entry=active.get(id);
    if(entry?.controller.signal.aborted){
      await entry.done.catch(()=>{});
      signal?.throwIfAborted();
      return forJob(id,file,{signal,onProgress});
    }
    if(!entry){
      entry={controller:new AbortController(),listeners:new Set()};
      active.set(id,entry);
      const notify=pct=>{for(const l of entry.listeners)l.onProgress?.(pct);};
      entry.done=Promise.resolve().then(()=>locked(id,async()=>{
        entry.controller.signal.throwIfAborted();
        const records=await owned(id);
        for(const meta of records){
          if(meta.complete){
            const frames=await store.frames(meta.id);
            if(frames.length && frames.length===meta.frameCount){notify(100);return frames;}
          }
          await store.remove(meta.id);
        }
        if(!(file instanceof Blob))throw Error('这个任务还没有本机动作记录，请重新选择它的原视频。');
        const sessionId=await archiveFile(file,entry.controller,notify,id);
        entry.controller.signal.throwIfAborted();
        return store.frames(sessionId);
      })).finally(()=>{if(active.get(id)===entry)active.delete(id);});
    }
    return subscribe(entry,signal,onProgress);
  }
  async function removeJob(jobId){
    const id=valid(jobId),entry=active.get(id);
    if(entry){entry.controller.abort();await entry.done.catch(()=>{});}
    await locked(id,async()=>{for(const meta of await owned(id))await store.remove(meta.id);});
  }
  return {forJob,removeJob};
}
