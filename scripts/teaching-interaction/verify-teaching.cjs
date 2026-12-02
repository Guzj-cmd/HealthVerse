
const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage({viewport:{width:1500,height:1150}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack)});
await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#reflection-example');await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
assert(await p.locator('[data-r=autopause]').isChecked());
await p.locator('[data-r=play]').click();
await p.waitForFunction(()=>{const v=document.querySelector('[data-r=scene] video');return v?.paused&&v.currentTime>.05;},{},{timeout:15000});
const get=()=>p.evaluate(()=>({time:document.querySelector('[data-r=scene] video').currentTime,title:document.querySelector('[data-r=lessonTitle]').textContent,words:document.querySelector('[data-r=words]').textContent,detail:document.querySelector('[data-r=finding]').textContent,cue:document.querySelector('.ref-video-cue')?.innerText}));
const first=await get();await p.waitForTimeout(3500);assert.deepEqual(await get(),first,'lesson text and evidence must remain fixed while reading');
assert(await p.locator('[data-reflection-teacher] img').evaluate(i=>i.complete&&i.naturalWidth>0));
await p.locator('[data-r=teachingCard]').scrollIntoViewIfNeeded();await p.locator('.ref-layout > article').screenshot({path:path.join(process.env.HV_EVIDENCE_DIR||__dirname,'teaching-paused.jpg')});
await p.locator('[data-r=continue]').click();await p.waitForFunction(t=>{const v=document.querySelector('[data-r=scene] video');return v?.paused&&v.currentTime>t+.03;},first.time,{timeout:15000});
const second=await get();assert.notEqual(second.title,first.title);
await p.locator('[data-r=seek]').evaluate(e=>{e.value=12.37;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(500);
assert(Math.abs(await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime)-12.37)<.04);const bookmark=second.time;
assert(!(await p.locator('[data-r=teachPractice]').isDisabled()));
await p.locator('[data-r=teachPractice]').click();await p.waitForFunction(()=>document.querySelector('#lessonSelect')?.value==='source');
assert(await p.locator('#returnPracticeVideo').isVisible());
const selections=[];
for(const [id,key]of [['neck','neck'],['leftArm','LElbow'],['rightArm','RElbow'],['leftLeg','LKnee'],['rightLeg','RKnee'],['chair','seat'],['desk','desk'],['screen','screen']]){
 await p.locator('[data-pick-object='+id+']').click();
 const actual=await p.locator('#studioPart').inputValue();assert.equal(actual,key);assert.equal(await p.locator('[data-pick-object='+id+']').getAttribute('aria-pressed'),'true');selections.push(actual);
}
assert((await p.locator('#lessonSteps').textContent()).includes('0 / 4'),'selecting objects must not use steps');
await p.locator('[data-pick-object=leftArm]').click();await p.locator('[data-nudge="1"]').click();await p.waitForTimeout(150);
assert((await p.locator('#lessonSteps').textContent()).includes('1 / 4'));
await p.locator('#studioUndo').click();await p.waitForTimeout(100);assert((await p.locator('#lessonSteps').textContent()).includes('0 / 4'));
// Direct front-view hit on the visible head must stay a body selection, not fall through to furniture.
await p.locator('[data-pick-object=neck]').click();await p.locator('#studioViews [data-angle=front]').click();await p.waitForTimeout(450);
const dot=await p.locator('.studio-selection-point').boundingBox();await p.locator('[data-pick-object=leftArm]').click();await p.locator('#studioCutaway').check();
await p.mouse.click(dot.x+dot.width/2,dot.y+dot.height/2);assert.equal(await p.locator('#studioPart').inputValue(),'neck');
await p.locator('#studioViews [data-angle=oblique]').click();await p.waitForTimeout(450);
await p.locator('#studioCutaway').uncheck();await p.waitForTimeout(150);await p.locator('#studioObjectPicker').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(process.env.HV_EVIDENCE_DIR||__dirname,'picking-after.jpg')});
await p.locator('#returnPracticeVideo').click();await p.waitForFunction(t=>Math.abs(document.querySelector('[data-r=scene] video')?.currentTime-t)<.04,bookmark);
assert(await p.locator('[data-r=scene] video').evaluate(v=>v.paused),'return to original must remain paused');
assert.equal(errors.length,0,errors.join('\n'));
fs.writeFileSync(path.join(process.env.HV_EVIDENCE_DIR||__dirname,'teaching-qa.json'),JSON.stringify({checks:['defaultTeachingStops','textAndEvidenceFrozen','teacherVisible','explicitContinueNextStop','sourceLesson','allBodyAndFurnitureButtons','selectionFree','nudgeOneStepUndo','directHeadNoFallthrough','practiceUsesLessonFrameEvenAfterVideoAdvances','returnLessonOriginalPaused'],first,second,selections,errors},null,2));
console.log('PASS teaching pauses, stable reading, complete picking and original-video return');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});

