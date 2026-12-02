// Keep speech on the speaker's right. If space runs out, slide it up along the
// viewport edge instead of switching sides on the next animation frame.
export function followSpeaker() {
  let x, y, previousTime;
  const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
  return (anchor, width, height, boxWidth, boxHeight, top = 8, bottom = height - 8) => {
    const right = width - boxWidth - 8;
    const preferredX = anchor.x + 27;
    const targetX = clamp(preferredX, 8, right);
    const overlap = clamp((preferredX - targetX) / Math.max(40, boxWidth * .45), 0, 1);
    const targetY = clamp(anchor.y - boxHeight * .48 - overlap * (boxHeight * .52 + 16), top, bottom - boxHeight);
    const now = performance.now();
    if (x === undefined || !Number.isFinite(x)) {
      x = targetX;
      y = targetY;
    } else {
      const dt = Math.min(34, now - previousTime);
      const dx = targetX - x, dy = targetY - y;
      const amount = Math.min(1 - Math.exp(-dt / 86), .52 * dt / Math.max(1, Math.hypot(dx, dy)));
      x = clamp(x + amount * dx, 8, right);
      y = clamp(y + amount * dy, top, bottom - boxHeight);
    }
    previousTime = now;
    return {x, y};
  };
}

const entrancePositions = new WeakMap();
export function placeEntranceDialogue(world, paragraph) {
  const line = document.createElement('i');
  line.setAttribute('aria-hidden','true');
  Object.assign(line.style,{position:'absolute',left:'0',top:'0',height:'12px',background:'var(--paper,#f5ecea)',clipPath:'polygon(0 50%,100% 0,100% 100%)',transformOrigin:'0 50%',pointerEvents:'none',zIndex:'2'});
  Object.assign(paragraph.style,{position:'absolute',boxSizing:'border-box',margin:'0',padding:'8px 13px',maxWidth:'calc(100% - 16px)',width:'clamp(168px, 24%, 292px)',background:'var(--paper,#f5ecea)',color:'var(--ink,#41495c)',border:'1px solid var(--rim,#fbf3f1)',borderRadius:'14px',boxShadow:'0 3px 9px #41495c26',fontFamily:'inherit',fontSize:'clamp(15px, 1.2vw, 18px)',lineHeight:'1.5',pointerEvents:'none',zIndex:'3',transition:'none'});
  paragraph.setAttribute('aria-live','polite');
  world.append(line, paragraph);
  const host = world.closest('.room-journey').parentElement;
  const previous = entrancePositions.get(host);
  const follow = previous && performance.now() - previous.at < 1200 ? previous.follow : followSpeaker();
  const state = {follow, at:performance.now()};
  entrancePositions.set(host, state);
  return anchor => {
    const width = world.clientWidth, height = world.clientHeight;
    if (!width || !height) return;
    if (!anchor && previous?.position && previous.follow === follow) {
      paragraph.style.left = previous.position.x+'px';paragraph.style.top = previous.position.y+'px';
      line.hidden = true;return;
    }
    const mouth = anchor ? {x:anchor[0], y:anchor[1]} : {x:width * .5, y:height * .4};
    const bw = paragraph.offsetWidth, bh = paragraph.offsetHeight;
    const {x, y} = follow(mouth, width, height, bw, bh);
    state.position = {x,y};
    state.at = performance.now();
    paragraph.style.left = x + 'px';
    paragraph.style.top = y + 'px';
    const dx = Math.max(x, Math.min(mouth.x, x+bw)) - mouth.x;
    const dy = Math.max(y, Math.min(mouth.y, y+bh)) - mouth.y;
    const length = Math.hypot(dx, dy);
    // During a camera cut the panel can momentarily be far from the speaker.
    line.hidden = !anchor || length < 4 || length > 110;
    line.style.width = length + 'px';
    line.style.transform = 'translate('+mouth.x+'px,'+(mouth.y-6)+'px) rotate('+Math.atan2(dy,dx)+'rad)';
  };
}
