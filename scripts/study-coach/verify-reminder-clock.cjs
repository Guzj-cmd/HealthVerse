
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage();await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.waitForSelector('#coachStart');
 await p.evaluate(async()=>{
  const c=document.createElement('canvas');c.width=640;c.height=480;c.getContext('2d').fillRect(0,0,640,480);const v=document.querySelector('#visionVideo');v.srcObject=c.captureStream(10);await v.play();
  window.__t=0;window.__points=Array.from({length:33},(_,i)=>i===0?{x:.5,y:.25,visibility:1}:i===11?{x:.65,y:.5,visibility:1}:i===12?{x:.35,y:.5,visibility:1}:{x:.5,y:.7,visibility:1});
  window.__feed=()=>{__t+=200;window.dispatchEvent(new CustomEvent('hv-live-observation',{detail:{points:__points,mode:'camera',session:987,time:__t/1000,stamp:__t}}));};__feed();
 });await p.locator('#coachStart').click();await p.evaluate(()=>{for(let i=0;i<28;i++)__feed();});
 await p.locator('#coachSettings').evaluate(e=>e.open=true);await p.locator('#coachEyes').selectOption('20');
 await p.evaluate(()=>{document.querySelector('#pauseBtn').setAttribute('aria-pressed','true');for(let i=0;i<6100;i++)__feed();});
 assert(await p.locator('#coachTip').isHidden(),'paused input must not fire timer');
 await p.evaluate(()=>{document.querySelector('#pauseBtn').setAttribute('aria-pressed','false');for(let i=0;i<6005;i++)__feed();});
 assert((await p.locator('#coachTipTitle').textContent()).includes('眼睛'));
 await p.locator('#coachDone').click();
 let stats=await p.evaluate(()=>JSON.parse(localStorage.getItem('healthverse.study.coach.v1')));
 assert.equal(stats.days.flatMap(d=>d.events).length,1);assert.equal(stats.days[0].events[0].outcome,'break');
 assert(stats.days[0].observedMs<1203000&&stats.days[0].observedMs>=1200000);
 await p.locator('#coachPreset').selectOption('observe');
 await p.evaluate(()=>{for(let i=0;i<6100;i++)__feed();});
 await p.locator('#coachStop').click();stats=await p.evaluate(()=>JSON.parse(localStorage.getItem('healthverse.study.coach.v1')));
 assert.equal(stats.days.flatMap(d=>d.events).length,1,'observation-only must not trigger new timer');
 fs.writeFileSync(path.join(process.env.HV_EVIDENCE_DIR||__dirname,'coach-clock-qa.json'),JSON.stringify({fixture:'Accelerated synthetic event clock in isolated context, not real camera duration',checks:['pauseExcluded','20minEffectiveObservationTrigger','selfReportedBreak','observeOnlySuppressesReminder']},null,2));console.log('PASS optional reminder timing, pause exclusion and observation-only');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});

