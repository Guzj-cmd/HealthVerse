// Coordinates are local CSS pixels of the WebGL viewport, including in fullscreen.
export function placeEntranceDialogue(world,paragraph) {
  const line=document.createElement('i');
  line.setAttribute('aria-hidden','true');
  Object.assign(line.style,{position:'absolute',left:'0',top:'0',height:'16px',background:'var(--paper,#f5ecea)',clipPath:'polygon(0 50%,100% 0,100% 100%)',transformOrigin:'0 50%',pointerEvents:'none',zIndex:'2'});
  Object.assign(paragraph.style,{position:'absolute',boxSizing:'border-box',margin:'0',padding:'8px 13px',maxWidth:'calc(100% - 16px)',width:'clamp(168px, 24%, 292px)',background:'var(--paper,#f5ecea)',color:'var(--ink,#41495c)',border:'1px solid var(--rim,#fbf3f1)',borderRadius:'14px',boxShadow:'0 3px 9px #41495c26',fontFamily:'inherit',fontSize:'clamp(15px, 1.2vw, 18px)',lineHeight:'1.5',pointerEvents:'none',zIndex:'3'});
  paragraph.setAttribute('aria-live','polite');
  paragraph.style.transition='none';
  line.style.transition='none';
  world.append(line,paragraph);
  let previous=-1,lastSpeaker;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  return function place(anchor,avoid,speaker) {
    const w=world.clientWidth,h=world.clientHeight,bw=paragraph.offsetWidth,bh=paragraph.offsetHeight;
    if(!w||!h)return;
    if(!anchor){
      line.hidden=true;paragraph.style.left=(w-bw)/2+'px';paragraph.style.top='8px';return;
    }
    const [ax,ay]=anchor,gap=speaker==='小伴'?86:42;
    const options=[[ax+gap,ay-bh-14],[ax-bw-gap,ay-bh-14],[ax+gap,ay+12],[ax-bw-gap,ay+12],[ax-bw/2,ay-bh-55],[ax-bw/2,ay+55],[8,8],[w-bw-8,8],[8,h-bh-8],[w-bw-8,h-bh-8]];
    const candidates=options.map(([px,py],index)=>{
      const x=clamp(px,8,w-bw-8),y=clamp(py,8,h-bh-8);
      const ex=clamp(ax,x+12,x+bw-12),ey=clamp(ay,y+12,y+bh-12);
      let score=Math.hypot(ex-ax,ey-ay)+(ax>x&&ax<x+bw&&y<ay?90:0);
      for(const [cx,cy,rx,ry,weight] of avoid){
        const dx=Math.max(0,Math.min(x+bw,cx+rx)-Math.max(x,cx-rx));
        const dy=Math.max(0,Math.min(y+bh,cy+ry)-Math.max(y,cy-ry));
        score+=dx*dy*weight;
      }
      if(lastSpeaker===speaker&&previous===index)score-=18;
      return {x,y,ex,ey,score,index};
    });
    const best=candidates.reduce((a,b)=>a.score<=b.score?a:b);
    previous=best.index;lastSpeaker=speaker;
    paragraph.style.left=best.x+'px';paragraph.style.top=best.y+'px';
    const dx=best.ex-ax,dy=best.ey-ay,len=Math.hypot(dx,dy);
    line.hidden=len<4;line.style.width=len+'px';
    line.style.transform='translate('+ax+'px,'+(ay-8)+'px) rotate('+Math.atan2(dy,dx)+'rad)';
  };
}
