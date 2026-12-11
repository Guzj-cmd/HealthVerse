import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../src/main/webapp/assets/js/wellbeing-core.mjs';

test('settings accept skipped dimensions and reject invalid ranges and timer values',()=>{
  assert.deepEqual(C.validateProfile({screenHeight:'',bookLength:''}).errors,{});
  assert.equal(C.validateProfile({screenHeight:''}).profile.screenHeight,null);
  assert.ok(C.validateProfile({screenMin:80,screenMax:40}).errors.screenMax);
  assert.equal(C.validateProfile({workMinutes:''}).profile.workMinutes,40);
  assert.ok(C.validateProfile({restMinutes:0}).errors.restMinutes);
  assert.ok(C.validateProfile({workMinutes:1.5}).errors.workMinutes);
  assert.ok(C.validateProfile({bookLength:'nope'}).errors.bookLength);
});
test('declining questions clears previous dimensions and restores explicit preference defaults',()=>{
  const skipped=Object.keys(C.DEFAULT_PROFILE);
  const saved=C.validateProfile({headWidth:15,screenWidth:31,referenceLength:20,baselineDistance:60,workMinutes:99,cameraFov:70,skipped});
  assert.deepEqual(saved.errors,{});
  for(const key of ['headWidth','screenWidth','referenceLength','baselineDistance','cameraFov'])assert.equal(saved.profile[key],null);
  assert.equal(saved.profile.workMinutes,40);assert.equal(saved.profile.restMinutes,2);
  const reloaded=C.validateProfile(JSON.parse(JSON.stringify(saved.profile))).profile;
  assert.equal(reloaded.headWidth,null);assert.deepEqual(reloaded.skipped,skipped);
  assert.equal(C.validateProfile({}).profile.referenceLength,null);
});
test('partially skipped ranges flag an editable answer and optional dimensions validate',()=>{
  assert.ok(C.validateProfile({screenMin:90,skipped:['screenMax']}).errors.screenMin);
  assert.ok(C.validateProfile({screenMax:30,skipped:['screenMin']}).errors.screenMax);
  assert.deepEqual(C.validateProfile({headWidth:'',cameraFov:'',screenWidth:'',bookWidth:''}).errors,{});
  assert.ok(C.validateProfile({headWidth:0}).errors.headWidth);assert.ok(C.validateProfile({cameraFov:180}).errors.cameraFov);
  assert.equal(C.preferredReference({screenWidth:31},'screen'),'screenWidth');
  assert.equal(C.preferredReference({bookWidth:21},'book'),'bookWidth');
  assert.equal(C.preferredReference({},'book'),'referenceLength');
});
test('head-width approximation requires both dimensions and stable, visible head spans',()=>{
  const samples=Array.from({length:20},()=>({span:.12,headSpan:.2,pitch:.55}));
  const calibration=C.calibrateFaceFromWidth(samples,15,90);
  assert.ok(Math.abs(calibration.cm-37.5)<1e-10);
  assert.ok(Math.abs(C.screenDistance({span:.12,headSpan:.1,pitch:.55},calibration)-75)<1e-10);
  assert.equal(C.calibrateFaceFromWidth(samples,null,90),null);
  assert.equal(C.calibrateFaceFromWidth(samples,15,null),null);
  assert.equal(C.calibrateFaceFromWidth(samples.map(s=>({...s,headSpan:0})),15,90),null);
  assert.equal(C.calibrateFaceFromWidth([...samples,{headSpan:.3,pitch:.55}],15,90),null);
  assert.equal(C.screenDistance({headSpan:.2,pitch:.7},calibration),null);
});
test('front distance requires stable calibration and rejects pose changes',()=>{
  const samples=Array.from({length:20},()=>({span:.20,pitch:.55}));
  assert.equal(C.calibrateFace(samples.slice(0,4),60),null);
  assert.equal(C.calibrateFace([...samples,{span:.3,pitch:.55}],60),null);
  const baseline=C.calibrateFace(samples,60);
  assert.equal(C.screenDistance({span:.24,pitch:.55},baseline),50);
  assert.equal(C.screenDistance({span:.12,pitch:.55},baseline),100);
  assert.equal(C.screenDistance({span:.20,pitch:.7},baseline),null);
  assert.equal(C.screenDistance(null,baseline),null);
  assert.equal(C.screenDistance({span:.2,pitch:.55},null),null);
});
test('planar distance uses pixel aspect ratio, known reference length and real markers',()=>{
  const marks=[{x:.1,y:.2},{x:.3,y:.2},{x:.5,y:.6}];
  assert.equal(C.planeDistance({x:.5,y:.2},marks,20,1000,500),20);
  assert.equal(C.planeDistance({x:.5,y:.2},marks,20,2000,1000),20);
  assert.equal(C.planeDistance(null,marks,20,1000,500),null);
  assert.equal(C.planeDistance({x:.5,y:.2},marks.slice(0,2),20,1000,500),null);
  assert.equal(C.planeDistance({x:.5,y:.2},[marks[0],marks[0],marks[2]],20,1000,500),null);
  assert.equal(C.distanceBand(20,25,45),'near');assert.equal(C.distanceBand(null,25,45),'unknown');
});
test('valid seconds exclude missing observations, pauses, backward seeks and long jumps',()=>{
  const r=C.blankRecord('1','posture','camera');
  C.addSample(r,{time:0,valid:true,neutral:true});
  C.addSample(r,{time:1,valid:true,neutral:true});
  C.addSample(r,{time:2,valid:false});
  C.addSample(r,{time:3,valid:true});
  C.addSample(r,{time:50,valid:true});
  C.addSample(r,{time:0,valid:true});
  C.addSample(r,{time:1,valid:true});
  assert.equal(r.seconds,2);assert.equal(r.neutralSeconds,1);
});
test('timer catches a delayed tick once and never starts rest automatically',()=>{
  let t=C.createTimer({...C.DEFAULT_PROFILE,workMinutes:1,restMinutes:1},0,'one');
  let r=C.advanceTimer(t,120000);t=r.timer;
  assert.equal(t.phase,'due');assert.equal(r.events.length,1);assert.equal(r.events[0].seconds,60);
  assert.equal(r.events[0].endedAt,60000);
  assert.equal(C.advanceTimer(t,200000).events.length,0);
  t=C.restTimer(t,200000);r=C.advanceTimer(t,265000);
  assert.equal(r.timer.phase,'complete');assert.equal(r.events[0].module,'break');
  assert.equal(C.advanceTimer(r.timer,300000).events.length,0);
});
test('pause and reload exclude paused time, early end does not award a rest',()=>{
  let t=C.createTimer({...C.DEFAULT_PROFILE,workMinutes:1,restMinutes:1},0,'two');
  t=C.pauseTimer(t,10000).timer;assert.equal(t.remainingMs,50000);
  t=JSON.parse(JSON.stringify(t));t=C.resumeTimer(t,100000);
  const early=C.finishTimer(t,110000);assert.equal(early.events[0].seconds,20);assert.equal(early.timer,null);
  t=C.advanceTimer(t,150000).timer;t=C.restTimer(t,150000);
  assert.equal(C.finishTimer(t,160000).events.length,0);
});
test('ranking excludes imported videos and caps progress instead of rewarding prolonged sitting',()=>{
  const records=[{...C.blankRecord('a','posture','camera'),day:'2026-12-11',seconds:1200},
    {...C.blankRecord('b','distance','camera'),day:'2026-12-11',seconds:99999},
    {id:'c',day:'2026-12-10',module:'posture',source:'file',seconds:999999},
    ...Array.from({length:6},(_,i)=>({id:'r'+i,day:'2026-12-11',module:'break',source:'timer',seconds:120,completed:true}))];
  const rank=C.dailyRanking(records,20);assert.equal(rank.length,1);assert.equal(rank[0].score,100);
  assert.deepEqual(C.dailyRanking([],20),[]);
});
