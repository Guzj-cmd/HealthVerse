import assert from 'node:assert/strict';
import limbObservation from '../src/main/webapp/assets/js/reflection-limb-observation.js';
import {prepareLimbPlayback} from '../src/main/webapp/assets/js/reflection-limb-playback.mjs';
import {readFile} from 'node:fs/promises';
import {prepareWalking} from '../src/main/webapp/assets/js/reflection-walk.mjs';
import {trackSubject} from '../src/main/webapp/assets/js/reflection-subject.mjs';
import {playbackStep,elapsedSourceTime} from '../src/main/webapp/assets/js/reflection-clock.mjs';

import {withMediaBounds,sampleIndexAt} from '../src/main/webapp/assets/js/reflection-time-axis.mjs';
import {prepareFrameFeedback} from '../src/main/webapp/assets/js/reflection-frame-feedback.mjs';

const url=new URL('../src/main/webapp/assets/examples/workspace-scene.json',import.meta.url);
const source=JSON.parse(await readFile(url,'utf8'));
const masked=structuredClone(source);
for(const f of masked){
  if(f.t>=2 && f.t<5){
    f.landmarks=[];f.worldLandmarks=[];f.personBox=null;f.faceObservation=null;
  }
}
trackSubject(masked);
const gap=masked.filter(f=>f.t>=2 && f.t<5);
assert(gap.every(f=>f.subjectVisible && f.subjectOpacity===1 && f.subjectVisibilityNote.includes('遮挡')));
trackSubject(source);
const exit=source.filter(f=>f.t>=29.53);
assert(exit.some(f=>f.subjectOpacity>0 && f.subjectOpacity<1));
assert(exit.every((f,i)=>!i || f.subjectOpacity<=exit[i-1].subjectOpacity));
assert.equal(exit.at(-1).subjectVisible,false);
const sparse=[{t:0,landmarks:[]},{t:1,landmarks:[]}];
trackSubject(sparse);
assert(sparse.every(f=>!f.subjectVisible));
for(const speed of [.25,.5,1]){
  assert(playbackStep(850,speed,1/24)<=1/24);
  assert.equal(playbackStep(10,speed,1/24),.01*speed);
}
console.log('Passed: '+gap.length+' occluded frames, gradual exit, empty shot, bounded playback after stall.');

// A seated subject can remain occluded for longer than the original four-second cutoff.
const longer=structuredClone(source);
const covered=longer.filter(f=>f.t>=2 && f.t<9);
for(const f of covered)Object.assign(f,{landmarks:[],worldLandmarks:[],personBox:null,faceObservation:null});
trackSubject(longer);prepareFrameFeedback(longer);
assert.equal(covered.length,168);
assert(covered.every(f=>f.subjectOpacity===1 && f.feedbackIssues.length===0));
assert(longer[0].feedbackIssues.some(issue=>issue.region==='trunk'));

const later={...source[0],t:3};
const partial=withMediaBounds([later],8);
assert.equal(partial[0].subjectVisible,false);
assert.equal(partial.at(-1).t,8);
assert(partial[sampleIndexAt(partial,5)].coverageGap);
assert.equal(partial[sampleIndexAt(partial,5)].subjectVisible,false);
assert.equal(partial[sampleIndexAt(partial,5)].posture,null);
console.log('Passed: seven-second occlusion, frame feedback, partial source timeline.');

prepareFrameFeedback(source);
const cues=[...new Set(source.map(f=>f.readingCue?.start).filter(Number.isFinite))];
assert(cues.length>=2);
assert(cues.every((t,i)=>!i || t-cues[i-1]>=6));

function clippedExit(seated){
  return Array.from({length:16},(_,i)=>{
    const x=.28-.018*Math.min(i,10);
    const landmarks=[];
    if(i<=10)landmarks[23]=landmarks[24]={x,visibility:.9};
    return {t:i*.05,landmarks,personBox:{x:0,width:.25},subjectVisible:true,
      lateralOffset:x,forwardOffset:0,seatBlend:seated?1:0};
  });
}
const walking=clippedExit(false),sitting=clippedExit(true);
prepareWalking(walking);prepareWalking(sitting);
assert(walking.at(-1).lateralOffset<walking[10].lateralOffset);
assert(walking.at(-1).walk.phase>walking[10].walk.phase);
assert(sitting.at(-1).lateralOffset===sitting[10].lateralOffset);
assert(sitting.every(f=>f.walk.weight===0));
console.log('Passed: readable prompts, continued outward travel, no inferred walking while seated.');

