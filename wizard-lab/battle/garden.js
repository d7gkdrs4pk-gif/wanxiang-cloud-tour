import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// W.04 original procedural garden, physically expanded from supplied bounds. Geometry, color blocks and baked contact
// shading were authored for this project; no stock scene, picture background,
// licensed third-party art or external network assets are used.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const PALETTE = Object.freeze({
  stone: '#e4ddcc', stoneLight: '#ebe5d6', stoneWarm: '#d7d0bd', stoneSide: '#c1c6bc',
  lilac: '#9c8eb0', frame: '#6d5d82', frameLight: '#9c86b0', glaze: '#679f94',
  glazeLight: '#91bbae', glazeDeep: '#4e7c71', moss: '#617b68', sage: '#91aa85',
  leaf: '#759b7e', leafLight: '#abc095', leafDark: '#557a68', plum: '#7a6589',
  pot: '#a68b9e', potLight: '#c1a8b6', soil: '#62705b', brass: '#c4a369', cap: '#b8aacb'
});

function roundedShape(w, h, r) {
  r = Math.min(r, w * .46, h * .46);
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); s.closePath(); return s;
}

// A gently irregular outline keeps the enlarged garden from reading as one
// giant rectangular display board. Its complete active bounds remain inside.
function gardenShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w * .32, -h * .5);
  s.bezierCurveTo(-w * .48, -h * .50, -w * .51, -h * .39, -w * .49, -h * .26);
  s.bezierCurveTo(-w * .47, -h * .08, -w * .52, h * .16, -w * .48, h * .34);
  s.bezierCurveTo(-w * .46, h * .49, -w * .33, h * .50, -w * .14, h * .50);
  s.bezierCurveTo(w * .10, h * .495, w * .36, h * .51, w * .47, h * .39);
  s.bezierCurveTo(w * .52, h * .26, w * .47, h * .05, w * .50, -h * .16);
  s.bezierCurveTo(w * .52, -h * .36, w * .47, -h * .49, w * .32, -h * .5);
  s.bezierCurveTo(w * .13, -h * .51, -w * .10, -h * .495, -w * .32, -h * .5);
  s.closePath(); return s;
}
function lowWallGeometry(points, width = .20, height = .31, divisions = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const profile = [[-width / 2, 0], [width / 2, 0], [width / 2, height * .67], [width * .31, height], [-width * .31, height], [-width / 2, height * .67]];
  const p = [], index = [], n = profile.length;
  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions, c = curve.getPoint(t), tangent = curve.getTangent(t), side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    for (const [cross, up] of profile) p.push(c.x + side.x * cross, up, c.z + side.z * cross);
  }
  for (let i = 0; i < divisions; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n;
    index.push(a, c, b, b, c, d);
  }
  for (let i = 1; i < n - 1; i++) { index.push(0, i, i + 1); const end = divisions * n; index.push(end, end + i + 1, end + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

function softBox(w, h, d, bevel = .05) {
  const r = Math.min(bevel, w * .16, h * .23, d * .20);
  const g = new THREE.ExtrudeGeometry(roundedShape(w - 2 * r, h - 2 * r, r * .8), {
    depth: d - 2 * r, steps: 1, bevelEnabled: true, bevelSize: r, bevelThickness: r,
    bevelSegments: 1, curveSegments: 2
  });
  g.translate(0, 0, -(d - 2 * r) / 2); return g;
}
function tube(points, radius, segments = 9, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, segments, radius, radial, false);
}
function leafGeometry(length = .75, width = .3, curl = .3) {
  const p = [], idx = [], rings = 5, sides = 4;
  for (let j = 0; j < rings; j++) {
    const t = j / (rings - 1), w = Math.max(.012, Math.sin(Math.PI * t) ** .8 * width / 2);
    for (let k = 0; k < sides; k++) {
      const a = k * TAU / sides;
      p.push(Math.cos(a) * w, t * length, t * t * curl + Math.sin(a) * w * .25);
    }
  }
  for (let j = 0; j < rings - 1; j++) for (let k = 0; k < sides; k++) {
    const a = j * sides + k, b = j * sides + (k + 1) % sides, c = a + sides, d = b + sides;
    idx.push(a, c, b, b, c, d);
  }
  idx.push(0, 1, 2, 0, 2, 3); const e = (rings - 1) * sides; idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function quadGeometry(points) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g;
}

// Ground painting is a low-frequency color/AO field, not a grid texture. The
// scene's paving slabs, pots, foliage and greenhouse remain volumetric meshes.
function groundTexture(shadows, plantedFootprints = [], field) {
  const w = 384, h = 576, data = new Uint8Array(w * h * 4);
  const lawn = [126, 158, 112], court = [211, 208, 187], edge = [121, 151, 110];
  for (let iy = 0; iy < h; iy++) for (let ix = 0; ix < w; ix++) {
    const x = (ix / (w - 1) - .5) * field.textureWidth + field.centerX, y = (iy / (h - 1) - .5) * field.textureDepth + field.centerY;
    const curve = field.centerX + .55 * Math.sin(y * .39) + .16 * Math.sin(y * .83);
    const side = Math.abs(x - curve), rear = smooth(Math.abs(field.minY) - 1, Math.abs(field.minY) + 1.4, -y);
    const plaza = 1 - smooth(.64, 1.12, ((x - field.centerX) / 3.20) ** 2 + ((y - .2) / 4.15) ** 2);
    let paving = Math.max(1 - smooth(2.12, 3.23, side), plaza * .95) * (1 - rear * .30);
    // Wide soft cross-paths and broad lawn beds continue across the larger
    // walkable world. None of these color islands creates an invisible wall.
    const crossCurve = .6 + .65 * Math.sin(x * .44);
    const crossPath = (1 - smooth(.62, 1.36, Math.abs(y - crossCurve))) * (1 - smooth(3.6, field.maxX + .6, Math.abs(x)));
    paving = Math.max(paving, crossPath * .84);
    // Broad planted-color islands are flat, traversable grass, not new walls.
    for (const o of plantedFootprints) {
      const dx = (x - o.x) / .97, dy = (y - o.y) / 1.07;
      paving *= 1 - (1 - smooth(.35, 1.3, dx * dx + dy * dy)) * .64;
    }
    const macro = Math.sin(x * 1.38 + y * .22) * 1.5 + Math.cos(y * 1.65 - x * .38) * 1.5;
    const bed = smooth(field.maxX - .15, field.maxX + 1.15, side) * .14;
    let shade = 1;
    for (const s of shadows) {
      const dx = (x - s.x) / s.rx, dy = (y - s.y) / s.ry, q = dx * dx + dy * dy;
      if (q < 10) shade *= 1 - Math.exp(-q * 1.8) * s.alpha;
    }
    const n = (iy * w + ix) * 4;
    for (let c = 0; c < 3; c++) data[n + c] = clamp(Math.round(((lawn[c] * (1 - paving) + court[c] * paving) * (1 - bed) + edge[c] * bed + macro) * shade), 0, 255);
    data[n + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true; return tex;
}

export function createGarden({ scene, softwareRendering = false, toWorld = (x, y, height = 0) => new THREE.Vector3(x, height, y), bounds = {}, obstacles = [] } = {}) {
  if (!scene?.add) throw Error('Garden requires a Three scene');
  const walk = {
    minX: Number.isFinite(bounds.minX) ? bounds.minX : -5.4, maxX: Number.isFinite(bounds.maxX) ? bounds.maxX : 5.4,
    minY: Number.isFinite(bounds.minY) ? bounds.minY : -9.2, maxY: Number.isFinite(bounds.maxY) ? bounds.maxY : 9.2
  };
  const field = { ...walk, centerX: (walk.minX + walk.maxX) / 2, centerY: (walk.minY + walk.maxY) / 2 - .65,
    width: walk.maxX - walk.minX + 3.35, depth: walk.maxY - walk.minY + 6.45,
    textureWidth: walk.maxX - walk.minX + 3.85, textureDepth: walk.maxY - walk.minY + 6.95 };
  const group = new THREE.Group(); group.name = 'W04_original_expanded_crooked_garden'; scene.add(group);
  const origin = toWorld(0, 0, 0), r = toWorld(1, 0, 0).sub(origin).normalize(), d = toWorld(0, 1, 0).sub(origin).normalize();
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, new THREE.Vector3(0, 1, 0), d)); group.position.copy(origin);
  const bins = new Map([['solid', []], ['glass', []], ['brass', []]]), matrices = new THREE.Object3D(), resources = [], shadows = [];
  const objectCounts = { greenhouse: 1, activeObstaclePlanters: 0, borderPots: 0, pavingSlabs: 0, leafBlades: 0, mushrooms: 0, lowWalls: 0 };
  let disposed = false, lastTime = 0;
  function add(g, color, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], kind = 'solid') {
    let a = g.index ? g.toNonIndexed() : g; if (a !== g) g.dispose();
    for (const name of Object.keys(a.attributes)) if (name !== 'position' && name !== 'normal') a.deleteAttribute(name);
    if (!a.attributes.normal) a.computeVertexNormals();
    matrices.position.fromArray(position); matrices.rotation.set(...rotation); matrices.scale.fromArray(scale); matrices.updateMatrix(); a.applyMatrix4(matrices.matrix);
    const base = new THREE.Color(color), pos = a.attributes.position, nor = a.attributes.normal, colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const ao = .94 + clamp(pos.getY(i) / 3.5) * .035 + clamp(nor.getY(i), -1, 1) * .025;
      colors[i * 3] = base.r * ao; colors[i * 3 + 1] = base.g * ao; colors[i * 3 + 2] = base.b * ao;
    }
    a.setAttribute('color', new THREE.BufferAttribute(colors, 3)); bins.get(kind).push(a);
  }
  function rod(a, b, radius, color = PALETTE.frame, kind = 'solid', radial = 6) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
    const g = new THREE.CylinderGeometry(radius, radius, v.length(), radial, 1); g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); add(g, color, [0, 0, 0], [0, 0, 0], [1, 1, 1], kind);
  }
  function foliage(x, y, baseHeight, size = 1, count = 4, seed = 0) {
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count + seed, len = size * (.6 + .2 * Math.sin(i * 2.3 + seed));
      add(leafGeometry(len, size * .30, size * .46), [PALETTE.leaf, PALETTE.leafLight, PALETTE.leafDark][i % 3], [x, baseHeight, y], [.1, a, (i % 2 ? 1 : -1) * .23]); objectCounts.leafBlades++;
    }
  }
  function pot(x, y, radius, height, color, planted = true, seed = 0, active = false) {
    // A heavy open rolled lip and tapered belly provide a real landing point.
    const prof = [[radius * .58, 0], [radius * .69, .08 * height], [radius * .87, .72 * height], [radius, .92 * height], [radius, height], [radius * .78, height], [radius * .76, .86 * height]].map(p => new THREE.Vector2(...p));
    add(new THREE.LatheGeometry(prof, 10), color, [x, .012, y]);
    const soil = new THREE.CylinderGeometry(radius * .77, radius * .77, .018, 10); add(soil, PALETTE.soil, [x, height * .88, y]);
    add(new THREE.TorusGeometry(radius * .89, radius * .105, 4, 12), color === PALETTE.plum ? PALETTE.potLight : PALETTE.lilac, [x, height * .97, y], [Math.PI / 2, 0, 0]);
    if (planted) foliage(x, y, height * .9, radius * 2.0, active ? 5 : 3, seed);
    shadows.push({ x: x + .14, y: y + .20, rx: radius * 1.45, ry: radius * .95, alpha: .32 });
    shadows.push({ x, y: y + .04, rx: radius * .91, ry: radius * .66, alpha: .13 });
    objectCounts[active ? 'activeObstaclePlanters' : 'borderPots']++;
  }
  function mushroom(x, y, height, capRadius, color) {
    add(new THREE.CylinderGeometry(.07 * height, .1 * height, height * .64, 7), PALETTE.stoneLight, [x, height * .33, y], [0, 0, .09]);
    const cap = new THREE.SphereGeometry(capRadius, 10, 5, 0, TAU, 0, Math.PI * .52); add(cap, color, [x, height * .66, y], [0, 0, .07], [1, .55, 1]);
    add(new THREE.CylinderGeometry(capRadius, capRadius * .75, .035, 10), PALETTE.potLight, [x, height * .64, y]);
    shadows.push({ x: x + .08, y: y + .1, rx: capRadius, ry: capRadius * .65, alpha: .10 }); objectCounts.mushrooms++;
  }

  // Low beveled island edge; the complete active floor remains at height zero.
  const island = new THREE.ExtrudeGeometry(gardenShape(field.width, field.depth), { depth: .18, steps: 1, bevelEnabled: true, bevelSegments: 1, bevelSize: .12, bevelThickness: .08, curveSegments: 3 });
  island.rotateX(-Math.PI / 2); add(island, PALETTE.stoneSide, [field.centerX, -.30, field.centerY]);

  // Broad, irregular nearly-flush stones follow the complete enlarged route.
  // Large slabs and a soft grass plaza remain readable after the camera widens.
  const paving = [], rowCount = Math.max(9, Math.ceil((walk.maxY - walk.minY) / 1.42));
  for (let i = 0; i < rowCount; i++) {
    const y = walk.minY + .48 + i * ((walk.maxY - walk.minY - .96) / (rowCount - 1));
    const curve = field.centerX + .55 * Math.sin(y * .39) + .16 * Math.sin(y * .83);
    paving.push([curve + (i % 2 ? .68 : -.68), y, 1.78 + (i % 3) * .045, 1.28 + (i % 2) * .11, (i % 2 ? 1 : -1) * .035]);
  }
  for (const [x, y, w, h, a] of paving) {
    const g = new THREE.ExtrudeGeometry(roundedShape(w, h, .25), { depth: .018, steps: 1, bevelEnabled: true, bevelSegments: 1, bevelSize: .025, bevelThickness: .008, curveSegments: 2 });
    g.rotateX(-Math.PI / 2); add(g, objectCounts.pavingSlabs % 3 === 0 ? PALETTE.stoneWarm : PALETTE.stoneLight, [x, -.025, y], [0, a, 0]); objectCounts.pavingSlabs++;
  }

  const supplied = obstacles.length ? obstacles : [{ x: -2.4, y: -.8, r: .48 }, { x: 2.4, y: 1, r: .48 }];
  for (let i = 0; i < supplied.length; i++) { const o = supplied[i]; pot(o.x, o.y, Math.max(.15, o.r || .48), .63, i % 2 ? PALETTE.plum : PALETTE.pot, true, i * .7, true); }

  // Every decorative base is outside the supplied walking bounds. Broad
  // foreground beds, side planting and a low curving garden wall describe a
  // bigger physical garden rather than extra empty floor around the old set.
  const leftX = walk.minX - .80, rightX = walk.maxX + .80;
  pot(field.centerX - 4.35, walk.maxY + 1.90, .43, .78, PALETTE.plum, true, .2);
  pot(field.centerX + 4.35, walk.maxY + 1.91, .43, .91, PALETTE.pot, true, .9);
  pot(leftX, walk.minY * .48, .46, .83, PALETTE.pot, true, 1.2);
  pot(rightX, walk.maxY * .30, .42, .72, PALETTE.plum, true, .4);
  pot(field.centerX - 4.45, walk.minY - 1.04, .40, .70, PALETTE.plum, true, .8);
  pot(field.centerX + 4.45, walk.minY - 1.16, .45, .88, PALETTE.pot, true, .3);
  for (const [x, y, h, r, c] of [
    [leftX + .04, walk.minY * .10, .82, .41, PALETTE.cap], [leftX - .22, walk.minY * .10 + .30, .48, .29, PALETTE.plum],
    [rightX - .03, walk.maxY * .62, .75, .36, PALETTE.cap], [rightX + .24, walk.maxY * .62 + .3, .44, .26, PALETTE.lilac],
    [field.centerX + 2.95, walk.maxY + 1.03, .57, .33, PALETTE.cap]
  ]) mushroom(x, y, h, r, c);
  for (const [x, y, size, angle] of [
    [leftX - .20, walk.minY * .72, 1.16, 1.2], [rightX + .12, walk.maxY * .02, 1.18, .8],
    [leftX - .13, walk.maxY * .60, 1.10, .1], [rightX + .15, walk.minY * .70, 1.12, 2.1],
    [field.centerX - 2.75, walk.maxY + 1.49, 1.12, .6], [field.centerX + 2.70, walk.minY - 1.28, 1.15, 1.1]
  ]) foliage(x, y, .02, size, 3, angle);
  const wallPaths = [
    [[walk.minX - .64, walk.minY + .38], [walk.minX - .80, walk.minY * .48], [walk.minX - .61, -.4], [walk.minX - .79, walk.maxY * .49], [walk.minX - .55, walk.maxY - .15]],
    [[walk.maxX + .64, walk.minY + .38], [walk.maxX + .80, walk.minY * .48], [walk.maxX + .61, .4], [walk.maxX + .79, walk.maxY * .49], [walk.maxX + .55, walk.maxY - .15]],
    [[walk.minX - .48, walk.maxY + .72], [field.centerX - 3.1, walk.maxY + 1.10], [field.centerX, walk.maxY + 1.27], [field.centerX + 3.1, walk.maxY + 1.10], [walk.maxX + .48, walk.maxY + .72]],
    [[walk.minX - .48, walk.minY - .65], [walk.minX + .22, walk.minY - 1.20], [field.centerX - 3.22, walk.minY - 1.28]],
    [[walk.maxX + .48, walk.minY - .65], [walk.maxX - .22, walk.minY - 1.20], [field.centerX + 3.22, walk.minY - 1.28]]
  ];
  for (let i = 0; i < wallPaths.length; i++) {
    add(lowWallGeometry(wallPaths[i], .22, .31, i < 3 ? 10 : 6), '#b8bea9');
    if (i < 3) add(tube(wallPaths[i].map(([x, y]) => [x, .30, y]), .025, 10, 4), '#9b9d91');
    objectCounts.lowWalls++;
  }

  // Crooked miniature greenhouse: thick foundation, recessed door and opaque
  // frosted panes under three real curved roof arches, not a painted back wall.
  const gz = walk.minY - 1.80, half = 2.60, depth = 1.72, eave = 1.72, rise = 1.40, greenhouseScale = 1.10;
  const greenhouseStarts = Object.fromEntries([...bins].map(([name, list]) => [name, list.length]));
  add(softBox(5.48, .24, 1.96, .055), PALETTE.stoneWarm, [0, .10, gz]);
  add(softBox(5.30, .13, 1.83, .035), PALETTE.stoneLight, [0, .285, gz]);
  for (const z of [gz - depth / 2, gz, gz + depth / 2]) {
    const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; pts.push([-half * Math.cos(a) + .20 * Math.sin(a), eave + rise * Math.sin(a), z]); }
    add(tube(pts, .080, 11, 5), PALETTE.frameLight);
  }
  for (const x of [-half, 0, half]) rod([x, eave, gz - depth / 2], [x, eave, gz + depth / 2], .043, PALETTE.frame);
  rod([.20, eave + rise, gz - depth / 2 - .05], [.20, eave + rise, gz + depth / 2 + .05], .055, PALETTE.frameLight);
  for (const z of [gz - depth / 2, gz + depth / 2]) for (const x of [-half, -1.29, 1.29, half]) rod([x, .30, z], [x, eave + .01, z], .073, PALETTE.frame);
  for (const z of [gz - depth / 2, gz + depth / 2]) rod([-half, .94, z], [half, .94, z], .047, PALETTE.frameLight);
  for (const x of [-half, half]) {
    rod([x, .94, gz - depth / 2], [x, .94, gz + depth / 2], .036, PALETTE.frameLight);
    add(quadGeometry([[x, .34, gz - depth / 2], [x, .34, gz + depth / 2], [x, eave, gz + depth / 2], [x, eave, gz - depth / 2]]), PALETTE.glazeDeep, [0, 0, 0], [0, 0, 0], [1, 1, 1], 'glass');
  }
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 8, b = Math.PI * (i + 1) / 8;
    const ax = -half * Math.cos(a) + .20 * Math.sin(a), ay = eave + rise * Math.sin(a), bx = -half * Math.cos(b) + .20 * Math.sin(b), by = eave + rise * Math.sin(b);
    add(quadGeometry([[ax, ay, gz - depth / 2], [ax, ay, gz + depth / 2], [bx, by, gz + depth / 2], [bx, by, gz - depth / 2]]), i % 3 === 0 ? PALETTE.glazeLight : PALETTE.glaze, [0, 0, 0], [0, 0, 0], [1, 1, 1], 'glass');
    if (i > 0) rod([ax, ay, gz - depth / 2], [ax, ay, gz + depth / 2], .032, PALETTE.frameLight);
  }
  for (const z of [gz - depth / 2, gz + depth / 2]) {
    const shape = new THREE.Shape(); shape.moveTo(-half, .32); shape.lineTo(half, .32); shape.lineTo(half, eave);
    for (let i = 10; i >= 0; i--) { const a = Math.PI * i / 10; shape.lineTo(-half * Math.cos(a) + .20 * Math.sin(a), eave + rise * Math.sin(a)); }
    shape.closePath(); add(new THREE.ShapeGeometry(shape, 3), z > gz ? PALETTE.glaze : PALETTE.glazeDeep, [0, 0, z], [0, 0, 0], [1, 1, 1], 'glass');
  }
  // Tall rounded inset door, with a subtly leaning arch and two physical steps.
  const doorX = .17, front = gz + depth / 2 + .042;
  // A real open frame: its inner bevel projects ahead of the inset door.
  // A solid outer box would hide a supposedly recessed door behind its face.
  const doorFrameShape = roundedShape(1.30, 2.12, .17);
  doorFrameShape.holes.push(roundedShape(.98, 1.80, .12));
  const doorFrame = new THREE.ExtrudeGeometry(doorFrameShape, { depth: .18, steps: 1, bevelEnabled: true, bevelSegments: 1, bevelSize: .025, bevelThickness: .025, curveSegments: 3 });
  add(doorFrame, PALETTE.frame, [doorX, 1.28, front - .015]);
  add(softBox(.98, 1.80, .045, .08), '#426b63', [doorX, 1.28, front + .025], [0, 0, -.024], [1, 1, 1], 'glass');
  rod([doorX, .43, front + .058], [doorX, 2.08, front + .058], .026, PALETTE.frameLight);
  rod([doorX - .44, 1.33, front + .058], [doorX + .44, 1.33, front + .058], .027, PALETTE.frameLight);
  const arch = [[doorX - .64, .30, front + .06], [doorX - .66, 1.82, front + .06], [doorX - .38, 2.36, front + .06], [doorX + .12, 2.49, front + .06], [doorX + .60, 2.17, front + .06], [doorX + .65, .30, front + .06]];
  add(tube(arch, .080, 15, 5), PALETTE.frameLight);
  add(softBox(1.62, .10, .38, .025), PALETTE.stoneWarm, [doorX, .06, front + .18]);
  add(softBox(1.82, .07, .44, .025), PALETTE.stoneLight, [doorX, .015, front + .34]);
  add(new THREE.SphereGeometry(.053, 7, 5), PALETTE.brass, [doorX + .31, 1.20, front + .085], [0, 0, 0], [1, 1, .55], 'brass');
  // Physical window shelves and original little potion silhouettes create
  // depth/craft cues beneath the frosted front panes, within the framing lip.
  for (const x of [-1.79, 1.76]) {
    add(softBox(1.32, .085, .19, .024), '#8b7c90', [x, .82, front + .10]);
    add(softBox(1.20, .045, .14, .012), '#bba68a', [x, .87, front + .12], [0, 0, 0], [1, 1, 1], 'brass');
    const bottles = [[-.40, .105, .38, '#aac0a2'], [0, .135, .48, '#bc9d7e'], [.39, .10, .34, '#8a91a7']];
    for (const [dx, radius, height, color] of bottles) {
      const profile = [[radius * .78, 0], [radius, height * .18], [radius * .98, height * .61], [radius * .47, height * .77], [radius * .47, height]].map(p => new THREE.Vector2(...p));
      add(new THREE.LatheGeometry(profile, 8), color, [x + dx, .90, front + .09]);
      add(new THREE.CylinderGeometry(radius * .53, radius * .53, .045, 7), '#b49c79', [x + dx, .90 + height, front + .09], [0, 0, 0], [1, 1, 1], 'brass');
    }
  }
  // The cream plinth is thicker than a line, with visible front and side faces.
  add(softBox(2.02, .24, .13, .04), '#c4c4af', [-1.67, .45, front + .015]);
  add(softBox(2.02, .24, .13, .04), '#c4c4af', [1.68, .45, front + .015]);
  // A modest crooked copper vent/finial gives the building a peculiar profile.
  add(tube([[1.43, 2.71, gz - .38], [1.51, 3.08, gz - .38], [1.35, 3.40, gz - .40], [1.50, 3.50, gz - .40]], .075, 7, 6), PALETTE.brass, [0, 0, 0], [0, 0, 0], [1, 1, 1], 'brass');
  add(new THREE.SphereGeometry(.11, 7, 5), PALETTE.brass, [1.50, 3.51, gz - .40], [0, 0, 0], [1, .45, 1], 'brass');
  // Frosted pane sheen is geometry inside the pane, with no transparency pass.
  for (const [x, y, w, h] of [[-1.93, 1.27, .14, .72], [1.84, 1.28, .14, .72], [-.80, 2.43, .12, .43]]) add(softBox(w, h, .006, .001), PALETTE.glazeLight, [x, y, front - .025], [0, 0, -.24], [1, 1, 1], 'glass');
  const greenhouseTransform = new THREE.Matrix4().makeTranslation(field.centerX, 0, gz)
    .multiply(new THREE.Matrix4().makeScale(greenhouseScale, greenhouseScale, greenhouseScale))
    .multiply(new THREE.Matrix4().makeTranslation(0, 0, -gz));
  for (const [name, list] of bins) for (let i = greenhouseStarts[name]; i < list.length; i++) list[i].applyMatrix4(greenhouseTransform);
  shadows.push({ x: field.centerX + .27, y: gz + .58 * greenhouseScale, rx: 3.08 * greenhouseScale, ry: .90 * greenhouseScale, alpha: .30 });
  shadows.push({ x: field.centerX + .45, y: gz + 1.32 * greenhouseScale, rx: 2.70 * greenhouseScale, ry: .95 * greenhouseScale, alpha: .15 });

  const texture = groundTexture(shadows, supplied, field), groundGeometry = new THREE.ShapeGeometry(gardenShape(field.width, field.depth), 6);
  // Software rasterizers shade almost the complete viewport for this floor.
  // Its original color/contact-AO is already baked; diffuse-only lighting
  // avoids per-pixel PBR work while retaining the actual scene light direction.
  // Physical GPU mode keeps the original Standard material and real shadows.
  const groundMaterial = softwareRendering
    ? new THREE.MeshLambertMaterial({ map: texture })
    : new THREE.MeshStandardMaterial({ map: texture, roughness: .97, metalness: 0 });
  groundGeometry.rotateX(-Math.PI / 2);
  const uv = groundGeometry.attributes.uv, gp = groundGeometry.attributes.position; for (let i = 0; i < uv.count; i++) { uv.setX(i, gp.getX(i) / field.textureWidth + .5); uv.setY(i, gp.getZ(i) / field.textureDepth + .5); }
  const ground = new THREE.Mesh(groundGeometry, groundMaterial); ground.name = 'original_soft_courtyard_floor'; ground.position.set(field.centerX, -.018, field.centerY); ground.receiveShadow = !softwareRendering; ground.castShadow = false; group.add(ground); resources.push(groundGeometry, groundMaterial, texture);
  // The software profile uses diffuse lighting for static scene batches.
  // Geometry, normals, vertex colors and sidedness stay identical. Physical
  // GPU rendering retains the authored roughness/metalness PBR materials.
  const materials = {
    solid: softwareRendering
      ? new THREE.MeshLambertMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .87, metalness: 0 }),
    glass: softwareRendering
      ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .43, metalness: .08, side: THREE.DoubleSide }),
    brass: softwareRendering
      ? new THREE.MeshLambertMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .47, metalness: .30 })
  };
  let totalTriangles = (groundGeometry.index?.count || groundGeometry.attributes.position.count) / 3, drawCalls = 1;
  for (const [name, list] of bins) {
    if (!list.length) { materials[name].dispose(); continue; }
    const g = mergeGeometries(list, false); for (const a of list) a.dispose();
    if (!g) throw Error('Garden geometry merge failed: ' + name); g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, materials[name]); mesh.name = 'original_garden_' + name; mesh.castShadow = !softwareRendering; mesh.receiveShadow = !softwareRendering; group.add(mesh); resources.push(g, materials[name]); totalTriangles += (g.index?.count || g.attributes.position.count) / 3; drawCalls++;
  }
  const stats = { version: 'W.04', original: true, geometry: 'project-authored beveled/lathed/curved meshes merged by three material families', texture: 'original low-frequency color and static contact-AO DataTexture384x576', staticDrawCalls: drawCalls, triangles: totalTriangles, softwareRendering: !!softwareRendering, groundLighting: softwareRendering ? 'Lambert diffuse with original baked contact-AO' : 'Standard roughness.97 with dynamic shadows', staticLighting: softwareRendering ? 'Lambert diffuse for floor/solid/glass/brass; original normals and colors' : 'Standard PBR authored roughness/metalness with dynamic shadows', objects: { ...objectCounts }, activeObstacleFootprints: supplied.map(o => ({ x: o.x, y: o.y, r: o.r })), bounds: { ...walk }, floor: { width: field.width, depth: field.depth, centerX: field.centerX, centerY: field.centerY, organicOutline: true, wideWalkableGrass: true }, worldBasis: { right: r.toArray(), down: d.toArray(), origin: origin.toArray() }, greenhouse: { center: { x: field.centerX, y: gz }, width: 5.48 * greenhouseScale, depth: 1.96 * greenhouseScale, height: 3.62 * greenhouseScale, opaqueGlass: true }, extraActiveCollisionObstacles: 0 };
  return {
    update(time = 0) { if (!disposed && Number.isFinite(time)) lastTime = time; },
    snapshot() { return { ...stats, objects: { ...stats.objects }, activeObstacleFootprints: stats.activeObstacleFootprints.map(o => ({ ...o })), bounds: { ...stats.bounds }, lastTime, disposed }; },
    dispose() { if (disposed) return; disposed = true; scene.remove(group); for (const r of resources) r.dispose(); group.clear(); }
  };
}
