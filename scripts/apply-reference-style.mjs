import fs from 'node:fs';
import path from 'node:path';
const web=path.resolve(import.meta.dirname,'../src/main/webapp');
const samples=JSON.parse(fs.readFileSync(path.join(import.meta.dirname,'../docs/reference-palette.json'),'utf8')).samples;
const colors=Object.entries(samples).filter(([k])=>!['skin','hair','tree','sage'].includes(k)).map(([,v])=>v.hex);
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function nearest(c){return colors.reduce((a,b)=>rgb(a).reduce((s,v,i)=>s+(v-c[i])**2,0)<rgb(b).reduce((s,v,i)=>s+(v-c[i])**2,0)?a:b);}
function mapHex(h){let x=h.slice(1);if(x.length<5)x=[...x].map(c=>c+c).join('');return nearest(rgb('#'+x))+x.slice(6);}
for(const name of fs.readdirSync(path.join(web,'assets/clay-css'))){
 if(!name.endsWith('.css'))continue;
 const file=path.join(web,'assets/clay-css',name);
 let s=fs.readFileSync(file,'utf8');
 s=s.replace(/rgba?\(([\d.,\s]+)\)/g,(all,raw)=>{const a=raw.split(',').map(Number);if(a.length<3)return all;return nearest(a.slice(0,3))+(a.length===4?Math.round(a[3]*255).toString(16).padStart(2,'0'):'');});
 s=s.replace(/#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b/gi,mapHex);
 fs.writeFileSync(file,s);
}
const saved=path.join(import.meta.dirname,'reference-style-overrides');
function copy(dir){for(const d of fs.readdirSync(dir,{withFileTypes:true})){const source=path.join(dir,d.name);if(d.isDirectory())copy(source);else fs.copyFileSync(source,path.join(web,path.relative(saved,source)));}}copy(saved);
for(const name of ['index-clay.jsp','first-person-clay.jsp']){
 const file=path.join(web,'public',name);let s=fs.readFileSync(file,'utf8');
 if(!s.includes('reference-system.css'))s=s.replace('</head>','<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/reference-system.css?v=reference3">\n</head>');
 fs.writeFileSync(file,s);
}
for(const name of ['index-classic.jsp','index-paper.jsp','first-person-classic.jsp','first-person-paper.jsp']){
 const target=name.startsWith('first-person')?'first-person-clay.jsp':'index-clay.jsp';
 fs.writeFileSync(path.join(web,'public',name),'<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>\n<jsp:forward page="'+target+'" />\n');
}

// Keep old cached ES module graphs from mixing two versions of the student.
for(const entry of ['index-clay.jsp','first-person-clay.jsp']){
 const page=path.join(web,'public',entry);
 let html=fs.readFileSync(page,'utf8');
 html=html.replace(/(reference-system\.css|clay-js\/posture-demonstration\.mjs|clay-js\/healthverse-spatial\.js)\?v=reference3/g,'$1?v=rocketbox80');
 html=html.replace(/(<script type="importmap">)(.*?)(<\/script>)/s,(_,start,json,end)=>{
   const map=JSON.parse(json);
   for(const name of ['demonstration-scene.mjs','reference-character.mjs']){
     const modulePath='${pageContext.request.contextPath}/assets/clay-js/'+name;
     map.imports[modulePath+'?v=reference3']=modulePath+'?v=rocketbox80';
   }
   return start+JSON.stringify(map)+end;
 });
 fs.writeFileSync(page,html);
}
