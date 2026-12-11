import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'../src/main/webapp');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const originals={};
const palette={base:'#f3eceb',surface:'#f5ecea',stage:'#f0e7e8',blue:'#d7deed',violet:'#dfd8eb',desk:'#d5e1ef',ink:'#42485c',muted:'#85818e',accent:'#7589ba'};
function color(v){let h=v.slice(1);if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('');const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));const l=(Math.min(r,g,b)+Math.max(r,g,b))/2;const out=l>244?palette.surface:l>228?palette.base:l>211?palette.blue:l>180?palette.violet:l>140?'#adb6d4':l>100?palette.accent:l>65?'#626a88':palette.ink;return out+h.slice(6);}
for(const dir of ['css','js']){
 const source=path.join(root,'assets',dir),dest=path.join(root,'assets','clay-'+dir);fs.mkdirSync(dest,{recursive:true});
 for(const name of fs.readdirSync(source)){
  const file=path.join(source,name);if(!fs.statSync(file).isFile())continue;originals[path.relative(root,file)]=hash(file);
  let text=fs.readFileSync(file,'utf8');
  if(dir==='css')text=text.replace(/#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b/gi,color);
  else{
   if(['healthverse-spatial.js','demonstration-scene.mjs','posture-studio.mjs','reflection-avatar.mjs'].includes(name))text="import {softenCharacter} from './reference-character.mjs';\n"+text;
   text=text.replaceAll("'first-person.jsp'","'first-person-clay.jsp'");
   // Recolor authored scene materials; keep skin/clothing texture maps and inference untouched.
   if(/spatial|scene|room|environment|interior|avatar|posture-studio|fairy-character/.test(name))text=text.replace(/0x[\da-f]{6}\b/gi,v=>v.toLowerCase()==='0xffffff'?v:'0x'+color('#'+v.slice(2)).slice(1));
   if(name==='healthverse-spatial.js'){
    text=text.replace(/world.background = new THREE.Color\(0x[\da-f]+\)/,'world.background = new THREE.Color(0xe4dbe1)');
    text=text.replace(/world.fog = new THREE.Fog\(0x[\da-f]+/,'world.fog = new THREE.Fog(0xe4dbe1');
    text=text.replace('material(0xf3eceb,.65)','material(0xd6c6d2,.86)');
    text=text.replace('roughness=.4, metalness=.05','roughness=.86, metalness=0');
    text=text.replace(/const white = material\([^;]+;/,'const white = material(0xf5ecea), blue = material(0xa6b4d7), pale = material(0xc1b3cf), ink = material(0x7589ba);');
    // Solid clay surfaces: avoid washing pale materials out with full environment light.
    text=text.replace('({color, roughness, metalness})','({color, roughness, metalness, envMapIntensity:.25})');
    text=text.replace('0xdfd8eb,1.15','0xdfd8eb,.8').replace('0xffffff,2.2','0xffffff,1.7');
    text=text.replace('2.7,2.8,.18,0,-.12,0,pale','2.7,2.8,.18,0,-.12,0,material(0x9e83b0)');
    text=text.replace('2.64,2.64,.035,0,-.015,0,white','2.64,2.64,.035,0,-.015,0,material(0xc3a3ba)');
    text=text.replace('2.25,.12,1.05,.3,1.02,-.3,white','2.25,.12,1.05,.3,1.02,-.3,material(0xc1afd2)');
    text=text.replace('human.updateMatrixWorld(true);','softenCharacter(human);human.updateMatrixWorld(true);');
    text=text.replace('const floats=[];',`for(let i=0;i<6;i++){const stem=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.38,12),material(0xaaaead));stem.position.set(-7+i*2.7,-2.8,-3-(i%2)*3);world.add(stem);const crown=new THREE.Mesh(new THREE.SphereGeometry(.27,24,16),material(i%2?0xc2b2ce:0xc3ceca));crown.position.copy(stem.position).y+=.36;world.add(crown);} const floats=[];`);
   }
   if(name==='posture-studio.mjs')text=text.replace(/renderer.setClearColor\(0x[\da-f]+\)/,'renderer.setClearColor(0xf0e7e8)');
   if(['demonstration-scene.mjs','context-scenes.mjs'].includes(name)){
    text="import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';\n"+text;
    text=text.replace('new T.BoxGeometry(...size)','new RoundedBoxGeometry(...size,3,Math.min(...size)*.24)');
    text=text.replace('new T.BoxGeometry(w,h,d)','new RoundedBoxGeometry(w,h,d,3,Math.min(w,h,d)*.24)');
   }
   if(name==='demonstration-scene.mjs'){
    text="import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';\n"+text;
    text=text.replace("const contextRoom=installContextRoom(scene,{kind:'demonstration'});","const contextRoom=installContextRoom(scene,{kind:'demonstration'}); scene.getObjectByName('learning-context-room').visible=false;");
    text=text.replace('roughness:.72','roughness:.92,metalness:0');
    text=text.replace('renderer.shadowMap.enabled=true;','renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;');
    text=text.replace('sun.shadow.bias=-.0003;','sun.shadow.bias=-.0003;sun.shadow.normalBias=.015;sun.shadow.radius=5;sun.shadow.blurSamples=12;');
    text=text.replace('renderer.shadowMap.type=T.PCFSoftShadowMap','renderer.shadowMap.type=T.VSMShadowMap');
    text=text.replace(/const floor=box\(scene,\[0,-.055,.25\],\[2.6,.1,2.6\],0x[\da-f]+\)/,'const floor=box(scene,[0,-.095,.25],[2.35,.18,2.05],0xf1e6e9)');
    text=text.replace('0xf3eceb,2.3','0xf3eceb,1.2').replace('0xf5ecea,2.5','0xf5ecea,1.8');
    text=text.replace('scene.add(model);const bones={};',`const pmrem=new T.PMREMGenerator(renderer),roomLight=new RoomEnvironment();const softEnv=pmrem.fromScene(roomLight,.035);scene.environment=softEnv.texture;scene.environmentIntensity=.25;roomLight.dispose();pmrem.dispose();softenCharacter(model);scene.add(model);const bones={};`);
    text=text.replace('new RoundedBoxGeometry(...size,3,Math.min(...size)*.24)', 'size[1]>.3&&size[0]<.08&&size[2]<.08 ? new T.CylinderGeometry(size[0]*.58,size[0]*.52,size[1],24) : new RoundedBoxGeometry(...size,5,Math.min(...size)*.46)');
    text=text.replace('whole:V(0,.72,.15)','whole:V(0,.52,.15)').replace("focus==='whole'?1:","focus==='whole'?1.35:");
    text=text.replace('[.95,.05,.64],0xd7deed','[.95,.065,.64],0xb9d0e7');
    text=text.replace('[.43,.38,.045],0xd7deed','[.43,.38,.075],0xb8b8d9');
    text=text.replace('[.40,.25,.025],0xadb6d4','[.40,.25,.04],0xa3a6d5');
    text=text.replace('[.37,.22,.005],0xf5ecea','[.37,.22,.005],0xa3a6d5');
    text=text.replace('dispose(){contextRoom.dispose();','dispose(){softEnv.dispose();contextRoom.dispose();');
   }
   if(name==='posture-studio.mjs')text=text.replace('scene.add(model);','softenCharacter(model);scene.add(model);');
   if(name==='reflection-avatar.mjs')text=text.replace('.then(([student]) => student)','.then(([student]) => softenCharacter(student))');
  }
  fs.writeFileSync(path.join(dest,name),text);
 }
}
for(const [a,b] of [['index.jsp','index-clay.jsp'],['first-person.jsp','first-person-clay.jsp']]){
 const archived=path.join(import.meta.dirname,'legacy-page-sources',a.replace('.jsp','-classic.jsp'));
 const source=fs.existsSync(archived)?archived:path.join(root,'public',a);originals[path.relative(root,source)]=hash(source);
 let html=fs.readFileSync(source,'utf8').replaceAll('/assets/css/','/assets/clay-css/').replaceAll('/assets/js/','/assets/clay-js/');
 html=html.replace('</head>','<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-theme.css?v=2">\n</head>');
 fs.writeFileSync(path.join(root,'public',b),html);
}
fs.writeFileSync(path.join(root,'assets/clay-manifest.json'),JSON.stringify({palette,reference:'codex-clipboard-2e2972f8-f44f-4c54-b6ca-67372693c8cb.png',originals},null,2));
console.log('Created index-clay.jsp and first-person-clay.jsp; original files unchanged.');

// Reapply behavior independently of palette generation.
await import('./apply-clay-functionality.mjs');

await import('./apply-reference-style.mjs');
await import('./apply-posture-scope.mjs');