const {missingRanges,restoreRanges,restoreSourceMotion,matchesLegacyWorkspace}=await import('../src/main/webapp/assets/js/reflection-source-gaps.mjs');
const archived=source.filter(f=>f.t<26.5),holes=missingRanges(archived,30.139);
assert(matchesLegacyWorkspace(archived,source));
assert(!matchesLegacyWorkspace(archived.map(f=>({...f,roomPalette:{}})),source));
const recovered=restoreRanges(archived,source,holes);
assert.equal(recovered.length,source.length);
assert.equal(recovered[0],archived[0]);
assert(recovered.some(f=>f.t>28 && f.recoveredFromSource && f.landmarks.length));
assert(!recovered.at(-1).subjectVisible);
console.log('Passed: missing end repaired with source frames, unrelated and unsupported gaps stay unobserved.');

assert.equal(elapsedSourceTime(32,1),.032);
assert.equal(elapsedSourceTime(40,.5),.020);
assert(Math.abs(elapsedSourceTime(2500,1)-1/15)<1e-12);
assert(Math.abs(elapsedSourceTime(240,.25)-1/60)<1e-12);

const legacyFrames=archived.filter((_,i)=>i%6===0).map(f=>({...f,sceneObservation:{local:true}}));
const nativeSequence=restoreSourceMotion(legacyFrames,source,missingRanges(legacyFrames,30.139));
assert.deepEqual(nativeSequence.map(f=>f.t),source.map(f=>f.t));
assert(nativeSequence.every((f,i)=>f.worldLandmarks===source[i].worldLandmarks));
assert.equal(nativeSequence.filter(f=>f.sceneObservation?.local).length,legacyFrames.length);
assert(legacyFrames.every(f=>!f.recoveredFromSource));
console.log('Passed: sparse archive keeps local scene observations on one native motion clock.');

const {stanceOffset}=await import('../src/main/webapp/assets/js/reflection-walk.mjs');
for(const [side,start] of [[0,.30],[1,.80]]){
  // The contacting foot cancels the forward root movement during stance.
  assert(Math.abs(stanceOffset(start+.35,side)-stanceOffset(start+.10,side)+.94*.25)<1e-9);
  assert(Math.abs(stanceOffset(start-1e-6,side)-stanceOffset(start+1e-6,side))<.00001);
}


{
  // A drifting prediction over identical pixels is not a moving wrist.
  const width=192,original=new Uint8Array(width*144),moved=original.slice();
  const points=x=>Array.from({length:33},(_,i)=>({x:(i===15?x:50)/width,y:.5,visibility:.95}));
  for(let y=68;y<=76;y++)for(let x=46;x<=54;x++){
    const intensity=80+(x*y)%174;original[y*width+x]=intensity;moved[y*width+x+8]=intensity;
  }
  const previous={time:0,gray:original,points:points(50)};
  assert.equal(limbObservation.measure(previous,original,points(58),.2)[15],0);
  assert.ok(limbObservation.measure(previous,moved,points(58),.2)[15]>.6);
  assert.deepEqual(limbObservation.measure(previous,moved,points(58),1),{});
  const seated=Array.from({length:24},(_,i)=>({
    t:i/24,seatBlend:1,landmarks:points(50),
    personBox:{x:.1,y:.05,width:.6,height:.31},limbPixels:{body:1},
    lateralOffset:0,forwardOffset:0
  }));
  prepareLimbPlayback(seated);
  assert.equal(seated[12].limbPlayback.legs[0].visible,0);
  assert.equal(seated[12].limbPlayback.legs[1].upper,0);
  const raised=seated.map((f,i)=>{
    const pts=points(50);
    pts[11].y=.25;pts[23].y=.60;pts[25].y=.39;
    pts[27].visibility=.08;
    return {...f,personBox:{x:0,y:0,width:1,height:1},landmarks:pts,
      limbPixels:{body:18,25:i===5?.9:0}};
  });
  prepareLimbPlayback(raised);
  assert.ok(raised[12].limbPlayback.legs[0].raised>.8);
  assert.equal(raised[12].limbPlayback.legs[0].visible,0);
  assert.equal(raised[12].limbPlayback.legs[1].raised,0);
}
console.log('Passed: static pixels, visible wrist movement, expired observations and occluded seated legs.');
