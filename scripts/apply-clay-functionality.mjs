import fs from 'node:fs';
import path from 'node:path';
const web=path.resolve(import.meta.dirname,'../src/main/webapp');
const overrides=path.join(import.meta.dirname,'clay-functional-overrides/assets/clay-js');
for(const name of fs.readdirSync(overrides))fs.copyFileSync(path.join(overrides,name),path.join(web,'assets/clay-js',name));
// Text changes apply after theme generation without replacing scene materials or layout.
for(const name of fs.readdirSync(path.join(web,'assets/clay-js'))){
 if(!/\.(mjs|js)$/.test(name))continue;
 const file=path.join(web,'assets/clay-js',name);
 let text=fs.readFileSync(file,'utf8').replaceAll('蓝蓝','小伴');
 if(name==='posture-demonstration.mjs')text=text.replaceAll('AI 合成童声','静音讲解').replaceAll('停下来听小伴讲','暂停观察').replace('class="demo-voice-note">静音讲解','class="demo-voice-note" hidden>静音讲解');
 fs.writeFileSync(file,text);
}
for(const name of ['index-clay.jsp','first-person-clay.jsp']){
 const file=path.join(web,'public',name);let text=fs.readFileSync(file,'utf8');
 text=text.replace(/scenario-entry\.mjs\?v=[^"']+/g,'scenario-entry.mjs?v=controls2');
 if(!text.includes('scene-journey.css'))text=text.replace('</head>','<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/clay-css/scene-journey.css?v=1">\n</head>');
 fs.writeFileSync(file,text);
}
