
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage({viewport:{width:1500,height:1150}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.stack));
await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.locator('.nav-item[data-view=studio]').click();await p.waitForSelector('#lessonTitle');
const slider=p.locator('#studioRange');await slider.scrollIntoViewIfNeeded();const r=await slider.boundingBox();
await p.mouse.move(r.x+r.width*(41/60),r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width*(20/60),r.y+r.height/2,{steps:16});await p.mouse.up();await p.waitForTimeout(150);assert((await p.locator('#lessonSteps').textContent()).includes('1 / 2'));
await p.locator('#studioViews [data-angle=side]').click();await p.waitForTimeout(400);assert((await p.locator('#lessonSteps').textContent()).includes('1 / 2'));
async function set(k,v){await p.locator('#studioPart').selectOption(k);await slider.evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},v);await p.waitForTimeout(100);}
await set('screen',-4);await p.locator('#lessonSubmit').click();assert((await p.locator('#lessonFeedback').textContent()).includes('本关完成'));
await set('neck',2);await p.locator('#lessonSubmit').click();assert((await p.locator('#lessonFeedback').textContent()).includes('超过本关预算'));assert.equal(await p.locator('#lessonResult').getAttribute('data-passed'),'false');
await p.locator('#studioUndo').click();await p.waitForTimeout(150);await p.locator('#lessonSubmit').click();assert((await p.locator('#lessonFeedback').textContent()).includes('本关完成'));
await p.locator('#lessonRetry').click();await p.waitForTimeout(150);assert((await p.locator('#lessonSteps').textContent()).includes('0 / 2'));await p.locator('#lessonSubmit').click();assert(!(await p.locator('#lessonFeedback').textContent()).includes('本关完成'));
await p.evaluate(()=>location.hash='reflection-example');await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
await p.locator('[data-r=seek]').evaluate(e=>{e.value=12.37;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(300);await p.locator('[data-practice]').click();await p.waitForFunction(()=>document.querySelector('#lessonSelect').value==='source');
assert(await p.locator('#returnPracticeVideo').isVisible());assert((await p.locator('#lessonSteps').textContent()).includes('0 / 4'));
await set('neck',5);await p.locator('#studioVerifyAttempt').click();await p.waitForTimeout(400);assert(await p.getByRole('button',{name:'导入调整后的新片段',exact:true}).isVisible());
await p.getByRole('button',{name:'返回原片同一时刻',exact:true}).click();await p.waitForFunction(()=>Math.abs(document.querySelector('[data-r=scene] video')?.currentTime-12.37)<.04);
assert.equal(errors.length,0,errors.join(';'));fs.writeFileSync(__dirname+'/lesson-flow-qa.json',JSON.stringify({checks:['continuousDragIsOneStep','cameraFree','alternateSolution','overBudgetFails','undoRefunds','retryRestoresProblem','sourceLesson','validationFlow','return12.37'],errors},null,2));console.log('PASS lesson interaction and original-video flow');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});

