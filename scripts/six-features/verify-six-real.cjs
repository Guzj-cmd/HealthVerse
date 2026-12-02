
const{chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{const p=await b.newPage({viewport:{width:1500,height:1100}});p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.HV_BASE_URL||'http://localhost:8080/HealthVerse_Submission/public/index.jsp');await p.locator('#tourBtn').click();await p.getByRole('button',{name:'用示例体验观察',exact:true}).click();await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
await p.locator('[data-r=seek]').evaluate(e=>{e.value=12.37;e.dispatchEvent(new Event('input'));});await p.waitForTimeout(300);await p.locator('[data-practice]').click();await p.waitForFunction(()=>document.querySelector('#studioSourcePoseStatus')?.textContent.includes('已依据'));await p.locator('#studioPart').selectOption('neck');await p.locator('#studioRange').evaluate(e=>{e.value=5;e.dispatchEvent(new Event('input'));});
await p.locator('.nav-item[data-view=judgment]').click();
for(const[k,v]of Object.entries({screenX:0,screenHeight:38,chairX:0,chairZ:88,mouseX:25,mouseZ:18}))await p.locator('[data-layout='+k+']').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));},v);
await p.locator('#learningTaskSubmit').click();
const choose=p.waitForEvent('filechooser');await p.getByRole('button',{name:'导入调整后的新片段',exact:true}).click();await(await choose).setFiles(process.env.HV_VIDEO_FIXTURE||__dirname+'/kitchen-transfer-5s.mp4');
for(let i=0;i<240;i++){await p.waitForTimeout(2500);const text=await p.locator('#journeyStatus').textContent();const progress=await p.locator('#reflectionImportStatus').count()?await p.locator('#reflectionImportStatus').textContent():await p.locator('#reflectionFrameTiming').textContent();if(i%4===0)console.log(i,progress,text);if(text.includes('已获得新片段证据')||text.includes('还不足以验证')||text.includes('失败'))break;}
console.log('Final:',await p.locator('#learningJourney').innerText());
const archive=await p.evaluate(async()=>{const records=await ReflectionStore.list();return {records,frames:records[0]?await ReflectionStore.frames(records[0].id):[]};});fs.writeFileSync(__dirname+'/six-real-archive.json',JSON.stringify(archive));
assert((await p.locator('#journeyStatus').textContent()).includes('已获得新片段证据'));
await p.getByRole('button',{name:'保存我的尝试',exact:true}).click();assert((await p.locator('#journeyStatus').textContent()).includes('请填写'));
await p.locator('#journeyAction').fill('测试流程记录：用独立公开视频验证导入、推理和保存，不代表本人健康改善。');await p.locator('#journeyFeeling').selectOption('还不确定');await p.locator('#journeyConfirm').check();await p.getByRole('button',{name:'保存我的尝试',exact:true}).click();assert((await p.locator('#journeyStatus').textContent()).includes('已保存'));
await p.getByRole('button',{name:'查看我的记录',exact:true}).click();await p.waitForTimeout(500);await p.locator('#learningAttempts').scrollIntoViewIfNeeded();await p.screenshot({path:__dirname+'/six-memory-real.jpg'});
const records=await p.evaluate(()=>JSON.parse(localStorage.getItem('healthverse.learning.attempts.v1')));assert.equal(records.length,1);assert(records[0].verification.observed>0);
await p.reload();await p.locator('.nav-item[data-view=memory]').click();assert.equal(await p.locator('.hv-attempt-card').count(),1);await p.getByRole('button',{name:'回原片这一刻',exact:true}).click();await p.waitForFunction(()=>Math.abs(document.querySelector('[data-r=scene] video')?.currentTime-12.37)<.04);
await p.locator('.nav-item[data-view=memory]').click();await p.getByRole('button',{name:'删除这次尝试',exact:true}).click();assert.equal(await p.locator('.hv-attempt-card').count(),0);assert.equal(errors.length,0,errors.join(';'));
fs.writeFileSync(__dirname+'/six-real-qa.json',JSON.stringify({source:'independent public test clip; not clinical improvement evidence',verification:records[0].verification,checks:['realVideoDecodeAndInference','confirmationRequired','saved','reloadPersisted','exactReturn12.37','delete'],errors},null,2));console.log('PASS real analysis → confirmation → persistence → exact source return → delete');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});


