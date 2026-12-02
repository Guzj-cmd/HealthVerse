const kinds=['table','keyboard','mouse','laptop'];
const clamp=x=>Math.min(1,Math.max(0,x));
function contactScore(frame,side,box,kind) {
  const p=frame.landmarks||[], wx=p[15+side], sx=p[11+side];
  if(!wx || !sx || (wx.visibility??0)<.32 || !Number.isFinite(wx.x)||!Number.isFinite(wx.y))return null;
  const tips=[17,19,21].map(k=>p[k+side]).filter(v=>v&&(v.visibility??0)>.32&&Number.isFinite(v.x)&&Number.isFinite(v.y));
  const x=tips.length?.46*wx.x+.54*tips.reduce((a,v)=>a+v.x,0)/tips.length:wx.x;
  const y=tips.length?.46*wx.y+.54*tips.reduce((a,v)=>a+v.y,0)/tips.length:wx.y;
  const trust=clamp(((wx.visibility??0)-.30)/.39);
  const left=box.originX??box.x,top=box.originY??box.y,w=box.width,h=box.height;
  // The 2-D table box includes its legs. Only the top band is a tabletop.
  const low=kind==='laptop'?top+h*.68:top, high=kind==='table'?top+Math.min(h*.17,.065):kind==='armrest'?top+Math.min(h*.38,.045):top+h;
  const dx=Math.max(0,left-x,x-left-w),dy=Math.max(0,low-y,y-high);
  const padding=Math.max(.015,Math.min(.04,(frame.personBox?.width||.25)*.12));
  const proximity=clamp(1-Math.hypot(dx,dy)/(padding*1.65));
  if(y<sx.y-.075)return 0;
  return proximity*trust;
}
// One independent contact channel for each observed support instance and hand.
// Retain support through short occlusions; standing and visible departures
// override any preceding hand-on-desk estimate.
export function prepareHandContact(frames) {
  const surfaces=(frames[0]?.teachingRoom?.placements||[]).flatMap(p=>{
    if(kinds.includes(p.type)&&p.boundingBox)return [p];
    if(p.type==='chair'&&p.armrest?.box)return [{id:p.id+'-armrest',type:'armrest',boundingBox:p.armrest.box}];
    return [];
  });
  for(const f of frames)f.avatarDetail.contacts=[{},{}];
  for(const item of surfaces)for(let side=0;side<2;side++){
    const scores=frames.map(f=>contactScore(f,side,item.boundingBox,item.type));
    const weights=new Float32Array(frames.length);
    for(let i=0;i<frames.length;i++){
      const f=frames[i], support=item.type==='armrest'?clamp(((f.seatBlend??0)-.18)/.50):clamp(((f.seatBlend??0)-.55)/.40);
      if(!support||f.subjectVisible===false)continue;
      let sum=0,denom=0;
      for(const dir of [-1,1]){
        for(let j=i+(dir<0?0:1);j>=0&&j<frames.length;j+=dir){
          const dt=Math.abs(frames[j].t-f.t);
          if(dt>.5)break;
          if(scores[j]===null)continue;
          const w=1-dt/.51;sum+=scores[j]*w;denom+=w;
        }
      }
      if(!denom)continue;
      const curr=scores[i],average=sum/denom;
      const value=curr==null?average*.84:curr*.17+average*.83;
      const fit=clamp((value-.17)/.26);
      weights[i]=fit*fit*(3-2*fit)*support;
    }
    // Filter on seconds rather than frame count. Isolated noisy wrist samples
    // must not alternate the arm between a keyboard and the lap at video FPS.
    const forward=weights.slice();
    for(let i=1;i<frames.length;i++){
      const memory=Math.exp(-Math.max(0,frames[i].t-frames[i-1].t)/.16);
      forward[i]=(1-memory)*weights[i]+memory*forward[i-1];
    }
    let reverse=weights[weights.length-1]||0;
    for(let i=frames.length-1;i>=0;i--){
      const dt=i+1<frames.length?frames[i+1].t-frames[i].t:1;
      const memory=Math.exp(-Math.max(0,dt)/.16);
      reverse=(1-memory)*weights[i]+memory*reverse;
      const result=(reverse+forward[i])*.5;
      if(result>.025 && frames[i].subjectVisible!==false && frames[i].seatBlend>.18)frames[i].avatarDetail.contacts[side][item.id]=result;
    }
  }
}
export function mixHandContact(a,b,t){
  return [0,1].map(i=>{
    const x=a?.[i]||{},y=b?.[i]||{},result={};
    for(const key of new Set([...Object.keys(x),...Object.keys(y)]))result[key]=(x[key]||0)*(1-t)+(y[key]||0)*t;
    return result;
  });
}