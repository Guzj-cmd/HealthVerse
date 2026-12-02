const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
const out=process.env.HV_EVIDENCE_DIR||'D:/CodexData/HealthVerse/temp-artifacts';
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage({viewport:{width:1500,height:1150}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.stack));
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#reflection-example');await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
 const labels=await p.locator('[data-r=lessons] button').allTextContents();const expected=labels.map(t=>{const m=t.match(/^(\d+)′([\d.]+)″/);assert(m);return +m[1]*60+(+m[2]);});assert.equal(expected.length,4);
 const reading=()=>p.evaluate(()=>Object.fromEntries(['lessonTitle','words','suggestion','finding','reason','objects'].map(k=>[k,document.querySelector('[data-r='+k+']').textContent])));
 const stops=[];let previous=-1;
 for(let i=0;i<expected.length;i++){
  await p.locator(i?'[data-r=continue]':'[data-r=play]').click();
  await p.waitForFunction(t=>{const v=document.querySelector('[data-r=scene] video');return v?.paused&&!v.seeking&&v.currentTime>t+.001;},previous,{timeout:18000});
  const time=await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime);assert(Math.abs(time-expected[i])<.025,'stopped at expected checkpoint '+i);assert(time>previous);
  const text=await reading();await p.waitForTimeout(1500);assert.deepEqual(await reading(),text,'all teaching and evidence text must stay fixed');assert.equal(await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime),time);
  stops.push({time,title:text.lessonTitle,stableForMs:1500});previous=time;
  console.log('checkpoint',i+1,time,text.lessonTitle);
  if(i===0){await p.locator('[data-r=teachingCard]').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'teaching-first-stop-review.jpg')});}
 }
 await p.locator('[data-r=continue]').click();await p.waitForFunction(()=>document.querySelector('[data-r=scene] video').ended,{},{timeout:15000});const finalTime=await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime);assert(finalTime>30);
 console.log('full video completed',finalTime);
 // Continuous watching must not erase the text or disable future teaching stops.
 await p.locator('[data-r=seek]').evaluate(e=>{e.value=1;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(350);
 await p.locator('[data-r=autopause]').uncheck();const beforeSkip=await reading();await p.locator('[data-r=play]').click();await p.waitForFunction(()=>document.querySelector('[data-r=scene] video').currentTime>8,{},{timeout:12000});assert(!(await p.locator('[data-r=scene] video').evaluate(v=>v.paused)));assert.deepEqual(await reading(),beforeSkip,'continuous watching retains current explanation');
 await p.locator('[data-r=autopause]').check();await p.waitForFunction(()=>{const v=document.querySelector('[data-r=scene] video');return v.paused&&!v.seeking&&v.currentTime>8;},{},{timeout:16000});
 const resumedTime=await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime);assert(Math.abs(resumedTime-expected[2])<.025);console.log('autopause restored',resumedTime);
 // Explicitly labelled async API test stub: verifies display behavior, not agent quality.
 const mock='【交互验收桩】这是异步到达的补充讲解，只在主动点击后显示。';let requests=0;
 await p.route('**/api/agent',async r=>{requests++;await new Promise(resolve=>setTimeout(resolve,650));await r.fulfill({contentType:'application/json',body:JSON.stringify({source:'remote-agent',degraded:false,reply:mock})});});
 const beforeAI=await reading();await p.locator('[data-r=ai]').check();await p.waitForSelector('[data-r=showAI]',{state:'visible'});assert.equal(requests,1);assert.deepEqual(await reading(),beforeAI,'async response must not replace original explanation');assert(await p.locator('[data-r=aiWords]').isHidden());
 await p.locator('[data-r=showAI]').click();assert.equal(await p.locator('[data-r=aiWords]').textContent(),mock);assert.deepEqual(await reading(),beforeAI,'explicit supplement keeps original explanation alongside it');assert(await p.locator('[data-r=scene] video').evaluate(v=>v.paused));await p.locator('[data-r=teachingCard]').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'teaching-ai-explicit-stub.jpg')});
 assert.equal(errors.length,0,errors.join('\n'));
 fs.writeFileSync(path.join(out,'teaching-complete-qa.json'),JSON.stringify({source:'real 30.139-second bundled workspace video, complete normal-speed playback with user-controlled teaching stops',expected,stops,finalTime,autopauseResumedAt:resumedTime,aiFixture:'Explicit route mock labelled 交互验收桩; not a real agent response or quality evaluation',checks:['fourExpectedStops','readingTimeNoTextMutation','explicitContinueAdvances','fullVideoEnded','skipThenReenablePausesAtFutureCheckpoint','asyncAIResponseDoesNotReplaceText','explicitSupplementKeepsOriginal'],errors},null,2));
 console.log('PASS full teaching playback, pause toggle and explicit AI supplement');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
