const {chromium}=require('D:/CodexData/HealthVerse/npm-cache/_npx/31e32ef8478fbf80/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const p=await b.newPage();await p.addInitScript(()=>{localStorage.setItem('healthverse.fairy.voice','off');const A=Audio;window.clips=[];window.Audio=function(s){const a=new A(s);window.clips.push(a);return a;};});
await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp#reflection-example');
await p.waitForFunction(()=>document.querySelector('[data-r=scene] video')?.readyState>=2);
await p.evaluate(async()=>{window.fairyTest=await import('../assets/js/fairy-speech.mjs?v=fairy57');window.fairyTest.speakFairy('头颈倾角偏大，往回调一点。');});
await p.waitForFunction(()=>window.clips.some(a=>a.currentTime>.1),{},{timeout:15000});
const src=await p.evaluate(()=>window.clips.at(-1).src);assert(src.includes('a6dde4cb970da72ac04cac6019183aa12d056cf60cefd887fb1ebf02adfb476d'));
await p.evaluate(()=>window.fairyTest.stopFairyVoice());assert(await p.evaluate(()=>window.clips.every(a=>a.paused)));
await p.locator('[data-r=next]').click();const start=await p.locator('[data-r=scene] video').evaluate(v=>v.currentTime);
await p.locator('[data-r=continue]').click();
await p.waitForFunction(t=>{const v=document.querySelector('[data-r=scene] video');return v.currentTime>t+.3&&v.paused},start,{timeout:45000});
assert(await p.locator('[data-r=teachingCard]').isVisible());
fs.writeFileSync('D:/CodexData/HealthVerse/temp-artifacts/fairy57/voice-qa.json',JSON.stringify({exactTextAudio:true,stop:true,nextCuePauses:true,src},null,2));console.log('PASS exact cached speech, stop, continuous playback to next cue');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});

