import assert from 'node:assert/strict';
import {Sequence,anchors} from '../src/main/webapp/assets/live-evidence.mjs';
import {dimensions,Observations} from '../src/main/webapp/assets/pose-observations.mjs';
import {stories,cuts,scenes} from '../src/main/webapp/assets/pose-lessons.mjs';

const posture=label=>({label,confidence:.96});
const q=new Sequence();
for(let t=0;t<5;t++)assert.equal(q.update(t,posture('TLF')).alert,false);
assert.equal(q.update(5,posture('TLF')).alert,true);
assert.equal(q.update(5,posture('TLF')).delta,0);
assert.equal(q.update(5.1,posture('TUP')).recovery.alert,true);
q.update(6,posture('TLR'));
q.feedback('mute');
for(let t=7;t<=13;t++)assert.equal(q.update(t,posture('TLR')).alert,false);
q.update(14,null);
assert.equal(q.update(15,posture('TLF')).elapsed,0);
assert.equal(q.update(10,posture('TLF')).elapsed,0);
assert.equal(q.update(20,posture('TLF')).elapsed,0);

const p=[];
const point=(x,y,z=0)=>({x,y,z,visibility:.9});
p[2]=point(.15,.3);p[5]=point(.17,.3);
p[7]=point(.12,.3);p[8]=point(.2,.3);
p[11]=point(.1,.5);p[12]=point(.22,.5);
p[13]=point(.15,.7);p[15]=point(.35,.7);
const screen={id:'one',score:.8,hits:3,type:'screen',box:{width:.2,height:.4},center:{x:.66,y:.3}};
const measure=(objects=[screen])=>dimensions(p,anchors(p),objects,1000,600);
assert.equal(measure().target.pixels,500);
assert.equal(measure().tilt,null);
assert.ok(measure().arm);
assert.equal(measure([screen,screen]).target,undefined);
assert.equal(measure([{...screen,hits:1}]).target,undefined);
const obs=new Observations();
for(const t of [0,.3,.6,1])assert.equal(obs.read(measure(),t),null);
p[2].x+=.16;p[5].x+=.16;
assert.equal(obs.read(measure(),1.3),'NEAR');
assert.equal(obs.read(measure([{...screen,id:'two'}]),1.6),null);
p[23]=point(.1,.85);p[24]=point(.22,.85);
p[11].z=.35;p[12].z=-.35;
assert.equal(measure().shoulderTilt,null);
assert.equal(measure().tilt,0);
for(const [name,,variants] of scenes){
  assert.equal(stories[name].length,variants.length);
  for(const cues of stories[name])assert.equal(cues.length,cuts.length-1);
}
console.log('Passed timing, feedback, occlusion, multiple targets, distance change, side view and lesson coverage.');