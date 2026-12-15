(() => {
  'use strict';
  const stores = ['sessions', 'frames','media'];
  const parts = ['hair', 'skin', 'shirt', 'trousers', 'shoes'];
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let opening;
  let current = null;
  let pending = Promise.resolve();
  let backlog = 0;

  function emit(name, detail) {
    window.dispatchEvent(new CustomEvent('reflection-store-' + name, { detail }));
  }

  function database() {
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const req = indexedDB.open('healthverse.reflection.v1' + (document.body.dataset.member || ''), 2);
        req.onupgradeneeded = () => {
          if(!req.result.objectStoreNames.contains('media'))req.result.createObjectStore('media',{keyPath:'id'});
          if(!req.result.objectStoreNames.contains('sessions'))req.result.createObjectStore('sessions', { keyPath: 'id' });
          if(!req.result.objectStoreNames.contains('frames'))req.result.createObjectStore('frames', { keyPath: ['sessionId', 't'] });
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => { db.close(); opening = null; };
          resolve(db);
        };
        req.onerror = () => reject(req.error);
      }).catch(error => { opening = null; throw error; });
    }
    return opening;
  }

  async function write(action) {
    const db = await database();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite');
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error('归档写入中断'));
      action(tx.objectStore('sessions'), tx.objectStore('frames'),tx.objectStore('media'));
    });
  }

  function enqueue(work) {
    const result = pending.then(work);
    pending = result.catch(() => {});
    return result;
  }

  const frameRange = id => IDBKeyRange.bound([id, 0], [id, Infinity]);

  async function read(name, range) {
    await pending;
    const db = await database();
    return new Promise((resolve, reject) => {
      const req = db.transaction(name).objectStore(name).getAll(range);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  const writers=new Map();
  function sessionFor(sourceName) {
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
    return {
      meta: { id, sourceName: String(sourceName || '视频分析'), startedAt: Date.now(), frameCount: 0, issueCount: 0, duration: 0 },
      lastTime: -Infinity, label: null, since: 0, counted: false, failed: false,
      palette: {}, roomPalette: {}, roomRegions: [], roomDetails: [], objectColors: new Map(), paletteTime: -Infinity
    };
  }

  function begin(sourceName, sourceDigest,file=null) {
    end();
    current=sessionFor(sourceName);current.originalFile=file;
    current.meta.source = file || sourceName !== '摄像头实时画面' ? 'file' : 'camera';
    if(sourceDigest)current.meta.sourceDigest=sourceDigest;
    return current.meta.id;
  }

  function beginFile(sourceName, denseJobId, sourceDigest) {
    const session=sessionFor(sourceName), id=session.meta.id;
    session.meta.source = 'file';
    if(denseJobId)session.meta.denseJobId=denseJobId;
    if(sourceDigest)session.meta.sourceDigest=sourceDigest;
    session.meta.complete=false;
    writers.set(id,session);
    return {
      id,
      capture:(...args)=>captureInto(session,...args),
      async finish(complete,file) {
        await pending;
        if(session.failed)throw Error('此视频归档未能完整写入本地存储。');
        if(!complete || !session.meta.frameCount)return;
        await enqueue(()=>write((sessions,frames,media)=>{
          if(!session.failed){sessions.put({...session.meta,complete:true});if(file)media.put({id,blob:file,offset:0});}
        }));
        if(session.failed)throw Error('此视频的归档已删除。');
        emit('change',{id});
      },
      close(){ writers.delete(id); }
    };
  }

  function end() {
    const previous = current;
    current = null;
    if (previous) void pending.then(() => emit('change', { id: previous.meta.id }));
  }

  // Read a small temporary colour sample. The database only receives derived colours.
  function samplePixels(video) {
    if (!ctx) return null;
    try {
      ctx.drawImage(video, 0, 0, 96, 96);
      return ctx.getImageData(0, 0, 96, 96).data;
    } catch { return null; }
    finally {
      ctx.clearRect(0, 0, 96, 96);
    }
  }

  function color(pixels, x, y) {
    const offset = (Math.floor(y * 96) * 96 + Math.floor(x * 96)) * 4;
    const rgb = [0, 1, 2].map(channel => {
      const samples = [-96, 0, 96].flatMap(row => [-1, 0, 1].map(col => pixels[offset + 4 * (row + col) + channel]));
      return samples.sort((a, b) => a - b)[4].toString(16).padStart(2, '0');
    });
    return '#' + rgb.join('');
  }

  function personBounds(points) {
    const visible = points.filter(p => p.visibility == null || p.visibility >= .35);
    if (!visible.length) return null;
    const xs = visible.map(p => p.x), ys = visible.map(p => p.y);
    const left = Math.min(...xs), top = Math.min(...ys);
    return { x: left - .04, y: top - .06, width: Math.max(...xs) - left + .08, height: Math.max(...ys) - top + .12 };
  }

  function covered(box, x, y) {
    return box && x >= box.x - .015 && x <= box.x + box.width + .015 && y >= box.y - .015 && y <= box.y + box.height + .015;
  }

  function roomColors(pixels, boxes) {
    const regions = ['upperLeft', 'upperRight', 'middleLeft', 'middleRight', 'floorLeft', 'floorRight'];
    return Object.fromEntries(regions.map((region, index) => {
      const x = index % 2 === 0 ? .25 : .75;
      const y = (Math.floor(index / 2) + .5) / 3;
      const offsets = [[0,0],[-.12,0],[.12,0],[0,-.10],[0,.10],[-.18,-.12],[.18,.12],[-.18,.12],[.18,-.12]];
      const position = offsets.map(([dx, dy]) => [x + dx, y + dy]).find(([px, py]) =>
        !boxes.some(b => covered(b, px, py)));
      return [region, pixels && position ? color(pixels, ...position) : null];
    }));
  }

  // Build an ordered silhouette from exposed grid edges. Drop small bends until the
  // contour can be stored and drawn as a single coarse scene surface.
  function outline(cells, cols, rows) {
    const edges = new Map();
    const stride = cols + 1;
    function edge(a, b) {
      if (!edges.has(a)) edges.set(a, []);
      edges.get(a).push(b);
    }
    for (const cell of cells) {
      const x = cell % cols, y = Math.floor(cell / cols), a = y * stride + x;
      if (!cells.has(cell - cols)) edge(a, a + 1);
      if (x === cols - 1 || !cells.has(cell + 1)) edge(a + 1, a + 1 + stride);
      if (!cells.has(cell + cols)) edge(a + stride + 1, a + stride);
      if (!x || !cells.has(cell - 1)) edge(a + stride, a);
    }
    // The top-left exposed edge starts on the outer boundary, outside any holes.
    const start = Math.min(...edges.keys());
    let vertex = start;
    const polygon = [];
    do {
      polygon.push({ x: vertex % stride / cols, y: Math.floor(vertex / stride) / rows });
      vertex = edges.get(vertex)?.pop();
    } while (vertex !== start && vertex != null);
    while (polygon.length > 8) {
      let smallest = Infinity, index = 0;
      polygon.forEach((p, i) => {
        const a = polygon[(i + polygon.length - 1) % polygon.length], b = polygon[(i + 1) % polygon.length];
        const area = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x));
        if (area < smallest) { smallest = area; index = i; }
      });
      polygon.splice(index, 1);
    }
    return polygon;
  }

  function backgroundRegions(pixels, boxes) {
    if (!pixels) return [];
    const cols = 24, rows = 18;
    const grid = Array.from({ length: cols * rows }, (_, i) => {
      const x = (i % cols + .5) / cols, y = (Math.floor(i / cols) + .5) / rows;
      if (boxes.some(b => covered(b, x, y))) return null;
      const offset = 4 * (Math.floor(y * 96) * 96 + Math.floor(x * 96));
      return Array.from(pixels.subarray(offset, offset + 3));
    });
    const result = [];
    for (let start = 0; start < grid.length; start++) {
      const seed = grid[start];
      if (!seed) continue;
      const cells = new Set([start]), sums = [...seed];
      grid[start] = null;
      for (const cell of cells) {
        const col = cell % cols;
        const neighbors = [cell - cols, cell + cols];
        if (col > 0) neighbors.push(cell - 1);
        if (col < cols - 1) neighbors.push(cell + 1);
        for (const n of neighbors) {
          const rgb = grid[n];
          if (!rgb || rgb.some((v, i) => Math.abs(v - seed[i]) > 30)) continue;
          rgb.forEach((v, i) => { sums[i] += v; });
          cells.add(n);
          grid[n] = null;
        }
      }
      if (cells.size < 6) continue;
      const color = '#' + sums.map(v => Math.round(v / cells.size).toString(16).padStart(2, '0')).join('');
      result.push({ color, area: cells.size / grid.length, points: outline(cells, cols, rows) });
    }
    return result.sort((a, b) => b.area - a.area).slice(0, 12);
  }

  function objectColor(pixels, box, person) {
    if (!pixels) return null;
    for (const [u, v] of [[.5,.5],[.3,.35],[.7,.35],[.3,.65],[.7,.65]]) {
      const x = box.x + box.width * u, y = box.y + box.height * v;
      if (x > .02 && x < .98 && y > .02 && y < .98 && !covered(person, x, y)) return color(pixels, x, y);
    }
    return null;
  }

  function appearance(pixels, points) {
    const result = {};
    if (!pixels || points.length < 33) return result;
    function between(a, b, amount) {
      if (!a || !b || a.visibility < .45 || b.visibility < .45) return null;
      return { x: a.x + (b.x - a.x) * amount, y: a.y + (b.y - a.y) * amount, visibility: 1 };
    }
    const shoulders = between(points[11], points[12], .5);
    const hips = between(points[23], points[24], .5);
    const eyes = between(points[2], points[5], .5);
    const positions = [
      between(points[0], eyes, 2.4), points[0], between(shoulders, hips, .40),
      between(points[23], points[25], .48) || between(points[24], points[26], .48),
      between(points[29], points[31], .6) || between(points[30], points[32], .6)
    ];
    positions.forEach((p, index) => {
      if (!p || p.visibility < .45 || !(p.x > .02 && p.x < .98 && p.y > .02 && p.y < .98)) return;
      result[parts[index]] = color(pixels, p.x, p.y);
    });
    return result;
  }

  function captureInto(session, video, landmarks, posture, detections = [], rawPrivacyBoxes = [], evidence = {}) {
    const nativeFrame=Number.isSafeInteger(evidence?.sourceFrameIndex)&&evidence.sourceFrameIndex>=0&&Number.isFinite(evidence.sourceTime);
    const t = evidence?.sourceTime ?? video?.currentTime;
    if (!session || session.failed || !video?.videoWidth || !Number.isFinite(t) || t < 0 ||
        (nativeFrame ? t<=session.lastTime : t-session.lastTime<.099) || (!nativeFrame && backlog>=8)) return;
    const points = (landmarks || []).map(({ x, y, z, visibility }) => ({ x, y, z, visibility }));
    const person = personBounds(points);
    const sensitive=d=>['screen','phone','person','laptop','tv'].includes(d.type || d.kind);
    const privacy=[person,...rawPrivacyBoxes,...detections.filter(sensitive).map(d=>d.box)]
      .filter(b=>b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0)
      .map(b=>({x:b.x-.02,y:b.y-.02,width:b.width+.04,height:b.height+.04}));
    if (t - session.paletteTime >= 1 || (points.length && !Object.keys(session.palette).length)) {
      const pixels = samplePixels(video);
      const boxes = [...privacy, ...detections.map(d => d.box)].filter(Boolean);
      session.palette = appearance(pixels, points);
      session.roomPalette = roomColors(pixels, boxes);
      session.roomRegions = backgroundRegions(pixels, boxes);
      session.roomDetails = window.ReflectionDetail?.extract(pixels,privacy,outline) || [];
      session.objectColors = new Map(detections.filter(d => d.box&&!sensitive(d)).map(d => [d.id || d.type, objectColor(pixels, d.box, person)]));
      session.paletteTime = t;
    }
    const upper = posture?.upper;
    const threshold = posture?.confidenceThreshold ?? .8;
    const label = upper?.confidence >= threshold && upper.label !== 'TUP' ? upper.label : null;
    if (label !== session.label || t - session.lastTime > 2) {
      session.label = label;
      session.since = t;
      session.counted = false;
    }
    if (label && !session.counted && t - session.since >= 5) {
      session.meta.issueCount++;
      session.counted = true;
    }
    const stamp = session.meta.source === 'camera' ? Date.now() : session.meta.startedAt;
    session.meta.observations ??= [];
    window.HealthVerseStats.addObservation(session.meta.observations, session.meta.id, session.meta.source, stamp, t, posture);
    session.lastTime = t;
    session.meta.frameCount++;
    if(Number.isFinite(video.duration) && video.duration>0)session.meta.sourceDuration=video.duration;
    session.meta.duration=session.meta.sourceDuration??t;
    const meta = { ...session.meta, observations: session.meta.observations.map(row => ({...row})) };
    function prediction(value) {
      return value ? { label: value.label, confidence: value.confidence } : null;
    }
    const frame = {
      secondPose:evidence?.secondPose??undefined,
      limbPixels:window.ReflectionLimbObservation?.capture(session,video,points,t),
      sessionId: meta.id, t, sourceFrameIndex:nativeFrame ? evidence.sourceFrameIndex : undefined, aspect: video.videoWidth / video.videoHeight, landmarks: points,
      personBox: evidence?.personBox ?? null,
      faceObservation:evidence?.faceObservation,
      worldLandmarks: evidence?.worldLandmarks?.length === 33 ? evidence.worldLandmarks.map(({x,y,z,visibility})=>({x,y,z,visibility})) : undefined,
      appearance: points.length ? session.palette : {}, roomPalette: session.roomPalette, roomRegions: session.roomRegions,
      roomDetails: window.ReflectionDetail?.safe(session.roomDetails,privacy) || [],
      posture: upper ? { sampledAt: posture.sourceTime ?? t, upper: prediction(upper), lower: prediction(posture.lower), confidenceThreshold: threshold } : null,
      detections: (detections || []).filter(d => d?.box).map(d => ({
        type: d.type || d.kind, label: d.label, sourceLabel: d.sourceLabel, score: d.score, color: session.objectColors.get(d.id || d.type) || null,
        boundingBox: { originX: d.box.x, originY: d.box.y, width: d.box.width, height: d.box.height }
      }))
    };
    backlog++;
    void enqueue(async () => {
      if (session.failed) return;
      try {
        await write((sessions, frames, media) => {
          sessions.put(meta);frames.put(frame);
          if(meta.frameCount===1 && session.originalFile)media.put({id:meta.id,blob:session.originalFile,offset:0});
        });
        if (meta.frameCount === 1 || meta.frameCount % 16 === 0) emit('change', { id: meta.id });
      } catch (error) {
        session.failed = true;
        emit('error', { id:meta.id, denseJobId:meta.denseJobId||null, message: '本机归档写入失败，已停止本次保存。请检查浏览器存储空间与访问权限。', reason: error.name });
      }
    }).finally(() => { backlog--; });
    return {sessionId:meta.id,t};
  }

  function saveSceneObservation(ref, observation) {
    if(!ref || !observation || !Array.isArray(observation.detections))return Promise.resolve();
    return enqueue(()=>write((_sessions,frames)=>{
      const read=frames.get([ref.sessionId,ref.t]);
      read.onsuccess=()=>{
        if(read.result)frames.put({...read.result,sceneObservation:{model:observation.model,detections:observation.detections}});
      };
    }));
  }

  async function remove(id) {
    if (current?.meta.id === id) end();
    if(writers.has(id))writers.get(id).failed=true;
    await enqueue(() => write((sessions, frames, media) => { media.delete(id); sessions.delete(id); frames.delete(frameRange(id)); }));
    emit('change', { id });
  }

  async function clear() {
    end();
    for(const writer of writers.values())writer.failed=true;
    await enqueue(() => write((sessions, frames, media) => { media.clear(); sessions.clear(); frames.clear(); }));
    emit('change', {});
  }

  window.ReflectionStore = {
    interruptObservation() {
      const row = current?.meta.observations?.at(-1);
      if (row) row.previousTime = null;
    },
    begin, beginFile, end, capture:(...args)=>captureInto(current,...args), remove, clear, saveSceneObservation,
    media:async id=>(await read('media',id))[0],
    saveMedia:(id,blob,offset=0)=>enqueue(()=>write((sessions,frames,media)=>{
      const found=sessions.get(id);found.onsuccess=()=>{if(found.result)media.put({id,blob,offset});};
    })),
    list: async () => (await read('sessions')).sort((a, b) => b.startedAt - a.startedAt),
    frames: id => read('frames', frameRange(id))
  };
})();
