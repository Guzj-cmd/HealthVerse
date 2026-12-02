
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{const p=await b.newPage({viewport:{width:1500,height:1100}});p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(process.env.HV_BASE_URL||'http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.waitForSelector('#learningRoomEntry');
assert.equal(await p.locator('.view.active').getAttribute('data-screen'),'sense');assert(!(await p.locator('.hv-focus-controls').isVisible()));
for(const [id,view]of [['monitor','sense'],['records','memory'],['chair','studio']]){await p.locator('#learningRoomEntry').click();await p.locator('#learningRoom [data-room-object='+id+']').click();await p.waitForFunction(v=>document.querySelector('.view.active').dataset.screen===v,view);}
await p.locator('.nav-item[data-view=judgment]').click();await p.locator('#learningTaskSubmit').click();assert((await p.locator('.hv-task-status').textContent()).includes('需要调整'));
async function set(k,v){await p.locator('[data-layout='+k+']').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},v);}
for(const [k,v]of Object.entries({screenX:0,screenHeight:38,chairX:0,chairZ:88,mouseX:26,mouseZ:18}))await set(k,v);
assert.equal(await p.locator('[data-pass=true]').count(),4);await p.locator('#learningTaskSubmit').click();assert((await p.locator('.hv-task-status').textContent()).includes('方案满足'));
await set('mouseZ',25);await set('mouseX',-26);await p.locator('#learningTaskSubmit').click();assert((await p.locator('.hv-task-status').textContent()).includes('方案满足'));
await p.locator('#learningTaskUndo').click();assert.equal(await p.locator('[data-layout=mouseX]').inputValue(),'25');
await p.locator('#mainContent').evaluate(e=>e.scrollTop=0);await p.screenshot({path:__dirname+'/six-task-solved.jpg'});
await p.locator('#tourBtn').click();assert(await p.locator('#learningJourney').isVisible());assert(!(await p.getByRole('button',{name:'保存我的尝试',exact:true}).count()));
await p.getByRole('button',{name:'用示例体验观察',exact:true}).click();await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
await p.locator('[data-r=seek]').evaluate(e=>{e.value=12.37;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(300);
const before=await p.locator('[data-r=scene] video').evaluate(v=>{window.__originalVideo=v;v.pause();return v.currentTime;});
await p.locator('#expandReflectionVideo').click();await p.waitForTimeout(350);assert(await p.locator('[data-r=scene]').evaluate(e=>e.getBoundingClientRect().width>1200));await p.screenshot({path:__dirname+'/six-video-expanded.jpg'});
await p.keyboard.press('Escape');const after=await p.locator('[data-r=scene] video').evaluate(v=>({same:v===window.__originalVideo,t:v.currentTime,paused:v.paused}));assert(after.same);assert(Math.abs(after.t-before)<.03);assert(after.paused);
await p.locator('[data-practice]').click();await p.waitForFunction(()=>document.querySelector('#studioSourcePoseStatus')?.textContent.includes('已依据'));
await p.locator('#studioPart').selectOption('neck');await p.locator('#studioRange').evaluate(e=>{e.value=5;e.dispatchEvent(new Event('input'));});
await p.locator('.nav-item[data-view=judgment]').click();await p.locator('#learningTaskSubmit').click();await p.waitForTimeout(200);console.log('Journey',await p.locator('#learningJourney').innerText());
assert(await p.getByRole('button',{name:'导入调整后的新片段',exact:true}).isVisible());
await p.locator('#mainContent').evaluate(e=>e.scrollTop=0);await p.screenshot({path:__dirname+'/six-journey.jpg'});
assert.equal(errors.length,0,errors.join(';'));console.log('PASS navigation 3 routes, layout fail/2 valid solutions/undo, video identity/time, guided gating');fs.writeFileSync(__dirname+'/six-ui-qa.json',JSON.stringify({errors,before,after,checks:['navigation3','taskFail','twoSolutions','undo','videoIdentityTime','journeyGates']},null,2));
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});



