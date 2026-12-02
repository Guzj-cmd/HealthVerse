const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch(process.env.HV_BROWSER_EXECUTABLE?{executablePath:process.env.HV_BROWSER_EXECUTABLE}:{channel:'chrome'});try{
 const p=await b.newPage({viewport:{width:1500,height:1050}}),errors=[];
 p.setDefaultTimeout(20000);
 p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>window.addEventListener('hv-studio-state',e=>{window.__state=e.detail;(window.__states??=[]).push(e.detail)}));
 const out=process.env.HV_EVIDENCE_DIR||__dirname;fs.mkdirSync(out,{recursive:true});
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.locator('.nav-item[data-view=studio]').click();await p.waitForSelector('#studioObjectPicker');
 if(process.env.HV_BEFORE){await p.locator('[data-pick-object=neck]').click();await p.locator('[data-nudge="1"]').click();await p.waitForTimeout(200);await p.screenshot({path:path.join(out,'cards-before.jpg')});return;}
 const dialog=p.locator('#studioFeedbackCard');
 const wait=async(kind)=>{await p.waitForFunction(()=>document.querySelector('#studioFeedbackCard')?.open);if(kind)assert.equal(await dialog.getAttribute('data-kind'),kind);await p.waitForTimeout(350);};
 const close=async()=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#studioFeedbackCard').open);};
 const groups={screen:'screen',neck:'neck',deskDistance:'desk',deskX:'desk',lean:'torso',seat:'chair',desk:'desk'};
 const set=async(k,v)=>{await p.locator('[data-pick-object='+groups[k]+']').click();await p.locator('#studioPart').selectOption(k);await p.locator('#studioRange').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},v);await wait();};
 const baseline=await p.evaluate(()=>window.__states.filter(s=>s.values.neck===0&&s.values.lean===0&&s.values.trunk===0).at(-1).values);
 // Every wrong click reopens a centered modal, including repeated errors.
 await p.locator('[data-pick-object=neck]').click();
 for(let i=0;i<2;i++){await p.locator('[data-nudge="1"]').click();await wait('wrong');if(!i){
  const box=await dialog.boundingBox();assert(Math.abs(box.x+box.width/2-750)<2);assert(Math.abs(box.y+box.height/2-525)<2);
  const text=await dialog.innerText();await p.waitForTimeout(2000);assert.equal(await dialog.innerText(),text);await p.screenshot({path:path.join(out,'cards-wrong.jpg')});
 }await close();}
 await p.locator('[data-nudge="1"]').click();await wait('budget');assert((await dialog.innerText()).includes('3 步'));await p.screenshot({path:path.join(out,'cards-budget.jpg')});
 await dialog.locator('[data-feedback-action=undo]').click();await p.waitForTimeout(150);assert.equal(await dialog.evaluate(d=>d.open),false);assert((await p.locator('#lessonSteps').textContent()).includes('2 / 2'));await close();
 await p.locator('#lessonRetry').click();await p.locator('[data-pick-object=neck]').click();await p.locator('[data-nudge="-1"]').click();await wait('correct');await p.screenshot({path:path.join(out,'cards-correct.jpg')});await close();
 const results=[];
 for(const id of ['screen','reach','align','feet']){
  await p.locator('#lessonSelect').selectOption(id);await p.waitForTimeout(100);assert(!(await dialog.evaluate(d=>d.open)));
  const v=await p.evaluate(()=>window.__state.values);
  const targets=id==='screen'?{screen:baseline.screen,neck:baseline.neck}:id==='reach'?{deskDistance:v.deskDistance-28}:id==='align'?{deskX:v.deskX-28,lean:v.lean-16}:{seat:v.seat-8,desk:v.desk-8};
  const entries=Object.entries(targets);
  for(let i=0;i<entries.length;i++){await set(...entries[i]);if(i<entries.length-1)await close();}
  await wait('complete');assert((await dialog.innerText()).includes('通关成功'));results.push({id,text:await dialog.innerText()});
  if(id==='screen'){await p.screenshot({path:path.join(out,'cards-complete.jpg')});await dialog.locator('[data-feedback-action=next]').click();assert.equal(await p.locator('#lessonSelect').inputValue(),'reach');}else await close();
 }
 // Hints and manual checks use the same modal. No correctness/budget prose remains inline.
 await p.locator('#lessonRetry').click();await p.locator('#lessonHint').click();await wait('info');await close();await p.locator('#lessonSubmit').click();await wait('info');await close();
 for(const selector of ['#studioActionNotice','#lessonFeedback','#lessonChecks','#lessonHelp'])assert.equal(await p.locator(selector).count(),0);
 assert(!(await p.locator('[data-screen=studio]').innerText()).includes('超出预算'));
 // One drag with many input events stays one step and produces one feedback card.
 await p.locator('#lessonSelect').selectOption('screen');
 await p.locator('#studioRange').evaluate(e=>{e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));for(let i=25;i>=16;i--){e.value=i;e.dispatchEvent(new Event('input'));}e.dispatchEvent(new Event('change'));window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0}));});
 await wait();assert((await p.locator('#lessonSteps').textContent()).includes('1 / 2'));await close();
 // Mobile and reduced motion: centered, no overflow, no animation.
 await p.setViewportSize({width:390,height:844});await p.emulateMedia({reducedMotion:'reduce'});await p.locator('#lessonSubmit').click();await wait();
 const rect=await dialog.boundingBox();assert(rect.x>=0&&rect.x+rect.width<=390&&rect.y>=0&&rect.y+rect.height<=844);
 assert.equal(await dialog.evaluate(d=>getComputedStyle(d).animationName),'none');await p.screenshot({path:path.join(out,'cards-mobile.jpg')});await close();
 await p.setViewportSize({width:1500,height:1050});await p.emulateMedia({reducedMotion:'no-preference'});
 await p.locator('#lessonSelect').selectOption('screen');await p.locator('[data-pick-object=neck]').click();await p.locator('[data-nudge="1"]').click();await wait('wrong');
 await p.keyboard.press('Control+z');await p.waitForTimeout(150);assert.equal(await dialog.evaluate(d=>d.open),false);assert((await p.locator('#lessonSteps').textContent()).includes('0 / 2'));await close();
 console.log('redo');await p.keyboard.press('Control+y');await wait('wrong');assert((await p.locator('#lessonSteps').textContent()).includes('1 / 2'));await close();
 console.log('source route');await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#reflection-example');await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);await p.locator('[data-r=next]').click();await p.locator('[data-r=next]').click();
 console.log('source ready');const stamp=await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime);await p.locator('[data-r=teachPractice]').click();await p.waitForFunction(()=>document.querySelector('#lessonSelect')?.value==='source');
 console.log('practice ready');await p.locator('[data-pick-object=torso]').click();await p.locator('#studioPart').selectOption('lean');await p.locator('#studioRange').evaluate(e=>{e.value=Number(e.value)===0?1:0;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));});await wait();assert.equal(await dialog.getAttribute('data-kind'),'complete');
 await dialog.locator('[data-feedback-action=return]').click();await p.waitForFunction(t=>Math.abs(document.querySelector('[data-r=scene] video')?.currentTime-t)<.04,stamp);assert(await p.locator('[data-r=scene] video').evaluate(v=>v.paused));
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'cards-qa.json'),JSON.stringify({checks:['centeredPersistentModal','repeatedWrongClicks','budgetUndo','correctStep','fourAutoCompletions','nextLesson','hintAndManualCheckModalOnly','noInlineFeedback','singleDragSingleStep','mobileFit','reducedMotion','keyboardUndoRedoCards','sourceCompletionReturnsToOriginal'],results,errors},null,2));console.log('PASS centered cards, all states, automatic completion, responsive and motion preferences');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
