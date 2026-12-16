// Calibration only lives for the current video source. No images are persisted.
export function eyeSpan(points,w,h){
  const [n,a,b]=[0,2,5].map(i=>points[i]);
  if(![a,b,n].every(p=>p&&(p.visibility??1)>.55&&p.x>0&&p.x<1&&p.y>0&&p.y<1))return null;
  const span=Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);
  if(span<22||Math.abs(n.x-(a.x+b.x)/2)*w>span*.34)return null;
  return span;
}
const gap=(u,v,w,h)=>Math.hypot((u[0]-v[0])*w,(u[1]-v[1])*h);
export function estimate(ref,frame){
  const {w,h,eyes,span}=frame;
  if(!ref||!eyes||w!==ref.w||h!==ref.h)return null;
  const ratio=ref.mode==='front'?(span?ref.span/span:NaN):gap(eyes,ref.point,w,h)/ref.pixels;
  if(!Number.isFinite(ratio)||ratio<.45||ratio>1.8)return null;
  return {cm:Math.round(ref.cm*ratio),ratio};
}
export function distanceControl(video){
  let ref,frame;
  const $=id=>document.getElementById(id);
  const dialog=$('hvMeasure');
  function reset(){
    ref=frame=null;
    if(dialog.open)dialog.close();
    $('hvRange').textContent='校准视距';
  }
  window.addEventListener('hv-summary-start',reset);
  window.addEventListener('hv-vision-state',e=>{if(e.detail.stopped)reset()});
  dialog.onclose=()=>{dialog.replaceChildren()};
  $('hvRange').onclick=()=>{
    if(!frame?.eyes||video.readyState<2||Math.abs(video.currentTime-frame.time)>.65){
      $('hvRange').textContent='请先让眼睛入镜';return;
    }
    const sample=frame;
    if(sample.headOnly&&!sample.span){
      $('hvRange').textContent='请正对摄像头，让双眼清晰入镜';return;
    }
    dialog.innerHTML=`<div class="hvLine"><h2>校准眼睛到目标的距离</h2><button id="hvCancel">取消</button></div>
    <p>仅适用于固定机位。正拍使用屏幕上方的摄像头，侧拍时眼睛和目标应在同一侧平面。转头、移动物体或变焦会影响估算。</p>
    <select aria-label="测量目标" id="hvTarget"><option value="front">正拍 · 屏幕上方摄像头</option><option value="book">侧拍 · 书本</option><option value="screen">侧拍 · 电脑屏幕</option></select>
    <canvas id="hvPhoto" aria-label="点击书页或屏幕上的注视点"></canvas><p id="hvMeasureTip" role="status"></p>
    <label>此刻实测距离 <input type="number" min="10" max="250" step="1" id="hvLength" placeholder="厘米"> 厘米</label>
    <div class="hvActions"><button id="hvUnset">清除校准</button><button class="hvPrimary" id="hvSet">确认距离</button></div>`;
    dialog.showModal();
    const c=$('hvPhoto'),pick=$('hvTarget'),tip=$('hvMeasureTip'),x=c.getContext('2d');
    if(sample.headOnly){
      pick.hidden=true;
      dialog.querySelector('p').textContent='笔记本正拍时，无需拍到屏幕。请用尺子量出此刻眼睛到屏幕的距离。移动摄像头或调整变焦后请重新校准。';
    }
    const original=document.createElement('canvas');
    original.width=c.width=sample.w;original.height=c.height=sample.h;
    original.getContext('2d').drawImage(video,0,0);
    let point;
    pick.value=sample.headOnly?'front':ref?.mode||(sample.span?'front':'book');
    function draw(){
      x.drawImage(original,0,0);
      x.lineWidth=c.width*.005;x.strokeStyle='#ffb438';x.fillStyle='#00d6ff';
      const [a,b]=sample.eyes;
      x.beginPath();x.arc(a*c.width,b*c.height,c.width*.012,0,2*Math.PI);x.fill();
      if(point){
        x.beginPath();x.moveTo(a*c.width,b*c.height);x.lineTo(point[0]*c.width,point[1]*c.height);x.stroke();
        x.beginPath();x.arc(point[0]*c.width,point[1]*c.height,c.width*.012,0,2*Math.PI);x.fill();
      }
      const front=pick.value==='front';
      $('hvSet').disabled=front?!sample.span:!point;
      tip.textContent=front?(sample.span?'请填写眼睛到屏幕的实测距离。':'请正对镜头，让双眼清晰入镜后重试。'):
        point?'填入眼睛到标记点的实测距离。目标移动后请重新标记。':'点击上图中你正在看的'+(pick.value==='book'?'书页':'屏幕')+'位置。';
    }
    pick.onchange=()=>{point=null;draw()};
    c.onclick=e=>{
      if(pick.value==='front')return;
      const r=c.getBoundingClientRect();
      point=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
      if(gap(sample.eyes,point,c.width,c.height)<50)point=null;
      draw();
    };
    $('hvSet').onclick=()=>{
      const cm=$('hvLength').valueAsNumber;
      if(!Number.isFinite(cm)||!$('hvLength').checkValidity()){tip.textContent='请输入 10 到 250 之间的整厘米数。';return}
      ref={mode:pick.value,point,cm,w:c.width,h:c.height,span:sample.span,pixels:point&&gap(sample.eyes,point,c.width,c.height)};
      dialog.close();$('hvRange').textContent='已校准 · '+cm+' cm';
    };
    $('hvCancel').onclick=()=>dialog.close();
    $('hvUnset').onclick=reset;
    draw();
  };
  return (m,points,eyes,time)=>{
    const w=video.videoWidth,h=video.videoHeight;
    // Keep a side-view reference available if the original framing returns.
    const useReference=ref&&(!m.headOnly||ref.mode==='front');
    frame={w,h,eyes,time,span:eyeSpan(points,w,h),headOnly:m.headOnly};
    if(!useReference){
      $('hvRange').textContent=eyes?'校准视距':'视距 · 等待眼睛入镜';
      return;
    }
    const value=estimate(ref,frame);
    const name=ref.mode==='book'?'书本':'屏幕';
    const label=value?'眼睛到'+name+'约 '+value.cm+' cm':'视距待确认 · 请检查机位';
    $('hvRange').textContent=label;
    m.values.distance=label+' · '+(value?'本机位估算，点击视距可重校':'双眼不清晰、转头或比例变化过大');
    m.target=value&&ref.point?{type:ref.mode,point:ref.point,name,pixels:Math.round(gap(eyes,ref.point,w,h)),cm:value.cm}:null;
    m.calibratedNear=value&&value.ratio<=.78;
  };
}
