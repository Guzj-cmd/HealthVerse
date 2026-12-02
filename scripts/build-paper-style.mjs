import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'../src/main/webapp');
const reference=fs.readFileSync('C:/Users/huawei/Downloads/924106840616顾仲景网络编程基础交互.html','utf8');
// Generate an independent visual variant. Original files and all layout rules stay intact.
const palette={paper:'#f5f5f0',ink:'#283c49',blue:'#416e8b',muted:'#72868e',line:'#80939c',light:'#deecf5',selected:'#c6e1ec',lavender:'#eee1ef'};
function recolorHex(hex){
 let h=hex.slice(1);if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('');
 const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
 if(!(b>r+8&&b>=g&&b-r>12))return hex;
 const light=(Math.max(r,g,b)+Math.min(r,g,b))/2;
 const color=light>242?palette.paper:light>226?palette.light:light>198?palette.selected:light>155?'#8ebbd7':light>110?'#6497aa':light>65?palette.blue:palette.ink;
 return color+h.slice(6);
}
const colorToken=/#[\da-fA-F]{8}\b|#[\da-fA-F]{6}\b|#[\da-fA-F]{4}\b|#[\da-fA-F]{3}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|\b(?:white|black|blue|gray|grey|red|green|yellow)\b/g;
// Replace every old UI color by its role, including rgba and named colors.
// Values below are literal values in the supplied reference, not generated shades.
const recolor=s=>s.replace(/([\w-]+)\s*:\s*([^;{}]+)/g,(all,property,value)=>{
 let color;
 if(property.startsWith('--')&&colorToken.test(value))color=/ink|text/.test(property)?'#283c49':/line|border/.test(property)?'#80939c88':/muted/.test(property)?'#72868e':/accent|blue/.test(property)?'#416e8b':'#f5f5f0';
 colorToken.lastIndex=0;
 if(/^(color|fill|stroke|text-decoration-color)$/.test(property))color='#283c49';
 else if(property.startsWith('border')||property.startsWith('outline'))color='#647580';
 else if(property.includes('shadow'))color='#455a6414';
 else if(property.startsWith('background')&&!value.includes('url('))color='#f5f5f0';
 else if(property==='accent-color')color='#6497aa';
 return color?property+':'+value.replace(colorToken,color):all;
});
for(const [source,target] of [['css','paper-css'],['js','paper-js']]){
 fs.mkdirSync(path.join(root,'assets',target),{recursive:true});
 for(const name of fs.readdirSync(path.join(root,'assets',source))){
  const file=path.join(root,'assets',source,name);if(!fs.statSync(file).isFile())continue;
  let data=fs.readFileSync(file,'utf8');
  if(source==='css')data=recolor(data);
  else {
   // Only material color constants change; animation, inference and controls remain identical.
   data=data.replace(/0x[\da-fA-F]{6}\b/g,v=>'0x'+recolorHex('#'+v.slice(2)).slice(1));
   data=data.replaceAll("'first-person.jsp'","'first-person-paper.jsp'");
   if(name==='healthverse-spatial.js'){
    data=data.replace(/renderer.setClearColor\(0x[\da-f]+, 1\)/,'renderer.setClearColor(0xf5f5f0, 0)');
    data=data.replace(/world.background = new THREE.Color\(0x[\da-f]+\)/,'world.background = null');
    data=data.replace('world.add(background);','world.add(background); background.visible=false;');
    data=data.replace('world.add(floor);','world.add(floor); floor.visible=false;');
    data=data.replace('room.environment=env.texture;','room.environment=env.texture; room.background=new THREE.Color(0xf5f5f0);');
    data=data.replace('roughness=.4, metalness=.05','roughness=.8, metalness=.015');
    data=data.replace(/const white = material\([^;]+;/,'const white = material(0xf6f4e9), blue = material(0x8ebbd7), pale = material(0xb7acd3), ink = material(0x334b56);');
   }
  }
  fs.writeFileSync(path.join(root,'assets',target,name),data);
 }
}
const refStyle=reference.match(/<style>([\s\S]*?)<\/style>/)[1];
const grain=refStyle.match(/\.grain\{[^}]*\}/)[0].replace('.grain','body::after').replace('pointer-events:','content:"";pointer-events:').replace('z-index:3','z-index:9999');
fs.writeFileSync(path.join(root,'assets/paper-css/reference-grain.css'),grain);
for(const [source,target] of [['index.jsp','index-paper.jsp'],['first-person.jsp','first-person-paper.jsp']]){
 let html=fs.readFileSync(path.join(root,'public',source),'utf8');
 html=html.replaceAll('/assets/css/','/assets/paper-css/').replaceAll('/assets/js/','/assets/paper-js/');
 html=html.replace('</head>','<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/paper-css/reference-grain.css">\n<link rel="stylesheet" href="${pageContext.request.contextPath}/assets/paper-reference-exact.css?v=2">\n</head>');
 html=html.replace('<title>','<title>纸感风格版 · ');
 fs.writeFileSync(path.join(root,'public',target),html);
}
fs.writeFileSync(path.join(root,'assets/paper-style-manifest.json'),JSON.stringify({reference:'924106840616顾仲景网络编程基础交互.html',referenceHash:crypto.createHash('sha256').update(reference).digest('hex'),palette,originalEntry:'public/index.jsp',variantEntry:'public/index-paper.jsp',layout:'unchanged',font:'unchanged',backup:'D:/CodexBackups/HealthVerse-before-paper-20261130'},null,2));
console.log('Created independent style variant; original CSS, JS, JSP unchanged.');
