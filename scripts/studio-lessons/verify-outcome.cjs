const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright');
const assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
 const page=await browser.newPage({viewport:{width:1500,height:1150}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>window.addEventListener('hv-studio-state',e=>{window.__state=e.detail;(window.__states??=[]).push(e.detail)}));
 await page.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');
 await page.locator('.nav-item[data-view=studio]').click();await page.waitForSelector('#lessonTitle');
 await page.waitForFunction(()=>window.__state?.values&&document.querySelector('#studioObjectPicker'));
 const dir=process.env.HV_EVIDENCE_DIR||__dirname;fs.mkdirSync(dir,{recursive:true});
 await page.locator('#lessonSubmit').click();
 if(process.env.HV_BEFORE){await page.locator('#lessonResult').screenshot({path:path.join(dir,'outcome-before.jpg')});return;}
 assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'retry');
 assert(await page.locator('[data-fix=neck]').isVisible());
 const steps=await page.locator('#lessonSteps').textContent();await page.locator('[data-fix=neck]').click();
 assert.equal(await page.locator('#studioPart').inputValue(),'neck');assert.equal(await page.locator('#lessonSteps').textContent(),steps);
 const baseline=await page.evaluate(()=>window.__states.filter(s=>s.values.neck===0&&s.values.lean===0&&s.values.trunk===0).at(-1).values);
 const groups={neck:'neck',screen:'screen',deskDistance:'desk',deskX:'desk',lean:'torso',seat:'chair',desk:'desk'};
 async function adjust(key,value){await page.locator('[data-pick-object='+groups[key]+']').click();await page.locator('#studioPart').selectOption(key);await page.locator('#studioRange').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},value);}
 await adjust('neck',31);await page.locator('#lessonSubmit').click();
 assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'retry');assert(await page.locator('.lesson-action-tip').count()>0);
 await page.locator('#lessonResult').screenshot({path:path.join(dir,'outcome-retry.jpg')});
 const results=[];
 for(const id of ['screen','reach','align','feet']){
  await page.locator('#lessonSelect').selectOption(id);await page.waitForTimeout(150);
  assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'idle');
  const v=await page.evaluate(()=>window.__state.values);
  const targets=id==='screen'?{screen:baseline.screen,neck:baseline.neck}:id==='reach'?{deskDistance:v.deskDistance-28}:id==='align'?{deskX:v.deskX-28,lean:v.lean-16}:{seat:v.seat-8,desk:v.desk-8};
  for(const [key,value]of Object.entries(targets))await adjust(key,value);
  await page.locator('#lessonSubmit').click();assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'success',id);
  assert((await page.locator('#lessonOutcomeTitle').textContent()).includes('恭喜'));assert(await page.locator('#lessonNext').isVisible());
  const message=await page.locator('#lessonFeedback').textContent();await page.waitForTimeout(1600);assert.equal(await page.locator('#lessonFeedback').textContent(),message);
  results.push({id,message});
  if(id==='screen'){
   await page.locator('#lessonResult').screenshot({path:path.join(dir,'outcome-success.jpg')});
   await adjust('neck',baseline.neck+1);assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'idle');
   await page.locator('#lessonSubmit').click();assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'retry');
   assert((await page.locator('#lessonOutcomeTitle').textContent()).includes('更少步数'));assert.equal(await page.locator('[data-fix]').count(),0);
  }
 }
 await page.locator('#lessonRetry').click();assert.equal(await page.locator('#lessonResult').getAttribute('data-outcome'),'idle');assert(await page.locator('#lessonOutcomeIcon').isHidden());
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(dir,'outcome-qa.json'),JSON.stringify({checks:['noChangeGuidance','actionableFailure','fixSelectsWithoutStep','fourSuccesses','persistentCongratulations','editedStateInvalidatesSuccess','budgetIsNotPostureFailure','resetClearsSuccess'],results,errors},null,2));
 console.log('PASS congratulations, targeted corrections, all four lessons, budget and reset states');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
