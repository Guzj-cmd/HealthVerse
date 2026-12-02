
import assert from 'node:assert/strict';
import {CoachTracker,POSTURE,normalizePose,classifyPosture} from '../../src/main/webapp/assets/js/coach-posture.mjs';
const pts=(dy=0,tilt=0)=>Array.from({length:33},(_,i)=>i===0?{x:.5,y:.25+dy,visibility:1}:i===11?{x:.65,y:.5+tilt,visibility:1}:i===12?{x:.35,y:.5-tilt,visibility:1}:{x:.5,y:.7,visibility:1});
let clock=0,session=1,t;
function feed(points=pts(),delta=200){clock+=delta;return t.step({points,time:clock/1000,stamp:clock,session,mode:'camera',delayMs:5000});}
function ready(){t=new CoachTracker();t.calibrate();for(let i=0;i<27;i++)feed();assert(t.baseline);assert(!t.calibrating);}
ready();let alerts=0;
for(let i=0;i<60;i++)if(feed(pts(.08)).alert)alerts++;
assert.equal(alerts,1,'one alert per sustained episode');
assert.equal(feed([]).kind,POSTURE.UNKNOWN);assert.equal(feed(pts(.08)).dt,0);
for(let i=0;i<5;i++)assert(!feed(pts(.08)).alert,'occlusion cannot preserve pending duration');
t.interrupt();assert.equal(feed(pts(.08)).dt,0);
assert(!feed(pts(.08),5000).alert,'large elapsed gaps do not count');
ready();for(let i=0;i<35;i++)feed(pts(.08));
let recovered=false;for(let i=0;i<9;i++)recovered ||= feed().recovered;assert(recovered);
session++;assert.equal(feed().dt,0);
ready();const points=pts();points[11].visibility=.1;assert.equal(feed(points).kind,POSTURE.UNKNOWN);
assert.equal(classifyPosture(null,t.baseline),POSTURE.UNKNOWN);
ready();const reframed=pts().map(p=>({...p,x:p.x+.3}));assert(feed(reframed).reframe);assert.equal(t.baseline,null);
t=new CoachTracker();t.calibrate();for(let i=0;i<40;i++)feed(pts(i%2?.12:0));assert.equal(t.baseline,null,'unstable reference rejected');
const side=pts();side[11].x=.51;side[12].x=.49;assert.equal(normalizePose(side),null);
console.log('PASS continuous episodes, missing evidence, pause/seek gaps, stable calibration, reframing and side views');

