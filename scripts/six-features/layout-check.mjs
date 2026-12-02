
import assert from 'node:assert/strict';
import {defaults,constrain,evaluateLayout} from '../../src/main/webapp/assets/js/learning-layout.mjs';
assert(evaluateLayout(defaults).some(c=>!c.ok));
for(const x of [-25,25])assert(evaluateLayout({...defaults,screenX:0,screenHeight:38,chairX:0,chairZ:90,mouseX:x,mouseZ:20}).every(c=>c.ok));
let s={...defaults,mouseX:25,mouseZ:16};assert.equal(constrain('mouseX',-25,s),24);
s.mouseZ=25;assert.equal(constrain('mouseX',-25,s),-25);s.mouseX=0;assert.equal(constrain('mouseZ',0,s),19);
assert.equal(constrain('chairZ',-100,s),72);assert.equal(constrain('screenX',Infinity,s),45);
assert.equal(constrain('screenX',NaN,s),s.screenX);
assert(!evaluateLayout({...defaults,mouseX:29,mouseZ:16})[0].ok);
console.log('PASS two valid layouts, keyboard crossing bound, tabletop/seat limits, writing-zone footprint, nonfinite values');

