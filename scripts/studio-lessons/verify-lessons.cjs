
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
const p=await b.newPage({viewport:{width:1500,height:1150}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>{errors.push(e.stack);console.log(e.stack)});
await p.addInitScript(()=>window.addEventListener('hv-studio-state',e=>{window.__state=e.detail;(window.__states??=[]).push(e.detail)}));
await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.locator('.nav-item[data-view=studio]').click();await p.waitForSelector('#lessonTitle');await p.waitForTimeout(600);
const starts={},results=[];const baseline=await p.evaluate(()=>window.__states.filter(s=>s.values.neck===0&&s.values.lean===0&&s.values.trunk===0).at(-1).values);console.log('BASE',baseline);
for(const id of ['screen','reach','align','feet']){
await p.locator('#lessonSelect').selectOption(id);await p.waitForTimeout(300);
starts[id]=await p.evaluate(()=>window.__state);console.log(id,'START',JSON.stringify(starts[id]));
await p.locator('#lessonSubmit').click();console.log('initial',await p.locator('#lessonFeedback').textContent(),await p.locator('#lessonChecks').innerText());
await p.locator('#mainContent').evaluate(e=>e.scrollTop=0);await p.screenshot({path:__dirname+'/lesson-'+id+'-before.jpg'});
const v=starts[id].values;const targets=id==='screen'?{screen:baseline.screen,neck:baseline.neck}:id==='reach'?{deskDistance:v.deskDistance-28}:id==='align'?{deskX:v.deskX-28,lean:v.lean-16}:{seat:v.seat-8,desk:v.desk-8};
for(const[k,value]of Object.entries(targets)){
 await p.locator('#studioPart').selectOption(k);
 await p.locator('#studioRange').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},value);await p.waitForTimeout(100);
 console.log('step',k,await p.locator('#lessonSteps').textContent(),await p.locator('#studioValue').textContent(),await p.locator('#studioCollisionStatus').textContent());
}
await p.locator('#lessonSubmit').click();const res={id,feedback:await p.locator('#lessonFeedback').textContent(),checks:await p.locator('#lessonChecks').innerText(),values:await p.evaluate(()=>window.__state.values)};results.push(res);console.log(JSON.stringify(res));assert(res.feedback.includes('本关完成'),id+' must be solvable');
await p.locator('#mainContent').evaluate(e=>e.scrollTop=0);await p.screenshot({path:__dirname+'/lesson-'+id+'-after.jpg'});
}
fs.writeFileSync(__dirname+'/lesson-probe.json',JSON.stringify({starts,results,errors},null,2));assert.equal(errors.length,0);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});

