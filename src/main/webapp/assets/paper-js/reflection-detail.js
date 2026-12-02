(() => {
  'use strict';
  // A 48 × 36 working grid is discarded after each sample. Persist only a few
  // coarse contours and long structural lines; pixels and per-cell colours never leave this function.
  const cols=48, rows=36, count=cols*rows;
  const overlap=(a,b)=>a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;
  function bounds(points) {
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const x=Math.min(...xs),y=Math.min(...ys);
    return {x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y};
  }
  function safe(details, masks) {
    return details.filter(d=>!masks.some(b=>overlap(bounds(d.points),b)));
  }
  function cellColor(pixels,x,y) {
    const px=Math.floor((x+.5)*96/cols), py=Math.floor((y+.5)*96/rows);
    const sum=[0,0,0];
    for(const dy of [-1,0,1])for(const dx of [-1,0,1]){
      const j=4*(Math.min(95,Math.max(0,py+dy))*96+Math.min(95,Math.max(0,px+dx)));
      for(let c=0;c<3;c++)sum[c]+=pixels[j+c];
    }
    return sum.map(v=>Math.round(v/9));
  }
  const distance=(a,b)=>Math.max(...a.map((v,c)=>Math.abs(v-b[c])));
  const round=v=>Math.round(v*1000)/1000;
  function inside(x,y,polygon) {
    let yes=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
      const a=polygon[i],b=polygon[j];
      if((a.y>y)!==(b.y>y) && x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)yes=!yes;
    }
    return yes;
  }
  function mainLines(cells,grid,points) {
    // Follow only sustained contrasts, never short strokes or fine lettering.
    const runs=[];
    for(const [dx,dy,nx,ny] of [[1,0,0,1],[0,1,1,0],[1,1,-1,1],[1,-1,1,1]]) {
      const edges=new Set();
      for(const index of cells) {
        const x=index%cols,y=Math.floor(index/cols);
        if(x<1||x>=cols-1||y<1||y>=rows-1)continue;
        const a=index+nx+ny*cols,b=index-nx-ny*cols;
        if(!cells.has(a)||!cells.has(b)||distance(grid[a],grid[b])<17)continue;
        if(inside((x+.5)/cols,(y+.5)/rows,points))edges.add(index);
      }
      for(const i of edges) {
        const step=dx+dy*cols;
        if(edges.has(i-step))continue;
        let last=i,k=1;while(edges.has(last+step)){last+=step;k++;}
        if(k<4)continue;
        runs.push({length:k,x1:round((i%cols+.5)/cols),y1:round((Math.floor(i/cols)+.5)/rows),
          x2:round((last%cols+.5)/cols),y2:round((Math.floor(last/cols)+.5)/rows)});
      }
    }
    const chosen=[];
    for(const {length,...line} of runs.sort((a,b)=>b.length-a.length)) {
      if(chosen.some(prev=>Math.hypot(line.x1+line.x2-prev.x1-prev.x2,line.y1+line.y2-prev.y1-prev.y2)<.08))continue;
      chosen.push(line);if(chosen.length===3)break;
    }
    return chosen;
  }
  function extract(pixels,masks,outline) {
    if(!pixels)return [];
    const grid=Array(count),used=new Uint8Array(count);
    for(let i=0;i<count;i++) {
      const x=i%cols,y=Math.floor(i/cols),cell={x:x/cols,y:y/rows,width:1/cols,height:1/rows};
      if(!masks.some(b=>overlap(cell,b)))grid[i]=cellColor(pixels,x,y);
    }
    const candidates=[];
    for(let i=0;i<count;i++) {
      if(!grid[i]||used[i])continue;
      const cells=new Set([i]),seed=grid[i],sums=[0,0,0];used[i]=1;
      let border=0,contrast=0;
      for(const cell of cells) {
        const rgb=grid[cell],x=cell%cols;
        for(let c=0;c<3;c++)sums[c]+=rgb[c];
        for(const n of [x?cell-1:-1,x<cols-1?cell+1:-1,cell-cols,cell+cols]) {
          if(!grid[n])continue;
          const local=distance(rgb,grid[n]);
          if(local>31 || distance(seed,grid[n])>45){border++;contrast+=local;continue;}
          if(!used[n]){used[n]=1;cells.add(n);}
        }
      }
      const area=cells.size/count;
      if(cells.size<7 || area>.22 || !border || contrast/border<15)continue;
      const points=outline(cells,cols,rows);
      if(points.length<3)continue;
      const box=bounds(points);
      if(box.width<.04||box.height<.045 || masks.some(b=>overlap(box,b)))continue;
      const coverage=area/(box.width*box.height);
      if(coverage<.19)continue;
      const color='#'+sums.map(v=>Math.min(255,Math.round(v/cells.size/24)*24).toString(16).padStart(2,'0')).join('');
      const cx=box.x+box.width/2,cy=box.y+box.height/2;
      candidates.push({cells,box,color,points,area,cx,cy,weight:Math.min(95,contrast/border)*Math.sqrt(Math.min(.045,area))*Math.sqrt(coverage)});
    }
    const selected=[];
    for(const item of candidates.sort((a,b)=>b.weight-a.weight)) {
      const nearby=selected.filter(p=>Math.abs(item.cx-p.cx)<.19&&Math.abs(item.cy-p.cy)<.19);
      if(nearby.length>=3)continue;
      selected.push(item);if(selected.length===14)break;
    }
    return selected.map(({points,color,area,cells,cx,cy})=>({
      id:'detail-'+Math.round(cx*cols)+'-'+Math.round(cy*rows),color,area:round(area),
      points:points.map(p=>({x:round(p.x),y:round(p.y)})),lines:mainLines(cells,grid,points)
    }));
  }
  window.ReflectionDetail={extract,safe};
})();
