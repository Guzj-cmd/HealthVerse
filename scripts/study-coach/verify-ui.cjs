
const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
const out=process.env.HV_EVIDENCE_DIR||__dirname;
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage({viewport:{width:1500,height:1100}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.stack));
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');
 await p.waitForSelector('#studyCoach');await p.locator('#coachStart').click();assert((await p.locator('#coachStatus').textContent()).includes('先在本页'));
 await p.locator('#coachSettings').evaluate(e=>e.open=true);assert.equal(await p.locator('#coachSensitivity').inputValue(),'0.14');await p.locator('#coachPreset').selectOption('gentle');assert.equal(await p.locator('#coachSensitivity').inputValue(),'0.2');await p.locator('#coachPreset').selectOption('quiet');await p.locator('#studyCoach').scrollIntoViewIfNeeded();
 await p.screenshot({path:path.join(out,'coach-setup.jpg')});
 await p.locator('#coachRoomPanel').evaluate(e=>e.open=true);await p.waitForSelector('#coachRoom canvas');await p.locator('#coachRoom').scrollIntoViewIfNeeded();await p.waitForTimeout(600);
 await p.locator('#coachRoom [data-room-object=cup]').click();await p.waitForFunction(()=>!document.querySelector('#coachTip').hidden);
 assert((await p.locator('#coachTipTitle').textContent()).includes('水'));
 await p.locator('#coachDone').click();assert((await p.locator('#coachTipOutcome').textContent()).includes('已确认'));
 await p.locator('#coachRoomHome').click();await p.locator('#coachSettings').evaluate(e=>e.open=false);await p.locator('#studyCoach').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'coach-room.jpg')});
 // Isolated, labelled state-machine UI fixture. This is not a camera accuracy test.
 await p.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;canvas.getContext('2d').fillRect(0,0,640,480);const video=document.querySelector('#visionVideo');video.srcObject=canvas.captureStream(10);await video.play();
  window.__fixtureStamp=100;window.__fixtureSession=991;
  window.__feed=(dy=0,mode='camera',missing=false)=>{
   window.__fixtureStamp+=200;
   const points=missing?[]:Array.from({length:33},(_,i)=>i===0?{x:.5,y:.25+dy,visibility:1}:i===11?{x:.65,y:.5,visibility:1}:i===12?{x:.35,y:.5,visibility:1}:{x:.5,y:.7,visibility:1});
   window.dispatchEvent(new CustomEvent('hv-live-observation',{detail:{points,mode,session:window.__fixtureSession,time:window.__fixtureStamp/1000,stamp:window.__fixtureStamp}}));
  };window.__feed();
 });
 await p.locator('#coachStart').click();await p.evaluate(()=>{for(let i=0;i<28;i++)__feed();});assert((await p.locator('#coachStatus').textContent()).includes('学习观察'));
 await p.locator('#coachSettings').evaluate(e=>e.open=true);await p.locator('#coachDelay').selectOption('5');await p.evaluate(()=>{for(let i=0;i<32;i++)__feed(.08);});
 assert((await p.locator('#coachTipTitle').textContent()).includes('头颈'));
 const first=await p.locator('#coachTipTitle').textContent();await p.waitForTimeout(1000);assert.equal(await p.locator('#coachTipTitle').textContent(),first);
 await p.evaluate(()=>__feed(0,'camera',true));assert((await p.locator('#coachStatus').textContent()).includes('证据不足'));
 await p.locator('#coachTask').click();assert((await p.locator('#coachTipOutcome').textContent()).includes('5 分钟'));
 await p.locator('#coachPractice').click();await p.waitForFunction(()=>document.querySelector('#lessonSelect')?.value==='screen');
 await p.locator('.nav-item[data-view=body]').click();await p.locator('#reflectionRecordsTab').click();assert((await p.locator('#coachEvents').textContent()).includes('任务需要'));
 const data=await p.evaluate(()=>JSON.parse(localStorage.getItem('healthverse.study.coach.v1')));assert.equal(data.days.flatMap(d=>d.events).length,1);
 await p.locator('.nav-item[data-view=sense]').click();
 await p.evaluate(async()=>{await document.querySelector('#visionVideo').play();__fixtureSession++;__feed(0,'file');});console.log('source status',await p.locator('#coachStatus').textContent());assert(/重新记录参考|等待记录参考/.test(await p.locator('#coachStatus').textContent()));
 await p.locator('#coachRecalibrate').click();await p.evaluate(()=>{for(let i=0;i<28;i++)__feed(0,'file');for(let i=0;i<32;i++)__feed(.08,'file');});
 assert((await p.locator('#coachTipSource').textContent()).includes('视频演练'));
 assert.equal((await p.evaluate(()=>JSON.parse(localStorage.getItem('healthverse.study.coach.v1')))).days.flatMap(d=>d.events).length,1);
 await p.locator('.nav-item[data-view=body]').click();await p.locator('#reflectionRecordsTab').click();await p.locator('#coachClear').click();assert((await p.locator('#coachEvents').textContent()).includes('还没有'));
 await p.reload();await p.locator('.nav-item[data-view=body]').click();await p.locator('#reflectionRecordsTab').click();assert((await p.locator('#coachEvents').textContent()).includes('还没有'));await p.locator('#coachProgress').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'coach-records-empty.jpg')});
 assert.equal(errors.length,0,errors.join('\n'));
 fs.writeFileSync(path.join(out,'coach-ui-qa.json'),JSON.stringify({fixture:'Synthetic deterministic landmarks in isolated browser; no user camera; not accuracy evidence',checks:['explicitStart','3dCupClick','persistentTip','stableCalibration','unknownEvidence','userTaskFeedback','matching3dLesson','sourceRecalibration','videoExcludedFromHabits','clearAndReload'],errors},null,2));
 console.log('PASS coach interaction state fixtures and 3D entry');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

