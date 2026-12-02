import {focusScene,disposeSceneFocus} from './scene-focus.mjs?v=rollback63';
import {sampleIndexAt} from './reflection-time-axis.mjs?v=sourcegap1';
import {attachFairySpeech} from './fairy-speech.mjs?v=rollback63';

function bodyPoint(frame,region){
  if(!frame || frame.coverageGap || frame.subjectVisible===false)return null;
  const ids=({trunk:[11,12],leftKnee:[25],rightKnee:[26],knees:[25,26]})[region];
  if(!ids)return null;
  const points=ids.map(i=>frame.landmarks?.[i]);
  if(!points.every(p=>p?.visibility>=.7 && p.x>0&&p.x<1&&p.y>0&&p.y<1))return null;
  return {x:points.reduce((s,p)=>s+p.x,0)/points.length,y:points.reduce((s,p)=>s+p.y,0)/points.length};
}
function annotation(frame,time){
  if(!frame || time-frame.t>.23 || time<frame.t-.002)return null;
  const issue=frame.feedbackIssues?.find(x=>x.region===frame.highlightRegion && x.title===frame.readingCue?.title);
  if(!issue)return null;
  const point=bodyPoint(frame,issue.region);
  return point?{...point,title:issue.title,detail:issue.detail,region:issue.region}:null;
}

