const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'D:/CodexData/HealthVerse/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('assert/strict'),fs=require('fs');
(async()=>{const out='D:/CodexData/HealthVerse/temp-artifacts/undo50';fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({executablePath:process.env.HV_BROWSER_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{const p=await b.newPage({viewport:{width:1500,height:1050}}),errors=[],checks=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#reflection-example');
 await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
 await p.locator('[data-r=next]').click();await p.locator('[data-r=next]').click();
 const time=await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime);
 await p.locator('[data-r=teachPractice]').click();await p.waitForFunction(()=>document.querySelector('#lessonSelect')?.value==='source');
 await p.waitForURL('**#studio');
 for(const selector of ['[data-studio-tool=adjust]','[data-studio-tool=orbit]','#studioUndo','#studioRedo','.studio-selection-point'])assert(await p.locator(selector).isVisible());
 checks.push('originalVideoCueOpensEditorWithVisibleToolsAndMatchingAddress');
 await p.locator('#returnPracticeVideo').click();await p.waitForURL('**#reflection-example');
 await p.waitForFunction(t=>Math.abs(document.querySelector('[data-r=scene] video').currentTime-t)<.04,time);
 assert(await p.locator('[data-r=scene] video').evaluate(v=>v.paused));checks.push('returnPreservesOriginalTimeAndAddress');
 await p.locator('[data-screen=body] .screen-head [data-go=studio]').click();await p.waitForURL('**#studio');
 await p.locator('#lessonSelect').selectOption('screen');await p.locator('[data-pick-object=neck]').click();
 const d=p.locator('#studioFeedbackCard'),range=p.locator('#studioRange');
 const wait=async(kind)=>{await p.waitForFunction(()=>document.querySelector('#studioFeedbackCard').open);assert.equal(await d.getAttribute('data-kind'),kind);};
 const close=async()=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#studioFeedbackCard').open);};
 const neutral=async()=>{await p.waitForTimeout(150);assert(!(await d.evaluate(e=>e.open)));assert.equal(+await range.inputValue(),26);assert((await p.locator('#lessonSteps').innerText()).includes('0 / 2'));};
 for(const route of ['card','toolbar','keyboard']){
  await p.locator('[data-nudge="1"]').click();await wait('wrong');
  if(route==='card')await d.locator('[data-feedback-action=undo]').click();
  else{await close();if(route==='toolbar')await p.locator('#studioUndo').click();else await p.keyboard.press('Control+z');}
  console.log('undo route',route,'value',await range.inputValue());await neutral();checks.push(route+'UndoIsNeutralAndRestoresStep');
  if(route==='card'){await p.waitForTimeout(400);await p.screenshot({path:out+'/undo-after.jpg'});}
  await close();
 }
 // Undoing a correct step also restores history without praising or completing it.
 await p.locator('[data-nudge="-1"]').click();await wait('correct');await close();await p.locator('#studioUndo').click();await neutral();await close();checks.push('undoCorrectStepIsAlsoNeutral');
 // Redo retains the semantics of the restored adjustment.
 await p.keyboard.press('Control+y');await wait('correct');await close();checks.push('redoRestoresAdjustment');
 await p.locator('#lessonRetry').click();await p.locator('[data-pick-object=torso]').click();
 await p.locator('.pose-editor').scrollIntoViewIfNeeded();await p.locator('.pose-editor').screenshot({path:out+'/tools-after.jpg'});
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/qa.json',JSON.stringify({checks,originalTime:time,errors},null,2));console.log('PASS',checks);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
