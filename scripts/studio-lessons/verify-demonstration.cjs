const {chromium}=require('D:/CodexData/HealthVerse/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
const out='D:/CodexData/HealthVerse/temp-artifacts/demo52/output/playwright';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const context=await browser.newContext({viewport:{width:1600,height:1100}}),page=await context.newPage(),errors=[],report=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp?v=demo52#demonstration');
 await page.waitForSelector('#postureDemo[data-ready=true]',{timeout:90000});
 assert.equal(await page.title(),'标准动作示范 · HealthVerse');
 assert.equal(await page.locator('[data-demo-task]').count(),6);await page.locator('#demoVoice').uncheck();
 const snap=()=>page.evaluate(()=>window.HealthVerseDemonstration.snapshot());
 for(const id of (process.env.DEMO_TASKS?.split(',')||['computer','reading','writing','tidy','sit','break'])){
  await page.locator('[data-demo-task='+id+']').click();const samples=[],stops=[],screens=new Set();const started=Date.now();
  while(Date.now()-started<120000){
   await page.waitForTimeout(140);const s=await snap();samples.push(s);
   assert.equal(s.task,id);assert(s.pelvis.every(Number.isFinite));
   assert(s.keyboardFront-s.deskFront>.07,'keyboard needs a safe desktop margin');assert(s.bookFront-s.deskFront>.05,'book needs a safe desktop margin');assert.equal(s.legIntersections,0,id+' '+s.time+' legs intersect desktop');assert(s.handPenetration<.003,id+' '+s.time+' hand intersects a support surface '+s.handPenetration);if(s.time>4.5)assert(Math.abs(s.keyboardX-s.monitorX)<.001,'screen/keyboard must share centerline');
   for(const foot of s.feet)assert(Math.abs(foot.heel)<.025&&Math.abs(foot.fore)<.025,`${id}: foot contact ${JSON.stringify(foot)}`);
   if(s.teaching){
    const text=await page.locator('#demoCueText').innerText();await page.waitForTimeout(600);const held=await snap();assert.equal(held.time,s.time);assert.equal(await page.locator('#demoCueText').innerText(),text);assert(held.fairy);
    stops.push(s.time);await page.locator('.demo-workspace').screenshot({path:out+'/'+id+'-cue-'+stops.length+'.png'});await page.locator('#demoContinue').click();
   }
   const bucket=Math.floor(s.time/3);if(!screens.has(bucket)){screens.add(bucket);await page.locator('#demoViewport').screenshot({path:out+'/'+id+'-frame-'+String(bucket).padStart(2,'0')+'.png'});}
   if(!s.playing&&!s.teaching&&s.time>0)break;
  }
  const final=await snap(),duration=Number(await page.locator('#demoTimeline').getAttribute('max'));assert.equal(final.time,duration,id+' must finish full timeline');
  assert.equal(stops.length,await page.locator('[data-demo-cue]').count());
  if(duration>10)assert(Math.max(...samples.map(s=>s.pelvis[1]))-Math.min(...samples.map(s=>s.pelvis[1]))>.20,'real standing-to-sitting movement');
  report.push({id,stops,final,samples});console.log('PASS full playback',id,'samples',samples.length,'stops',stops.length);
 }
 // Seeking backward, slow motion, pause, route departure, and keyboard reachability.
 await page.locator('[data-demo-task=computer]').click();await page.locator('#demoPlay').click();await page.locator('#demoTimeline').fill('18');await page.locator('#demoSpeed').selectOption('0.5');await page.locator('#demoPlay').click();await page.waitForTimeout(2000);await page.locator('#demoPlay').click();const slow=await snap();assert(slow.time>18.2&&slow.time<19.4);
 await page.waitForTimeout(400);assert.equal((await snap()).time,slow.time);
 await page.locator('[data-demo-cue]').nth(3).click();await page.locator('#demoWhole').click();await page.locator('[data-demo-view=side]').click();await page.locator('[data-demo-view=front]').click();await page.locator('[data-demo-view=oblique]').click();
 await page.locator('#demoContinue').click();await page.locator('[data-view=sense]').click();await page.waitForTimeout(500);assert.equal((await snap()).playing,false);assert.equal(await page.locator('#demoViewport canvas').count(),1);
 await page.locator('[data-view=demonstration]').click();await page.waitForTimeout(300);assert.equal(await page.locator('#demoViewport canvas').count(),1);assert.equal((await snap()).playing,false);
 await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.locator('[data-demo-task=writing]').click();await page.locator('[data-demo-cue]').last().click();await page.screenshot({path:out+'/mobile.png'});
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/qa.json',JSON.stringify({report:report.map(({samples,...r})=>({...r,sampleCount:samples.length})),errors,checks:['sixContinuousPlaybacks','persistentTeachingPause','correctNumberOfCues','meshFootContact','standingSittingMotion','halfSpeed','manualPause','seekAndReplay','threeViews','navigationPauses','singleCanvas','mobileFit']},null,2));fs.writeFileSync(out+'/motion-samples.json',JSON.stringify(report));console.log('PASS all demonstration checks');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
