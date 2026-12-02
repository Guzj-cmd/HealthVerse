const {chromium}=require('D:/CodexData/HealthVerse/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1600,height:1100}}),errors=[],checks=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const Audio=window.Audio;window.testAudio=[];window.Audio=function(src){const a=new Audio(src);window.testAudio.push(a);return a;};});
 await page.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp?v=lesson54#demonstration');
 await page.waitForSelector('#postureDemo[data-ready=true]',{timeout:90000});
 for(const task of ['computer','reading','writing']){
  await page.locator('[data-demo-task='+task+']').click();await page.locator('[data-demo-cue]').nth(2).click();
  await page.waitForFunction(()=>window.testAudio.at(-1)?.currentTime>.1,{timeout:15000});
  const a=await page.evaluate(()=>{const a=window.testAudio.at(-1);return {src:a.src,duration:a.duration,rate:a.playbackRate,playing:!a.paused,live:window.testAudio.filter(a=>!a.paused).length};});
  assert(a.src.includes('/audio/fairy/'));assert(a.duration>2&&a.duration<25);assert.equal(a.rate,1);assert.equal(a.live,1);checks.push({task,...a});
  const bubble=page.locator('#demoBubble');assert(await bubble.isVisible());assert.equal(await bubble.evaluate(e=>e.parentElement.id),'demoViewport');
  const p1=await page.locator('.demo-speech-tail path').getAttribute('d');await page.locator('[data-demo-view=front]').click();await page.waitForTimeout(900);const p2=await page.locator('.demo-speech-tail path').getAttribute('d');assert.notEqual(p1,p2,'mouth projection must follow orbit');
  await page.locator('#demoSpeak').click();await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.testAudio.filter(a=>!a.paused).length),1,'replay cannot overlap voices');
  await page.locator('#demoVoice').uncheck();assert.equal(await page.evaluate(()=>window.testAudio.filter(a=>!a.paused).length),0);await page.locator('#demoVoice').check();
 }
 await page.locator('[data-view=sense]').click();assert.equal(await page.evaluate(()=>window.testAudio.filter(a=>!a.paused).length),0);
 assert.deepEqual(errors,[]);fs.writeFileSync('D:/CodexData/HealthVerse/temp-artifacts/demo52/output/playwright/fairy-qa.json',JSON.stringify({checks,errors},null,2));console.log('PASS actual child audio, mouth-following bubble, replay and mute');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
