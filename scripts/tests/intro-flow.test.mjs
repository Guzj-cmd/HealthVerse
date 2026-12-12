import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntroFlow, INTRO_TIMING, workspaceHash} from '../../src/main/webapp/assets/js/intro-flow.mjs';

function scenario(reduced=false) {
  let now=0,nextId=0,navigations=0;
  const tasks=new Map(),phases=[];
  const flow=createIntroFlow({
    reduced,
    onPhase:phase=>phases.push(phase),
    navigate:()=>navigations++,
    setTimer:(fn,delay)=>{const id=++nextId;tasks.set(id,{fn,at:now+delay});return id;},
    clearTimer:id=>tasks.delete(id)
  });
  return {flow,phases,get navigations(){return navigations;},get pending(){return tasks.size;},
    advance(ms){
      const end=now+ms;
      for(;;){
        const due=[...tasks].filter(([,task])=>task.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
        if(!due)break;
        const [id,task]=due;now=task.at;tasks.delete(id);task.fn();
      }
      now=end;
    }
  };
}

test('assembly finishes before separation; the workspace opens only after an explicit start',()=>{
  const s=scenario();s.flow.play();
  assert.equal(s.flow.phase,'building');assert.equal(s.flow.enter(),false);
  s.advance(INTRO_TIMING.assembled-1);assert.equal(s.flow.phase,'building');
  s.advance(1);assert.equal(s.flow.phase,'assembled');
  s.advance(INTRO_TIMING.split-INTRO_TIMING.assembled);assert.equal(s.flow.phase,'split');
  assert.equal(s.flow.enter(),false);
  s.advance(INTRO_TIMING.ready-INTRO_TIMING.split);
  assert.deepEqual(s.phases,['building','assembled','split','ready']);
  s.advance(10000);assert.equal(s.navigations,0);
  assert.equal(s.flow.enter(),true);assert.equal(s.flow.phase,'entering');
  s.advance(INTRO_TIMING.leave-1);assert.equal(s.navigations,0);
  s.advance(1);assert.equal(s.navigations,1);
});

test('skip during any animated phase cancels every delayed phase without opening the workspace',()=>{
  for(const elapsed of [0,INTRO_TIMING.assembled,INTRO_TIMING.split]){
    const s=scenario();s.flow.play();s.advance(elapsed);s.flow.skip();
    assert.equal(s.flow.phase,'ready');assert.equal(s.pending,0);
    const observed=[...s.phases];s.advance(20000);
    assert.deepEqual(s.phases,observed);assert.equal(s.navigations,0);
  }
});

test('replay starts a fresh timeline and cannot be interrupted by the previous run',()=>{
  const s=scenario();s.flow.play();s.advance(1200);s.flow.skip();s.flow.play();
  s.advance(INTRO_TIMING.ready-1200);assert.equal(s.flow.phase,'assembled');
  s.advance(1200);assert.equal(s.flow.phase,'ready');
  assert.deepEqual(s.phases,['building','ready','building','assembled','split','ready']);
  assert.equal(s.navigations,0);assert.equal(s.pending,0);
});

test('repeated start clicks and skip/replay during exit navigate just once',()=>{
  const s=scenario();s.flow.skip();
  assert.equal(s.flow.enter(),true);assert.equal(s.flow.enter(),false);
  s.flow.skip();s.flow.play();assert.equal(s.flow.phase,'entering');
  s.advance(10000);assert.equal(s.navigations,1);assert.equal(s.flow.enter(),false);
});

test('reduced motion displays the final composition and enters without animation',()=>{
  const s=scenario(true);s.flow.play();
  assert.deepEqual(s.phases,['ready']);assert.equal(s.pending,0);assert.equal(s.navigations,0);
  assert.equal(s.flow.enter(),true);assert.equal(s.navigations,1);assert.equal(s.pending,0);
});

test('enabling reduced motion mid-animation cancels old phases; disabling it allows replay',()=>{
  const s=scenario();s.flow.play();s.advance(1500);s.flow.setReduced(true);
  assert.equal(s.flow.phase,'ready');assert.equal(s.pending,0);
  s.advance(6000);assert.deepEqual(s.phases,['building','ready']);
  s.flow.setReduced(false);s.flow.play();assert.equal(s.flow.phase,'building');
  s.advance(INTRO_TIMING.ready);assert.equal(s.flow.phase,'ready');
});

test('restoring history cancels pending exit; disposing prevents later transitions and navigation',()=>{
  const s=scenario();s.flow.skip();s.flow.enter();s.flow.restore();s.advance(1000);
  assert.equal(s.flow.phase,'ready');assert.equal(s.navigations,0);
  s.flow.play();s.advance(1000);s.flow.dispose();
  const observed=[...s.phases];s.advance(10000);s.flow.restore();s.flow.play();s.flow.skip();
  assert.deepEqual(s.phases,observed);assert.equal(s.flow.enter(),false);assert.equal(s.navigations,0);assert.equal(s.pending,0);
});

test('only existing workspace routes are carried across the welcome screen',()=>{
  for(const hash of ['#questions','#analytics','#ranking','#sense','#sense/posture','#sense/distance','#sense/sitting'])assert.equal(workspaceHash(hash),hash);
  for(const hash of ['', '#unknown','#sense/unknown','#sense/','https://example.com','javascript:alert(1)','#//example.com'])assert.equal(workspaceHash(hash),'#sense');
});
