
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const out=process.env.HV_EVIDENCE_DIR||__dirname;
const before=await b.newPage({viewport:{width:1500,height:1100}});
await before.route('**/assets/js/study-coach.mjs*',r=>r.fulfill({contentType:'text/javascript',body:'// Controlled comparison: the new coaching module is disabled.'}));
await before.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await before.waitForSelector('#expandSenseVideo');await before.waitForTimeout(600);await before.screenshot({path:path.join(out,'coach-before.jpg')});await before.close();
const p=await b.newPage({viewport:{width:1500,height:1100}});await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.waitForSelector('#coachSettings');
assert.equal(await p.locator('#expandSenseVideo').count(),1);assert.equal(await p.locator('#learningTask').count(),1);
await p.locator('#coachSettings').evaluate(e=>e.open=true);await p.waitForTimeout(400);await p.screenshot({path:path.join(out,'coach-after.jpg')});
await p.setViewportSize({width:390,height:844});await p.locator('#studyCoach').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'coach-mobile.jpg')});
const box=await p.locator('#studyCoach').boundingBox();const overflow=await p.locator('#studyCoach').evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth}));
assert(overflow.scroll<=overflow.client+1,'coaching panel horizontal overflow');assert(box.width>100);
fs.writeFileSync(path.join(out,'coach-layout-qa.json'),JSON.stringify({before:'controlled isolated run with new coaching module disabled, same existing page',checks:['singleModuleInstance','responsive390pxNoPanelOverflow'],overflow},null,2));console.log('PASS layout and duplicate-module guards');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});