export function originalPlayer(host,source,frames,onTime=()=>{},onPause=()=>{},onPractice=null,{teaching=false}={}){
  const video=document.createElement('video'),dot=document.createElement('span'),status=document.createElement('p');
  const line=document.createElement('span'),box=document.createElement('aside');
  const ring=document.createElement('span');ring.className='ref-issue-ring';ring.hidden=true;ring.setAttribute('aria-label','当前观察部位');
  const title=document.createElement('strong'),detail=document.createElement('p'),pause=document.createElement('button'),stamp=document.createElement('small');
  line.className='ref-cue-line';box.className='ref-video-cue';
  pause.type='button';pause.textContent='暂停细看';pause.onclick=()=>video.pause();
  box.append(stamp,title,detail,pause);
  if (onPractice) {
    const practice=document.createElement('button');
    practice.type='button';practice.textContent='试着调整';practice.dataset.practice='true';
    practice.onclick=()=>{
      const time=video.currentTime+offset,cue=teaching?teachingCue:explanations[sampleIndexAt(frames,time)];
      if(!cue)return;
      video.pause();
      onPractice(cue,{time:teaching?cue.start:time,speed:video.playbackRate});
    };
    box.append(practice);
  }
  host.replaceChildren(video,line,dot,ring,box,status);host.classList.add('ref-original');
  let fairy=null,embeddedCard=null,cardHome=null,cardNext=null,dismissed=false;
  if(!teaching){const bubble=document.createElement('div');bubble.append(...box.childNodes);box.append(bubble);
   fairy=attachFairySpeech(box,bubble,{page:host.closest('.view'),key:'reflection',text:()=>title.textContent+'。'+detail.textContent});box.classList.add('fairy-video-cue');}
  video.playsInline=true;video.preload='auto';video.setAttribute('aria-label','原视频');
  dot.className='ref-joint-dot';dot.hidden=true;status.className='ref-media-status';
  const offset=source?.offset||0,url=source?.blob?URL.createObjectURL(source.blob):source?.url;
  // A confirmed explanation persists until another confirmed explanation starts.
  // Precompute by source time so seeking backwards restores the correct explanation.
  let latest=null,anchor=null;
  const anchors=[];
  const explanations=frames.map((frame,i)=>{
    const point=annotation(frame,frame.t);
    if(point && point.title!==latest?.title){
      latest={...point,start:frame.t};anchor={x:point.x,y:point.y,observedAt:frame.t};
    }
    const position=latest && bodyPoint(frame,latest.region);
    if(position){
      const dt=Math.max(0,frame.t-(frames[i-1]?.t??frame.t));
      const alpha=1-Math.exp(-dt/.08);
      anchor={x:anchor.x+(position.x-anchor.x)*alpha,y:anchor.y+(position.y-anchor.y)*alpha,observedAt:frame.t};
    }
    anchors.push(anchor);
    return latest;
  });
  let stopped=false,callback=null,raf=null,pendingSeek=null,side=null,teachingCue=null,teachingAnchor=null,lastPaintedCue=null;
  function hideCue(){focusScene(host,null,false);dot.hidden=true;line.hidden=true;ring.hidden=true;box.hidden=true;}
  hideCue();
  function paint(time){
    const w=video.videoWidth,h=video.videoHeight,index=sampleIndexAt(frames,time);
    const cue=teaching?teachingCue:time>=frames[0]?.t?explanations[index]:null;
    if(!cue||dismissed){hideCue();return;}
    box.hidden=false;
    if(cue!==lastPaintedCue){title.textContent=cue.title;detail.textContent=cue.detail;lastPaintedCue=cue;fairy?.update('reflection');}
    stamp.textContent=cue.start.toFixed(1)+' 秒的观察';
    if(side===null)side=cue.x<.5?'right':'left';
    let bx=side==='right'?host.clientWidth-box.offsetWidth-12:12;
    let by=12;
    box.style.left=bx+'px';box.style.top=by+'px';
    if(teaching){const p=bodyPoint(frames[index],cue.region);if(p)teachingAnchor={...p,observedAt:frames[index].t};}
    let point=teaching?teachingAnchor:anchors[index];
    if(!w || !h || !point){dot.hidden=true;line.hidden=true;ring.hidden=true;return;}
    const next=anchors[index+1],nextFrame=frames[index+1];
    if(!teaching && next && nextFrame && explanations[index+1]===cue && next.observedAt>point.observedAt &&
      nextFrame.t-frames[index].t<.23 && point.observedAt===frames[index].t){
      const fraction=Math.max(0,Math.min(1,(time-frames[index].t)/(nextFrame.t-frames[index].t)));
      point={...point,x:point.x+(next.x-point.x)*fraction,y:point.y+(next.y-point.y)*fraction};
    }
    dot.hidden=false;line.hidden=false;
    const scale=Math.min(host.clientWidth/w,host.clientHeight/h);
    const px=(host.clientWidth-w*scale)/2+point.x*w*scale;
    const py=(host.clientHeight-h*scale)/2+point.y*h*scale;
    const ids=cue.region==='trunk'?[11,12,23,24]:cue.region==='leftKnee'?[25]:cue.region==='rightKnee'?[26]:[25,26];
    const points=ids.map(i=>frames[index]?.landmarks?.[i]).filter(p=>p&&p.visibility>=.7);
    let rx=40,ry=46,cx=px,cy=py;
    if(points.length>1){const xs=points.map(p=>(host.clientWidth-w*scale)/2+p.x*w*scale),ys=points.map(p=>(host.clientHeight-h*scale)/2+p.y*h*scale);cx=(Math.min(...xs)+Math.max(...xs))/2;cy=(Math.min(...ys)+Math.max(...ys))/2;rx=Math.max(30,(Math.max(...xs)-Math.min(...xs))/2+12);ry=Math.max(34,(Math.max(...ys)-Math.min(...ys))/2+12);}
    ring.hidden=false;Object.assign(ring.style,{left:(cx-rx)+'px',top:(cy-ry)+'px',width:rx*2+'px',height:ry*2+'px'});ring.title=cue.title;focusScene(host,ring,video.paused);
    const bw=box.offsetWidth,bh=box.offsetHeight,exclusion={x:cx-rx-16,y:cy-ry-16,w:rx*2+32,h:ry*2+32};
    const candidates=[[12,12],[host.clientWidth-bw-12,12],[12,host.clientHeight-bh-12],[host.clientWidth-bw-12,host.clientHeight-bh-12]];
    const overlap=([x,y])=>Math.max(0,Math.min(x+bw,exclusion.x+exclusion.w)-Math.max(x,exclusion.x))*Math.max(0,Math.min(y+bh,exclusion.y+exclusion.h)-Math.max(y,exclusion.y));
    const best=candidates.sort((a,b)=>overlap(a)-overlap(b))[0];bx=Math.max(12,best[0]);by=Math.max(12,best[1]);box.style.left=bx+'px';box.style.top=by+'px';box.dataset.overlap=String(Math.round(overlap([bx,by])));
    dot.style.left=px+'px';dot.style.top=py+'px';
    const held=time-point.observedAt>.35;
    dot.title=held?'最近可见位置 · '+point.observedAt.toFixed(1)+' 秒':cue.title;
    dot.setAttribute('aria-label',dot.title);
    stamp.textContent=cue.start.toFixed(1)+' 秒的观察'+(!teaching&&held?' · 标记保留在最近可见位置':'');
    const ex=px<bx+box.offsetWidth/2?bx:bx+box.offsetWidth;
    const ey=Math.max(by+12,Math.min(by+box.offsetHeight-12,py));
    line.style.left=px+'px';line.style.top=py+'px';
    line.style.width=Math.hypot(ex-px,ey-py)+'px';
    line.style.transform='rotate('+Math.atan2(ey-py,ex-px)+'rad)';
  }
  function update(time){if(!stopped){const displayed=video.paused?video.currentTime+offset:time;paint(displayed);onTime(displayed);}}
  function listen(){
    if(stopped||video.paused||callback!==null||raf!==null)return;
    if(video.requestVideoFrameCallback)callback=video.requestVideoFrameCallback((_,meta)=>{callback=null;update(meta.mediaTime+offset);listen();});
    else raf=requestAnimationFrame(()=>{raf=null;update(video.currentTime+offset);listen();});
  }
  const resized=new ResizeObserver(()=>paint(video.currentTime+offset));resized.observe(host);resized.observe(box);
  video.onloadedmetadata=()=>{if(pendingSeek!==null)video.currentTime=pendingSeek;};
  video.onloadeddata=video.onseeked=()=>update(video.currentTime+offset);
  video.onseeking=()=>paint(video.currentTime+offset);
  video.onplaying=listen;
  video.onended=()=>{update(video.currentTime+offset);onPause();};
  video.onpause=()=>{if(!stopped)onPause();};
  video.onerror=()=>{if(stopped)return;hideCue();status.hidden=false;status.textContent='浏览器无法解码这段原片，可重新导入可播放的视频。';onPause();};
  if(url){status.hidden=true;video.src=url;}else{
    video.hidden=true;status.textContent='这条历史记录只保留了分析结果。请从下方重新导入原视频以查看标注。';
  }
  return {available:!!url,setTeachingCard(card){embeddedCard=card;cardHome=card.parentNode;cardNext=card.nextSibling;box.replaceChildren(card);box.classList.add('ref-embedded-teacher');},dismissTeaching(){dismissed=true;hideCue();},setTeachingCue(cue){teachingCue=cue;dismissed=false;teachingAnchor=null;side=null;paint(video.currentTime+offset);},pause:()=>video.pause(),get playing(){return !video.paused;},
    async play(speed){if(!url)return;video.playbackRate=speed;await video.play();listen();},
    speed(value){video.playbackRate=value;},
    seek(time){if(!url)return;pendingSeek=Math.max(0,time-offset);if(video.readyState)video.currentTime=pendingSeek;paint(time);},
    dispose(){stopped=true;disposeSceneFocus(host);fairy?.dispose();if(embeddedCard&&cardHome)cardHome.insertBefore(embeddedCard,cardNext?.parentNode===cardHome?cardNext:null);resized.disconnect();if(callback!==null)video.cancelVideoFrameCallback(callback);if(raf!==null)cancelAnimationFrame(raf);
      video.onpause=video.onended=video.onloadeddata=video.onseeked=video.onerror=video.onplaying=video.onloadedmetadata=null;
      video.pause();video.removeAttribute('src');video.load();if(source?.blob)URL.revokeObjectURL(url);video.remove();dot.remove();ring.remove();line.remove();box.remove();status.remove();}
  };
}
