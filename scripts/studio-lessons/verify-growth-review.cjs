const {chromium}=require('D:/CodexData/HealthVerse/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('assert/strict'),fs=require('fs');
(async()=>{const out='D:/CodexData/HealthVerse/temp-artifacts/growth51';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{const c=await b.newContext({viewport:{width:1500,height:1050}}),p=await c.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>window.addEventListener('hv-studio-state',e=>{window.__state=e.detail;(window.__states??=[]).push(e.detail)}));
await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#studio');await p.waitForSelector('.pose-editor');
const d=p.locator('#studioFeedbackCard'),wait=async kind=>{await p.waitForFunction(()=>document.querySelector('#studioFeedbackCard')?.open);assert.equal(await d.getAttribute('data-kind'),kind);},close=async()=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#studioFeedbackCard').open);};
await p.locator('[data-pick-object=neck]').click();const initial=await p.locator('#studioRange').inputValue();
for(const route of ['card','toolbar','keyboard']){
await p.locator('[data-nudge="1"]').click();await wait('wrong');
if(route==='card')await p.locator('[data-feedback-action=undo]').click();else{await close();if(route==='toolbar')await p.locator('#studioUndo').click();else await p.keyboard.press('Control+z');}
await p.waitForFunction(v=>document.querySelector('#studioRange').value===v,initial);await p.waitForTimeout(120);assert(!(await d.evaluate(e=>e.open)));assert((await p.locator('#lessonSteps').innerText()).includes('0 / 2'));
}
const baseline=await p.evaluate(()=>window.__states.filter(s=>s.values.neck===0&&s.values.lean===0&&s.values.trunk===0).at(-1).values);
for(const [key,v] of Object.entries({neck:baseline.neck,screen:baseline.screen})){
await p.locator('[data-pick-object='+key+']').click();await p.locator('#studioRange').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},v);
await wait(key==='screen'?'complete':'correct');if(key==='neck')await close();}
const pose=JSON.stringify(await p.evaluate(()=>window.__state.values));
await p.locator('[data-feedback-action=stay]').click();await p.waitForSelector('#studioGrowth:visible');await p.waitForURL('**#studio-growth');
assert.equal(await p.locator('.growth-process li').count(),8);assert((await p.locator('.growth-story p').innerText()).includes('3 次'));assert.equal(JSON.stringify(await p.evaluate(()=>window.__state.values)),pose);
await p.keyboard.press('Control+z');assert.equal(JSON.stringify(await p.evaluate(()=>window.__state.values)),pose);
await p.locator('.growth-heading').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/growth-overview.jpg'});
const after=p.locator('[data-growth-image=after]');await after.evaluate(e=>e.decode());const finalImage=await after.getAttribute('src');assert(finalImage.length>3000);
await p.locator('.growth-process button').first().click();assert.notEqual(await after.getAttribute('src'),finalImage);assert.equal(await p.locator('.growth-preview-heading span').innerText(),'第 1 次操作 · 需要再试试');
await p.screenshot({path:out+'/growth-process.jpg',fullPage:true});
await p.locator('.growth-process button').last().click();await p.locator('#studioGrowth').screenshot({path:out+'/growth-success.jpg'});await p.locator('.growth-process').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/growth-timeline.jpg'});
await p.locator('[data-growth=back]').click();await p.waitForURL('**#studio');assert.equal(JSON.stringify(await p.evaluate(()=>window.__state.values)),pose);
// A second run stays separate; wrong attempts survive restarting and reloading.
await p.locator('#lessonRetry').click();await p.locator('[data-pick-object=neck]').click();await p.locator('[data-nudge="1"]').click();await wait('wrong');await close();await p.locator('#studioGrowthOpen').click();await p.waitForSelector('#studioGrowth:visible');
assert.equal(await p.locator('.growth-run-list button').count(),2);
await p.reload();await p.waitForSelector('#studioGrowth:visible');assert.equal(await p.locator('.growth-run-list button').count(),2);
await p.locator('.growth-run-list button').last().click();assert.equal(await p.locator('.growth-process li').count(),8);await after.evaluate(e=>e.decode());assert.equal(await after.getAttribute('src'),finalImage);
await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:out+'/growth-mobile.jpg'});
const legacyContext=await b.newContext(),old=await legacyContext.newPage();await old.addInitScript(()=>localStorage.setItem('healthverse.studio.lessons.v1',JSON.stringify({screen:{steps:2,completedAt:1600000000000}})));await old.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#studio-growth');await old.waitForSelector('#studioGrowth:visible');assert((await old.locator('.growth-story p').innerText()).includes('当时未保存逐步过程'));assert.equal(await old.locator('.growth-process').isVisible(),false);await legacyContext.close();
assert.deepEqual(errors,[]);fs.writeFileSync(out+'/qa.json',JSON.stringify({checks:['silentCardUndo','silentToolbarUndo','silentKeyboardUndo','completeOpensDedicatedReview','allEightAttemptsRetained','clickStepChangesPreview','reviewDoesNotMutatePose','separateRuns','indexedDBSurvivesReload','directGrowthRoute','mobileFit','legacyCompletionPreservedWithoutInventedSteps','reviewKeyboardCannotEditPose'],errors},null,2));console.log('PASS growth review and silent undo');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
