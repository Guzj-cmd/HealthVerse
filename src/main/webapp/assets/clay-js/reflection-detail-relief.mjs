import * as THREE from 'three';

// Detail contract (normalized image coordinates only):
// profile.details = [{id, color, area, points:[{x,y}], lines:[{x1,y1,x2,y2}], supportFrames?}]
// No pixels, crops, image URLs, or per-frame colour grids are accepted or retained here.
const BOARD_WIDTH = 4.5;
const BOARD_HEIGHT = 2.18;
const BOARD_Z = -1.35;
const FLOOR_DEPTH = 3.2;
const FLOOR_LINE = .81;
const VIEW_ANGLE = 1.02;
const TOWARD_X = Math.sin(VIEW_ANGLE);
const TOWARD_Z = Math.cos(VIEW_ANGLE);
const clamp = value => Math.max(0, Math.min(1, Number(value)));
const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function normalizedBox(raw) {
  if (!raw) return null;
  const x = raw.originX ?? raw.x;
  const y = raw.originY ?? raw.y;
  if (![x, y, raw.width, raw.height].every(Number.isFinite)) return null;
  const left = clamp(x), top = clamp(y);
  const right = clamp(x + raw.width), bottom = clamp(y + raw.height);
  if (right <= left || bottom <= top) return null;
  return {x:left, y:top, width:right-left, height:bottom-top};
}

function detailBox(detail) {
  const points = Array.isArray(detail?.points) ? detail.points.filter(point =>
    Number.isFinite(point?.x) && Number.isFinite(point?.y)) : [];
  if (points.length < 3) return null;
  const xs = points.map(point => clamp(point.x));
  const ys = points.map(point => clamp(point.y));
  const x = Math.min(...xs), y = Math.min(...ys);
  return {x, y, width:Math.max(...xs)-x, height:Math.max(...ys)-y, points};
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
    a.y < b.y + b.height && a.y + a.height > b.y;
}

function exclusionBoxes(profile) {
  const boxes = [];
  for (const item of profile?.placements || profile?.detections || []) {
    const box = normalizedBox(item?.boundingBox || item?.box);
    if (box) boxes.push(box);
  }
  for (const key of ['personBoxes', 'privacyBoxes', 'people']) {
    const source = Array.isArray(profile?.[key]) ? profile[key] : [];
    for (const item of source) {
      const box = normalizedBox(item?.boundingBox || item?.box || item);
      if (box) boxes.push(box);
    }
  }
  for (const item of [profile?.personBox, profile?.personBounds]) {
    const box = normalizedBox(item);
    if (box) boxes.push(box);
  }
  return boxes;
}

function wallPoint(point, z = BOARD_Z + .022) {
  return new THREE.Vector3(
    (clamp(point.x) - .5) * BOARD_WIDTH,
    (1 - Math.min(FLOOR_LINE, clamp(point.y)) / FLOOR_LINE) * BOARD_HEIGHT,
    z
  );
}

function floorPoint(point, y = .014) {
  return new THREE.Vector3(
    (clamp(point.x) - .5) * BOARD_WIDTH,
    y,
    BOARD_Z + clamp((clamp(point.y) - FLOOR_LINE) / (1 - FLOOR_LINE)) * FLOOR_DEPTH
  );
}

function softenedColor(value) {
  const sampled = new THREE.Color(validColor(value) ? value : '#a8b8ca');
  return sampled.lerp(new THREE.Color('#fbf3f1'), .34);
}

function signature(profile, details) {
  return JSON.stringify({
    shot:profile?.shot,
    details:details.map(detail => [detail.id, detail.color, detail.area, detail.supportFrames,
      detail.points?.map(point => [point.x, point.y]),
      detail.lines?.map(line => [line.x1, line.y1, line.x2, line.y2])]),
    exclusions:(profile?.placements || profile?.detections || []).map(item => [
      item.id, item.boundingBox || item.box
    ])
  });
}

