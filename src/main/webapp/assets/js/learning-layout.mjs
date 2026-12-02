// Shared centimetre-based teaching layout. These are task constraints, not clinical thresholds.
export const defaults={screenX:22,screenZ:-24,screenHeight:50,mouseX:52,mouseZ:16,chairX:-16,chairZ:100};
export const limits={screenX:[-45,45],screenZ:[-28,-10],screenHeight:[28,54],mouseX:[-53,53],mouseZ:[-4,27],chairX:[-40,40],chairZ:[72,116]};
export function constrain(key,value,old,snap=false){
 const [lo,hi]=limits[key];let n=Math.max(lo,Math.min(hi,Number(value)));
 if(!Number.isFinite(n))return old[key];
 if(snap && Math.abs(n-Math.round(n/5)*5)<1.6)n=Math.round(n/5)*5;
 if(key==='mouseX' && old.mouseZ<19 && Math.abs(n)<24)n=old.mouseX<0?-24:24;
 if(key==='mouseX'&&old.mouseZ<19&&old.mouseX*n<0)n=old.mouseX<0?-24:24;
 if(key==='mouseZ' && Math.abs(old.mouseX)<24 && n<19)n=19;
 return Math.max(lo,Math.min(hi,n));
}
export function evaluateLayout(s){
 const alignment=Math.abs(s.screenX-s.chairX),reach=Math.hypot(s.mouseX-s.chairX,s.mouseZ-22);
 return [
 {key:'writing',ok:s.mouseX+3.5<=30||s.mouseZ+5.5<=3,label:'右侧书写区留空',detail:'右侧虚线框用于作业本；鼠标移到框外，左右方案均可。'},
 {key:'reach',ok:reach<=38,label:'常用物品靠近操作区',detail:'鼠标距椅子正前方参考点 '+Math.round(reach)+' cm，本任务目标不超过 38 cm。'},
 {key:'screen',ok:alignment<=10&&s.screenHeight>=32&&s.screenHeight<=42,label:'屏幕与座位对齐',detail:'横向偏差 '+Math.round(alignment)+' cm；本任务屏幕上沿高度目标 32–42 cm。'},
 {key:'chair',ok:s.chairZ>=78&&s.chairZ<=98,label:'保留桌椅操作空间',detail:'椅子位置 '+Math.round(s.chairZ)+' cm；本任务允许 78–98 cm。'}
 ];
}

