// A screen-space teaching spotlight. Only the scene is softened, never the page.
const layers=new WeakMap();
export function focusScene(stage,target,active=true){
 if(!stage)return;
 let item=layers.get(stage);
 if(!item){
  const layer=document.createElement('div');layer.className='scene-teaching-focus';layer.setAttribute('aria-hidden','true');stage.append(layer);
  item={layer,target:null,active:false};layers.set(stage,item);
  item.update=()=>{
   const t=item.target,r=stage.getBoundingClientRect(),b=t?.getBoundingClientRect();
   const valid=item.active&&t?.isConnected&&!t.hidden&&b?.width>0;
   layer.classList.toggle('is-active',Boolean(valid));
   if(!valid)return;
   const x=b.left-r.left+b.width/2,y=b.top-r.top+b.height/2;
   const mask=`radial-gradient(ellipse ${Math.max(48,b.width/2+22)}px ${Math.max(48,b.height/2+22)}px at ${x}px ${y}px, transparent 74%, #000 100%)`;
   layer.style.maskImage=mask;layer.style.webkitMaskImage=mask;
  };
  item.observer=new MutationObserver(item.update);
  item.resize=new ResizeObserver(item.update);item.resize.observe(stage);
 }
 if(item.target!==target){item.observer.disconnect();item.target=target;if(target)item.observer.observe(target,{attributes:true,attributeFilter:['style','hidden']});}
 item.active=active;item.update();
}
export function disposeSceneFocus(stage){const item=layers.get(stage);if(!item)return;item.observer.disconnect();item.resize.disconnect();item.layer.remove();layers.delete(stage);}
