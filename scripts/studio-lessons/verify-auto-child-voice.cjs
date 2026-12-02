const {chromium}=require('D:/CodexData/HealthVerse/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const out='D:/CodexData/HealthVerse/temp-artifacts/fairy61';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),checks=[];page.setDefaultTimeout(60000);
 await page.addInitScript(()=>{
  localStorage.setItem('healthverse.fairy.voice','off');
  window.voiceStarts=[];
  const original=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){window.voiceStarts.push({time:performance.now(),duration:this.buffer?.duration,state:this.context.state});return original.apply(this,args);};
 });
 await page.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');
 await page.locator('[data-view=studio]').click();await page.waitForSelector('#studioObjectPicker');
 await page.evaluate(async()=>{const {createStudioFeedback}=await import('../assets/js/studio-feedback.mjs?v=fairy61');window.autoVoiceTest=createStudioFeedback(document.querySelector('[data-screen=studio]'),{id:'autoVoiceTest'});window.autoVoiceTest.show({type:'info',title:'头颈调整',text:'头颈倾角偏大，往回调一点。',actions:[{id:'close',label:'继续'}]});});
 await page.waitForFunction(()=>window.voiceStarts.length>0);
 const first=await page.evaluate(()=>window.voiceStarts[0]);assert(first.duration>2);assert.equal(first.state,'running');
 assert.equal(await page.locator('#autoVoiceTest input,#autoVoiceTest [data-fairy-listen]').count(),0);
 await page.screenshot({path:out+'/automatic-child-voice.png'});
 await page.waitForFunction(()=>!document.querySelector('#autoVoiceTest').open);
 checks.push('real cached child audio starts automatically despite legacy off preference; no voice selector; natural end closes card');
 // Closing must cancel speech while preparation is pending, not start stale audio later.
 await page.evaluate(()=>{window.autoVoiceTest.show({type:'info',title:'取消检查',text:'头颈倾角偏大，往回调一点。'});window.autoVoiceTest.close();});
 const count=await page.evaluate(()=>window.voiceStarts.length);await page.waitForTimeout(1500);assert.equal(await page.evaluate(()=>window.voiceStarts.length),count);checks.push('dismissed cue does not speak later');
 await page.locator('[data-view=demonstration]').click();await page.waitForFunction(()=>document.querySelector('#postureDemo')?.dataset.ready==='true');
 const before=await page.evaluate(()=>window.voiceStarts.length);
 await page.locator('[data-demo-cue="0"]').click();await page.waitForFunction(n=>window.voiceStarts.length>n,before);
 assert.equal(await page.locator('#demoVoice,#demoSpeak').count(),0);checks.push('demonstration cue automatically starts real child narration without choice');
 await page.locator('[data-view=judgment]').click();await page.waitForFunction(()=>!document.querySelector('[data-j=loading]'));
 assert.equal(await page.locator('.jq-fairy-intro input,.jq-fairy-intro [data-fairy-listen]').count(),0);
 assert.match(await page.locator('.jq-fairy-intro .fairy-voice-controls').textContent(),/童声|讲解/);checks.push('judgment automatically requests narration without selector');
 fs.writeFileSync(out+'/qa.json',JSON.stringify({checks,first,voiceStarts:await page.evaluate(()=>window.voiceStarts)},null,2));console.log(JSON.stringify({checks,first}));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
