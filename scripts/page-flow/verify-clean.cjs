
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage({viewport:{width:1500,height:1100}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.stack)});
await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.waitForSelector('#challengePoseTab',{state:'attached'});await p.waitForTimeout(700);
assert.deepEqual(await p.locator('.nav-item').evaluateAll(es=>es.map(e=>e.dataset.view)),['sense','body','studio','judgment']);
assert.equal(await p.locator('[data-screen]').count(),4);assert.equal(await p.locator('#learningRoomEntry,#tourBtn,.method-loop-map').count(),0);
assert.equal(await p.locator('#learningJourney').isVisible(),false);
await p.screenshot({path:__dirname+'/clean-after.jpg'});
await p.locator('.nav-item[data-view=body]').click();await p.locator('#reflectionRecordsTab').click();await p.waitForTimeout(600);assert(await p.locator('#reflectionRecordsPanel').isVisible());assert(!(await p.locator('#reflectionVideoPanel').isVisible()));
await p.screenshot({path:__dirname+'/clean-records.jpg'});
await p.locator('.nav-item[data-view=judgment]').click();await p.locator('#challengeRoomTab').click();assert(await p.locator('#learningTask').isVisible());assert(!(await p.locator('#judgmentRoot').isVisible()));
await p.locator('#learningTaskSubmit').click();
await p.locator('#challengePoseTab').click();assert(!(await p.locator('#learningTask').isVisible()));assert(await p.locator('#judgmentRoot').isVisible());
await p.screenshot({path:__dirname+'/clean-challenge.jpg'});
await p.evaluate(()=>{location.hash='reflection-example'});await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
await p.locator('[data-r=seek]').evaluate(e=>{e.value=12.37;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(300);
await p.locator('[data-r=scene] video').evaluate(v=>{v.pause();window.__v=v});
await p.locator('#expandReflectionVideo').click();await p.keyboard.press('Escape');
assert(await p.locator('[data-r=scene] video').evaluate(v=>v===window.__v&&Math.abs(v.currentTime-12.37)<.04));
await p.locator('[data-practice]').click();await p.waitForFunction(()=>document.querySelector('#studioSourcePoseStatus')?.textContent.includes('已依据'));
assert(await p.locator('#studioVerifyAttempt').isDisabled());
await p.locator('#studioPart').selectOption('neck');await p.locator('#studioRange').evaluate(e=>{e.value=5;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(300);
assert(!(await p.locator('#studioVerifyAttempt').isDisabled()));
await p.locator('#mainContent').evaluate(e=>e.scrollTop=0);await p.screenshot({path:__dirname+'/clean-studio.jpg'});
await p.locator('#studioVerifyAttempt').click();await p.waitForTimeout(600);assert(await p.locator('#reflectionRecordsPanel').isVisible());assert(await p.getByRole('button',{name:'导入调整后的新片段',exact:true}).isVisible());
await p.getByRole('button',{name:'返回原片同一时刻',exact:true}).click();await p.waitForFunction(()=>Math.abs(document.querySelector('[data-r=scene] video')?.currentTime-12.37)<.04);assert(await p.locator('#reflectionVideoPanel').isVisible());
await p.locator('#mainContent').evaluate(e=>e.scrollTop=0);await p.screenshot({path:__dirname+'/clean-reflection.jpg'});
assert.equal(errors.length,0,errors.join(';'));fs.writeFileSync(__dirname+'/clean-ui-qa.json',JSON.stringify({errors,checks:['fourPagesOnly','removedNavigationAndDecorativeFlow','reflectionTabs','independentChallengeTabs','sameVideoExpand','sourcePractice','verifyWithoutChallenge','sameTimeReturn12.37']},null,2));console.log('PASS clean flow');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});


