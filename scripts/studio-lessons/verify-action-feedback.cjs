const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage({viewport:{width:1500,height:1150}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const out=process.env.HV_EVIDENCE_DIR||__dirname;
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.locator('.nav-item[data-view=studio]').click();await p.waitForSelector('#studioObjectPicker');
 if(process.env.HV_BEFORE){await p.locator('#studioHint').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'action-feedback-before.jpg')});return;}
 const messages=[];
 await p.locator('[data-pick-object=neck]').click();
 const notice=p.locator('#studioActionNotice');
 let seq=0;
 for(let i=0;i<3;i++){
  await p.locator('[data-nudge="1"]').click();await p.waitForFunction(n=>+document.querySelector('#studioActionNotice').dataset.update>n,seq);
  seq=+(await notice.getAttribute('data-update'));const text=await notice.textContent();assert(text.includes('方向反了'),text);messages.push(text);
 }
 await p.locator('[data-nudge="-1"]').click();await p.waitForFunction(n=>+document.querySelector('#studioActionNotice').dataset.update>n,seq);
 assert(!(await notice.textContent()).includes('方向反了'));
 await p.locator('#studioRange').evaluate(e=>{e.value=e.max;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));});await p.waitForTimeout(150);
 for(let i=0;i<2;i++){seq=+(await notice.getAttribute('data-update'));await p.locator('[data-nudge="1"]').click();await p.waitForFunction(n=>+document.querySelector('#studioActionNotice').dataset.update>n,seq);assert((await notice.textContent()).includes('已到调整范围'));}
 let collisionDirection=null;
 for(const [group,key,edge]of [['desk','desk','min'],['desk','deskDistance','min'],['chair','chairZ','max'],['screen','screen','min']]){
  await p.locator('#lessonRetry').click();await p.locator('[data-pick-object='+group+']').click();await p.locator('#studioPart').selectOption(key);
  await p.locator('#studioRange').evaluate((e,edge)=>{e.value=e[edge];e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},edge);await p.waitForTimeout(150);
  if((await notice.textContent()).includes('碰到物体')){collisionDirection=edge==='min'?-1:1;break;}
 }
 assert.notEqual(collisionDirection,null,'a real contact limit must report a collision');
 seq=+(await notice.getAttribute('data-update'));await p.locator('[data-nudge="'+collisionDirection+'"]').click();await p.waitForFunction(n=>+document.querySelector('#studioActionNotice').dataset.update>n,seq);assert((await notice.textContent()).includes('碰到物体'));
 await p.locator('#lessonRetry').click();await p.locator('[data-pick-object=neck]').click();await p.locator('[data-nudge="1"]').click();await p.waitForTimeout(150);
 await p.locator('#studioActionNotice').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'action-feedback-after.jpg')});
 await p.locator('#studioScene').scrollIntoViewIfNeeded();
 const canvas=p.locator('#studioScene canvas'),rect=await canvas.boundingBox();seq=+(await notice.getAttribute('data-update'));
 await p.mouse.click(rect.x+15,rect.y+15);await p.waitForFunction(n=>+document.querySelector('#studioActionNotice').dataset.update>n,seq);assert((await notice.textContent()).includes('没有选中对象'));
 const text=await p.locator('[data-screen=studio]').innerText();for(const unwanted of ['碰撞保护已开启','已依据','未可靠观测','可撤销','本次调整了什么','点人体或家具来选中'])assert(!text.includes(unwanted),unwanted);
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#reflection-example');await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);await p.locator('[data-r=next]').click();await p.locator('[data-r=teachPractice]').click();await p.waitForFunction(()=>document.querySelector('#lessonSelect')?.value==='source');
 const source=await p.locator('[data-screen=studio]').innerText();assert(!source.includes('已依据'));assert(!source.includes('未可靠观测'));assert(!source.includes('三维关键点'));
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'action-feedback-qa.json'),JSON.stringify({messages,checks:['everyWrongClick','improvingStepNotWrong','repeatedRangeLimit','repeatedCollision','technicalTextRemoved','sourceTechnicalTextRemoved','emptyClickGuidance'],errors},null,2));console.log('PASS per-action feedback and clean practice text');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
