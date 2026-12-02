
const {chromium}=require(process.env.HV_PLAYWRIGHT_MODULE||'playwright'),assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
 const p=await b.newPage({viewport:{width:1500,height:1100}});p.setDefaultTimeout(60000);const errors=[];p.on('pageerror',e=>errors.push(e.stack));
 await p.addInitScript(()=>{window.__observations=[];window.addEventListener('hv-live-observation',e=>__observations.push(e.detail));});
 await p.goto('http://localhost:8080/HealthVerse_Submission/public/index.jsp');if(process.env.HV_REAL_VIDEO)await p.locator('#videoFileInput').setInputFiles(process.env.HV_REAL_VIDEO);else await p.locator('#sampleVideoBtn').click();
 await p.waitForFunction(()=>window.__observations.length>=3);await p.locator('#coachStart').click();
 let ended=false;for(let i=0;i<60;i++){await p.waitForTimeout(1000);if(i%10===0)console.log(await p.locator('#coachStatus').textContent());ended=await p.locator('#visionVideo').evaluate(v=>v.ended);if(ended)break;}
 assert(ended,'the entire real clip must finish');const obs=await p.evaluate(()=>window.__observations);
 assert(obs.length>50);assert(obs.every(o=>o.mode==='file'));const key=await p.evaluate(()=>JSON.parse(localStorage.getItem('healthverse.study.coach.v1')||'{}'));
 assert.equal((key.days||[]).length,0,'imported video must not create personal habit data');assert.equal(errors.length,0,errors.join('\n'));
 const out=process.env.HV_EVIDENCE_DIR||__dirname,suffix=process.env.HV_CASE||'video';fs.writeFileSync(path.join(out,'coach-real-'+suffix+'-qa.json'),JSON.stringify({source:process.env.HV_REAL_VIDEO||'existing 30.139s public workspace example; real decoder and pose inference; no injected events',frames:obs.length,first:obs[0].time,last:obs.at(-1).time,usable:obs.filter(o=>o.points.length).length,finished:ended,errors},null,2));
 fs.writeFileSync(path.join(out,'coach-real-'+suffix+'-observations.json'),JSON.stringify(obs));
 await p.locator('#studyCoach').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'coach-real-'+suffix+'.jpg')});console.log('PASS full real video; '+obs.length+' observations; personal stats remain empty');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

