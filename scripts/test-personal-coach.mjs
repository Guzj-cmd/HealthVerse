import assert from 'node:assert/strict';
import { Capture, compare, features, checkExample, delayFor } from '../src/main/webapp/assets/pose-profile.mjs';
import { estimate } from '../src/main/webapp/assets/eye-distance.mjs';

function sample(y) {
  const points=[];
  for(const [i,x,v] of [[0,.5,y+.05],[2,.46,y],[5,.54,y],[11,.30,.60],[12,.70,.60]])
    points[i]={x,y:v};
  return features(points,640,360);
}
const good=sample(.23), change=sample(.42);
assert.equal(features([],640,360),null);
assert.ok(checkExample(good,[],good));
assert.equal(checkExample(good,[],change),'');
const profile={base:good,examples:[{...change,label:'SLUMP'}]};
assert.equal(compare(profile,good),'BASE');
assert.equal(compare(profile,change),'SLUMP');
assert.equal(compare(profile,{...good,aspect:1}),'MOVED');
const capture=new Capture();
for(let i=0;i<25;i++)assert.ok(!capture.feed(i/10,good).done);
capture.feed(2.5,null);
for(let i=0;i<30;i++)assert.ok(!capture.feed(3+i/10,good).done);
assert.deepEqual(capture.feed(6,good).sample,good);
assert.equal(delayFor({goal:'focus'},'SLUMP'),12);
assert.equal(delayFor({delay:0},'SLUMP'),0);
const frame={w:640,h:360,eyes:[.5,.5],span:50};
const ref={mode:'front',w:640,h:360,span:40,cm:50};
assert.equal(estimate(ref,frame).cm,40);
assert.equal(estimate(ref,{...frame,span:null}),null);
assert.equal(estimate(ref,{...frame,w:960}),null);
assert.equal(estimate({...ref,mode:'side',point:[.5,.75],pixels:150},frame).cm,30);
console.log('Personal profile, timing, missing evidence and calibrated distance checks passed.');
