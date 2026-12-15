// Render the tutorial offline. Run with the local JSP app, Playwright and ffmpeg available.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage();
 await page.route('**/tutorial-render',route=>route.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><script type="importmap">{"imports":{"three":"./assets/vendor/three/build/three.module.js","three/addons/":"./assets/vendor/three/jsm/"}}</script>'}));
 await page.goto((process.env.HV_BASE||'http://localhost:8080/HealthVerse_Submission/')+'tutorial-render');
 await page.evaluate(async()=>{
   const T=await import('three'),{makeStudy}=await import('./assets/arrival/study.mjs');
   const r=new T.WebGLRenderer({alpha:true,antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(34,816/574,.1,35);
   r.setSize(816,574);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
   const light=new T.DirectionalLight(0xfff4eb,2.35);
   light.position.set(-4,7,3);light.castShadow=true;light.shadow.mapSize.set(1024,1024);light.shadow.normalBias=.012;
   s.add(light,new T.HemisphereLight(0xfffaf5,0xffeee2,1.84));
   const rig={},pose=makeStudy(s,rig);
   const {body,head,arms,desk,pot,pc}=rig;
   pot.visible=false;
   for(const item of desk.children)if(item.userData.studyBook)item.visible=false;
   const c=document.createElement('canvas');c.width=1280;c.height=720;
   const g=c.getContext('2d'),ink='#103566',blue='#1b69cb',orange='#bc4c1f',white='#ffffff';
   const box=(x,y,w,h,bg,radius=22)=>{g.fillStyle=bg;g.beginPath();g.roundRect(x,y,w,h,radius);g.fill()};
   const text=(str,x,y,size,color=ink,bold=0)=>{g.font=(bold?'bold ':'')+size+'px "Microsoft YaHei",sans-serif';g.fillStyle=color;g.fillText(str,x,y)};
   const dot=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
   const gradient=(a,b)=>{const fill=g.createLinearGradient(0,0,0,715);fill.addColorStop(0,a);fill.addColorStop(1,b);return fill};
   const point=(node,x,y,z)=>{const v=node.localToWorld(new T.Vector3(x,y,z)).project(cam);return [448+v.x*408,387-v.y*287]};
   const line=(p,q,color,w)=>{g.beginPath();g.lineCap='round';g.moveTo(...p);g.lineTo(...q);g.strokeStyle=color;g.lineWidth=w;g.stroke()};
   const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
   let since=0,last='';
   window.snap=(index)=>{
    const t=index/20;
    const move=(a,b,d,e)=>smooth(t,a,b)-smooth(t,d,e);
    const forward=move(3,3.8,5.3,6)+move(7.5,8.5,16.6,18);
    const lean=move(20,21.2,29.6,31);
    pose(t,1-forward,0);
    body.rotation.x=.32*lean;
    pc.position.x=-.38-.15*forward;
    for(const {s:sign,upper,lower,wrist} of arms){
      const shoulder=new T.Vector3(-.065,.837,sign*.404).applyQuaternion(body.quaternion).add(body.position);
      const elbow=new T.Vector3(-.36-.22*forward,1.762,sign*.47+.18*lean);
      wrist.position.x=pc.position.x-.693;
      rig.segment(upper,shoulder,elbow.clone(),.74,.265);
      rig.segment(lower,elbow,wrist.position.clone(),.84,.17);
    }
    const turn=smooth(t,17.4,20.7)-smooth(t,30.7,33.7);
    const yaw=-.21-.81*turn;
    cam.position.set(7.25*Math.sin(yaw),2.96,7.25*Math.cos(yaw));cam.lookAt(0,1.43,0);
    r.render(s,cam);
    // Derive trunk direction from the character's tracked hip and shoulder midpoint.
    const hip=body.localToWorld(new T.Vector3()),top=body.localToWorld(new T.Vector3(0,.86,0)).sub(hip);
    const label=top.x<-.15?'躯干前倾':top.z>.15?'躯干左倾':'';
    if(label!==last){since=t;last=label}
    const dt=t-since,alert=label&&dt>=5;
    const status=alert?'调整建议':label?'持续观察':t>=5.6&&t<7.5?'短暂动作':t>16?'调整后':'开始观察';
    const title=alert?label+'达到提示时长':label?'发现'+label:t>=5.6&&t<7.5?'短暂前倾，已恢复':t>16?'身体已回到中间':'躯干保持稳定';
    const tip=alert?(label==='躯干前倾'?['如果不需要一直凑近，','试着把屏幕移近一些，','或让背部稍作支撑。']:['先看看左侧有什么。','把常用物品移到身前，','再让身体回到座位中间。']):label?['先看看动作持续多久。','短暂换个姿势，','不急着提醒。']:t>=5.6&&t<7.5?['动作很快结束，','这次不发出调整提醒。']:t>16?['肩膀重新回到髋部上方。','计时结束，继续观察。']:['先找到肩膀和髋部，','观察它们的相对位置。'];
    box(0,0,1280,720,gradient('#92d4ff','#f2fbff'),0);
    box(28,88,840,606,'#5799df66',32);box(28,82,840,606,'#f2faff',32);
    box(890,88,360,606,'#5799df66',32);box(890,82,360,606,'#eef8ff',32);
    text('HealthVerse',35,54,34,ink,1);text('视频分析  ·  教学示例',282,52,26);
    text('00:'+String(Math.floor(t)).padStart(2,'0')+'  /  00:35',1063,51,23);
    g.save();box(40,100,816,574,gradient('#91d4ff','#fff7da'));g.clip();
    g.drawImage(r.domElement,40,100);
    const h=point(body,0,.16,.39),p=point(body,-.06,.83,.42),neck=point(head,.48,-.055,.05);
    const col=alert?'#ff693f':'#237aff';
    line(h,p,white,9);line(h,p,col,4);line(p,neck,white,8);line(p,neck,col,3);
    for(const pt of [p,h,neck]){dot(...pt,9,white);dot(...pt,6,col)}
    if(label){
      const x=Math.min(p[0]+87,716),y=p[1]-62;
      line(p,[x,y],white,6);line(p,[x,y],col,3);box(x-6,y-25,132,50,white);
      text(label,x+12,y+9,24,alert?orange:blue,1);
    }
    box(57,116,190,46,'#f7fbffee');dot(80,139,7,'#ffa634');text('姿态骨架',102,148,23,ink,1);
    g.restore();
    text('坐姿助手',922,145,32,ink,1);box(918,177,302,65,alert?'#ffe5cf':'#d8ebff',17);
    text(status,938,219,25,alert?orange:blue,1);text(title,918,294,25,ink,1);
    tip.forEach((v,i)=>text(v,919,345+i*39,22,'#2f5684'));
    text('同一动作持续时间',918,508,20);box(918,530,302,13,'#cfe3f6',6);
    if(label&&dt>0)box(918,530,302*Math.min(1,dt/5),13,col,6);
    text((label?dt.toFixed(1):'0.0')+' 秒',918,590,30,alert?orange:blue,1);
    text('提示阈值  5 秒',1084,587,18);
    text(label?(alert?'已给出建议，等待调整':'确认动作是否持续…'):'当前无需提醒',918,643,20);
    return c.toDataURL('image/jpeg',.935).split(',')[1]
   };
 });
 const proc=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-','-an','-vcodec','libx264','-pix_fmt','yuv420p','-crf','17','-preset','veryfast','-movflags','+faststart',path.resolve('src/main/webapp/assets/arrival/analysis-tour.mp4')],{stdio:['pipe','inherit','inherit']});
 const done=once(proc,'exit');
 for(let i=0;i<700;i++){
  const data=await page.evaluate(i=>window.snap(i),i);
  if(!proc.stdin.write(Buffer.from(data,'base64')))await once(proc.stdin,'drain');
  if(i%100===0)console.log('Rendered',i);
 }
 proc.stdin.end();
 if((await done)[0]!==0)throw Error('Video encoder failed');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