export function createDetailRelief(scene) {
  const root = new THREE.Group();
  root.name = 'recorded-anonymous-detail-relief';
  root.rotation.y = VIEW_ANGLE;
  const wall = new THREE.Group();
  const floor = new THREE.Group();
  root.add(wall, floor);
  scene.add(root);

  const geometries = [];
  const materials = [];
  let currentSignature = '';
  let hasDetails = false;
  let cameraX = 0;
  let cameraZ = 3.5;

  function clear() {
    wall.clear();
    floor.clear();
    for (const geometry of geometries.splice(0)) geometry.dispose();
    for (const material of materials.splice(0)) material.dispose();
    hasDetails = false;
  }

  function materialFor(color) {
    const material = new THREE.MeshStandardMaterial({
      color:softenedColor(color),
      roughness:.94,
      metalness:0,
      transparent:true,
      opacity:.52,
      depthTest:true,
      depthWrite:true,
      polygonOffset:true,
      polygonOffsetFactor:-1,
      polygonOffsetUnits:-1
    });
    materials.push(material);
    return material;
  }

  function lineMaterial(color) {
    const material = new THREE.LineBasicMaterial({
      color:softenedColor(color).multiplyScalar(.72),
      transparent:true,
      opacity:.82,
      depthTest:true,
      depthWrite:false
    });
    materials.push(material);
    return material;
  }

  function polygon(detail, points, onFloor) {
    const shape = new THREE.Shape();
    points.forEach((point, index) => {
      const projected = onFloor ? floorPoint(point) : wallPoint(point);
      const x = projected.x;
      const y = onFloor ? -projected.z : projected.y;
      if (index) shape.lineTo(x, y); else shape.moveTo(x, y);
    });
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth:onFloor ? .010 : .014,
      bevelEnabled:true,
      bevelSegments:1,
      bevelSize:.006,
      bevelThickness:.004,
      curveSegments:2
    });
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, materialFor(detail.color));
    mesh.name = 'unknown-detail-' + String(detail.id || 'contour');
    mesh.userData.observation = {id:detail.id || null, kind:'unknown-contour', provenance:'derived-no-pixels'};
    if (onFloor) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = .006;
    } else mesh.position.z = BOARD_Z + .008;
    mesh.receiveShadow = true;
    (onFloor ? floor : wall).add(mesh);
  }

  function evidenceLines(detail, onFloor) {
    const positions = [];
    for (const line of detail.lines || []) {
      if (![line?.x1, line?.y1, line?.x2, line?.y2].every(Number.isFinite)) continue;
      const a = onFloor ? floorPoint({x:line.x1,y:line.y1}, .026) : wallPoint({x:line.x1,y:line.y1}, BOARD_Z+.030);
      const b = onFloor ? floorPoint({x:line.x2,y:line.y2}, .026) : wallPoint({x:line.x2,y:line.y2}, BOARD_Z+.030);
      positions.push(a.x,a.y,a.z,b.x,b.y,b.z);
    }
    if (!positions.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometries.push(geometry);
    const lines = new THREE.LineSegments(geometry, lineMaterial(detail.color));
    lines.name = 'unknown-detail-structural-lines';
    lines.userData.observation = {id:detail.id || null, kind:'unknown-line', provenance:'derived-no-pixels'};
    (onFloor ? floor : wall).add(lines);
  }

  function setCameraPosition(position) {
    if (position) {
      if (Number.isFinite(position.x)) cameraX = position.x;
      if (Number.isFinite(position.z)) cameraZ = position.z;
    }
    wall.visible = hasDetails && cameraX * TOWARD_X + cameraZ * TOWARD_Z > BOARD_Z + .18;
    floor.visible = hasDetails;
  }

  function show(profile = {}) {
    const source = Array.isArray(profile?.details) ? profile.details : [];
    const exclusions = exclusionBoxes(profile);
    const details = source.map(detail => ({detail, box:detailBox(detail)}))
      .filter(({detail,box}) => box && box.width >= .035 && box.height >= .035 &&
        !exclusions.some(exclusion => overlaps(box, exclusion)) &&
        Array.isArray(detail.points) && detail.points.length >= 3)
      .slice(0, 16)
      .map(({detail,box}) => ({...detail, points:box.points}));
    const nextSignature = signature(profile, details);
    if (nextSignature === currentSignature) return;
    currentSignature = nextSignature;
    clear();
    for (const detail of details) {
      const centerY = detail.points.reduce((sum, point) => sum + clamp(point.y), 0) / detail.points.length;
      const onFloor = centerY >= FLOOR_LINE;
      polygon(detail, detail.points, onFloor);
      evidenceLines(detail, onFloor);
    }
    hasDetails = details.length > 0;
    root.visible = hasDetails;
    setCameraPosition({x:cameraX,z:cameraZ});
  }

  function dispose() {
    clear();
    scene.remove(root);
  }

  root.visible = false;
  return {show, setCameraPosition, dispose};
}
