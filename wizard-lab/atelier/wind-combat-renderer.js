import * as THREE from 'three';
import { createCombatRenderer as createGardenRenderer } from './combat-renderer.js?v=g22';
import { createStormglassArt } from './stormglass-art.js?v=w11';
import { createCorridorCreatures } from './corridor-creatures.js?v=w17';
import { createHostileShotArt } from './hostile-shot-art.js?v=w17';

const TAU = 2 * Math.PI;
const clamp = value => Math.min(1, Math.max(0, value));
const forms = new Set(['frost-front', 'gale-lance', 'storm-cloud', 'ember-stream']);
const atlasSize = 512;
const frames = {
  frost: [2, 38, 253, 154], lance: [264, 33, 507, 96], flame: [4, 204, 252, 320],
  cloud: [267, 143, 505, 287], chip: [4, 369, 75, 438], bolt: [80, 351, 135, 495],
  shadow: [161, 374, 261, 456], glint: [275, 369, 320, 428], ember: [334, 376, 372, 409]
};
const metrics = () => ({ frostFronts: 0, galeLances: 0, stormClouds: 0, emberStreams: 0, cloudStrikes: 0, lanceImpacts: 0 });

// The atlas is drawn once in a shared batch. Coordinates come from the same travelling
// front, swept segment or stationary cloud that the battle uses to resolve its hits.
function createWindArt({scene, toWorld, refinedWind=false}) {
  const capacity = 192;
  const positions = new Float32Array(capacity * 4 * 3);
  const uvs = new Float32Array(capacity * 4 * 2);
  const opacity = new Float32Array(capacity * 4);
  const indices = new Uint16Array(capacity * 6);
  const geometry = new THREE.BufferGeometry();
  for (const [name, array, size] of [['position', positions, 3], ['uv', uvs, 2], ['windOpacity', opacity, 1]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage));
  }
  geometry.setIndex(new THREE.BufferAttribute(indices, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.MeshBasicMaterial({
    transparent: true, alphaTest: .012, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float windOpacity; varying float vWindOpacity;\n' + shader.vertexShader;
    shader.fragmentShader = 'varying float vWindOpacity;\n' + shader.fragmentShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWindOpacity=windOpacity;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vWindOpacity;');
  };
  material.customProgramCacheKey = () => 'w071-wind-contact-atlas';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Wind combinations · physical spell silhouettes';
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.visible = false;
  scene.add(mesh);

  const right = toWorld(1, 0, 0).sub(toWorld(0, 0, 0)).normalize();
  const front = toWorld(0, 1, 0).sub(toWorld(0, 0, 0)).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const view = front.clone().multiplyScalar(12).addScaledVector(up, 9.6).normalize();
  const screenUp = new THREE.Vector3().crossVectors(view, right).normalize();
  const depth = new Float32Array(capacity);
  const order = new Uint16Array(capacity);
  const center = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const forward = new THREE.Vector3(), across = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const hits = [];
  let used = 0, drops = 0, peak = 0, coverage = metrics(), maximum = metrics();
  let runId, configVersion, disposed = false, texture;

  const loader = new THREE.TextureLoader();
  const url = ext => new URL('./assets/wind-forms.' + ext + '?v=w071', import.meta.url).href;
  const ready = loader.loadAsync(url('png')).catch(() => loader.loadAsync(url('svg'))).then(result => {
    if (disposed) { result.dispose(); return; }
    texture = result;
    texture.colorSpace = THREE.SRGBColorSpace;
    material.map = texture;
    material.needsUpdate = true;
  });

  function quad(frame, at, axisU, axisV, alpha = 1) {
    if (alpha <= .015) return;
    if (used === capacity) { drops++; return; }
    const [x0, y0, x1, y1] = frames[frame];
    const offset = used * 4;
    for (let corner = 0; corner < 4; corner++) {
      const col = corner === 1 || corner === 2 ? 1 : 0;
      const row = corner >= 2 ? 1 : 0;
      const index = offset + corner;
      positions[index * 3] = at.x + axisU.x * (col - .5) + axisV.x * (row - .5);
      positions[index * 3 + 1] = at.y + axisU.y * (col - .5) + axisV.y * (row - .5);
      positions[index * 3 + 2] = at.z + axisU.z * (col - .5) + axisV.z * (row - .5);
      uvs[index * 2] = (col ? x1 : x0) / atlasSize;
      uvs[index * 2 + 1] = 1 - (row ? y0 : y1) / atlasSize;
      opacity[index] = alpha;
    }
    depth[used] = at.dot(view);
    order[used] = used;
    used++;
  }

  function facingCard(frame, x, y, height, width, tall, alpha, lean = 0) {
    toWorld(x, y, height, center);
    u.copy(right).multiplyScalar(width);
    v.copy(screenUp).multiplyScalar(tall).addScaledVector(right, lean);
    quad(frame, center, u, v, alpha);
  }

  // Longitudinal art is registered either to an exact ground strip, or to the spike's
  // projected heading. Its bright tip stops at the collider and its pointed tails trail it.
  function strip(frame, a, length, width, height, alpha, ground) {
    toWorld(a.x, a.y, height, center);
    u.copy(forward).multiplyScalar(length);
    center.addScaledVector(u, -.49);
    if (ground) {
      v.copy(across).multiplyScalar(width);
    } else {
      v.crossVectors(view, forward).normalize().multiplyScalar(width);
    }
    quad(frame, center, u, v, alpha);
  }

  function frostFront(a, fade) {
    const width = a.halfWidth, bend = a.bend, depth = a.halfDepth * 2 + bend;
    const tilt = a.dirY > 0 ? -.7 : .7;
    toWorld(a.x, a.y, .45, center);
    center.addScaledVector(forward, -depth * .45);
    u.copy(across).multiplyScalar(width * 2.03);
    v.copy(forward).multiplyScalar(depth).addScaledVector(up, tilt);
    quad('frost', center, u, v, fade);
    for (let i = 0; i < 5; i++) {
      const t = (a.age * 1.55 + i * .37) % 1;
      const side = (i - 2) * width * .43;
      const back = bend * (side / width) ** 2 + t * .65;
      const x = a.x - a.dirY * side - a.dirX * back, y = a.y + a.dirX * side - a.dirY * back;
      const size = .18 + .21 * (i % 2);
      facingCard('chip', x, y, .23 + Math.sin(t * Math.PI) * .57, size, size * 1.5, Math.sin(t * Math.PI) * fade, side * .09);
    }
    coverage.frostFronts++;
  }
  function galeLance(a, fade) {
    const length = Math.min(2.7, .65 + Math.hypot(a.x - a.fromX, a.y - a.fromY));
    strip('lance', a, length, .79, .82, fade, false);
    facingCard('glint', a.x, a.y, .83, .21, .32, fade * .9);
    coverage.galeLances++;
  }
  function stormCloud(a, fade) {
    const lift = 2.38 + Math.sin(a.age * 3.2) * .07;
    const width = a.r * 1.75, flex = Math.sin(a.age * 3) * .037;
    toWorld(a.x, a.y, .033, center);
    u.copy(right).multiplyScalar(a.r * 2.05);
    v.copy(front).multiplyScalar(a.r * 1.55);
    quad('shadow', center, u, v, fade * .64);
    facingCard('cloud', a.x, a.y, lift, width * (1 + flex), width * (.58 - flex), fade);
    coverage.stormClouds++;
  }
  // Lay two bent ribbons along the physical trail. Their free ends undulate,
  // but both leading edges terminate at the real moving contact.
  function flameRibbon(a, length, lane, fade) {
    const segments=4, phase=a.age*13+a.id*.77;
    const [x0,y0,x1,y1]=frames.flame;
    for(let i=0;i<segments;i++){
      if(used===capacity){drops++;return;}
      const offset=used*4;
      for(let j=0;j<4;j++){
        const along=(i+Number(j===1 || j===2))/segments;
        const tail=1-along, side=j>=2?1:-1;
        const offsetAcross=lane*a.halfWidth*tail*(.52+.32*Math.sin(phase+along*5));
        const breadth=a.halfWidth*(lane>0?.43:.56)*(.72+.28*Math.sin(along*Math.PI));
        toWorld(a.x,a.y,.17+.16*along+.14*tail*(1+Math.sin(phase+along*5+lane)),p);
        p.addScaledVector(forward,-tail*length).addScaledVector(across,offsetAcross+side*breadth);
        p.toArray(positions,(offset+j)*3);
        uvs[(offset+j)*2]=(x0+(x1-x0)*along)/atlasSize;
        uvs[(offset+j)*2+1]=1-(side>0?y0:y1)/atlasSize;
        opacity[offset+j]=fade*(.6+.4*along);
      }
      // Sort each patch with the wind atlas's other transparent sprites.
      depth[used]=p.dot(view);order[used]=used;used++;
    }
  }
  function emberStream(a, fade) {
    if(refinedWind){
      const length=Math.max(.18,a.trailLength);
      strip('flame',a,length,a.halfWidth*2,.085,fade*.68,true);
      flameRibbon(a,length,1,fade);flameRibbon(a,length*.88,-1,fade);
      facingCard('ember',a.x,a.y,.25,.24,.34,fade*.94);
      coverage.emberStreams++;
      return;
    }
    const length = Math.max(.3, a.trailLength);
    strip('flame', a, length, a.halfWidth * 2.35, .18, fade, true);
    // Draw the upper lick on a view-facing plane as the physical ground strip passes
    // the camera's near/far axis; the footprint underneath still gives the true width.
    strip('flame', a, length * .84, a.halfWidth * 1.16, .48, fade * .95, false);
    for (let i = 0; i < 3; i++) {
      const t = (a.age * 1.7 + i / 3) % 1, tail = (.24 + .76 * t) * length;
      const side = Math.sin(t * 4 + i) * a.halfWidth * .65;
      const x = a.x - a.dirX * tail - a.dirY * side, y = a.y - a.dirY * tail + a.dirX * side;
      facingCard('ember', x, y, .19 + t * .66, .14, .24, fade * Math.sin(t * Math.PI));
    }
    coverage.emberStreams++;
  }

  function hitArt(event, age) {
    const fade = 1 - clamp(age / .29);
    if (event.windForm === 'storm-cloud') {
      toWorld(event.fromX, event.fromY, 2.05, p);
      toWorld(event.x, event.y, .5, q);
      v.subVectors(p, q);
      u.crossVectors(v, view).normalize().multiplyScalar(.60);
      center.addVectors(q, p).multiplyScalar(.5);
      quad('bolt', center, u, v, fade * (age > .11 && age < .15 ? .4 : 1));
      coverage.cloudStrikes++;
    } else {
      coverage.lanceImpacts++;
    }
    facingCard('glint', event.x, event.y, .77, .52 + age * .35, .85 - age, fade);
  }

  function update(s, events, nextRun) {
    if (runId !== nextRun || configVersion !== s.configVersion) {
      hits.length = 0;
      runId = nextRun;
      configVersion = s.configVersion;
    }
    used = 0;
    coverage = metrics();
    const now = s.elapsedVisualTime ?? s.time;
    const active = ['play', 'upgrade', 'paused', 'compose'].includes(s.phase);
    if (active) {
      for (const a of s.areas ?? []) {
        if (!forms.has(a.windForm)) continue;
        forward.copy(right).multiplyScalar(a.dirX).addScaledVector(front, a.dirY);
        across.copy(right).multiplyScalar(-a.dirY).addScaledVector(front, a.dirX);
        const fade = clamp(a.age / .09) * clamp((a.life - a.age) / .14);
        switch (a.windForm) {
          case 'frost-front': frostFront(a, fade); break;
          case 'gale-lance': galeLance(a, fade); break;
          case 'storm-cloud': stormCloud(a, fade); break;
          case 'ember-stream': emberStream(a, fade); break;
        }
      }
      for (const e of events) {
        if (e.configVersion !== undefined && e.configVersion !== s.configVersion) continue;
        if (!customHit(e) || hits.some(hit => hit.event.id === e.id)) continue;
        if (hits.length >= 36) hits.shift();
        hits.push({event: e, born: now - (e.age || 0)});
      }
    } else hits.length = 0;
    for (let i = hits.length - 1; i >= 0; i--) {
      const age = now - hits[i].born;
      if (age >= .29) hits.splice(i, 1);
      else hitArt(hits[i].event, Math.max(0, age));
    }
    const activeOrder = order.subarray(0, used);
    activeOrder.sort((a, b) => depth[a] - depth[b]);
    for (let i = 0; i < used; i++) {
      const j = order[i] * 4, k = i * 6;
      indices[k] = j; indices[k+1] = j+1; indices[k+2] = j+2;
      indices[k+3] = j; indices[k+4] = j+2; indices[k+5] = j+3;
    }
    geometry.setDrawRange(0, used * 6);
    mesh.visible = used > 0 && !!texture;
    if (mesh.visible) {
      for (const attr of Object.values(geometry.attributes)) {
        attr.clearUpdateRanges(); attr.addUpdateRange(0, used * 4 * attr.itemSize); attr.needsUpdate = true;
      }
      geometry.index.clearUpdateRanges(); geometry.index.addUpdateRange(0, used * 6); geometry.index.needsUpdate = true;
    }
    peak = Math.max(peak, used);
    for (const key in coverage) maximum[key] = Math.max(maximum[key], coverage[key]);
  }

  function reset() {
    hits.length = used = drops = peak = 0;
    coverage = metrics(); maximum = metrics(); runId = configVersion = undefined;
    mesh.visible = false; geometry.setDrawRange(0, 0);
  }
  function dispose() {
    disposed = true; hits.length = 0;
    mesh.removeFromParent(); geometry.dispose(); material.dispose(); texture?.dispose();
  }
  return {ready, update, reset, dispose, snapshot: () => ({
    ready: !!texture, drawCalls: Number(mesh.visible), triangles: mesh.visible ? used * 2 : 0,
    sprites: used, peakSprites: peak, capacity, drops, active: {...coverage}, peak: {...maximum}
  })};
}

function customHit(e) {
  return e.type === 'chainHit' && (e.windForm === 'gale-lance' ||
    (e.windForm === 'storm-cloud' && (e.index ?? 0) === 0));
}
function gardenEvent(e) {
  return !(forms.has(e.windForm) && (e.type === 'spellArea' || e.type === 'areaPulse' || customHit(e)));
}
export function createCombatRenderer(options) {
  const corridor = createCorridorCreatures(options), stormglass = createStormglassArt(options);
  const pressure = createHostileShotArt(options);
  const garden = createGardenRenderer({...options, enemyArt:corridor}), wind = createWindArt(options);
  let peakDrawCalls = 0, peakTriangles = 0;
  return {
    ready: Promise.all([garden.ready, wind.ready]),
    update(s, dt, time, events = [], opts = {}) {
      corridor.begin(s, time);
      garden.update(s, dt, time, events.filter(gardenEvent), opts);
      corridor.finish();
      wind.update(s, events, opts.runId);
      stormglass.update(s, events, opts.runId);
      pressure.update(s);
    },
    snapshot() {
      const result = garden.snapshot(), extra = wind.snapshot(), creatures = corridor.snapshot(), frost = stormglass.snapshot(), threats = pressure.snapshot();
      const drawCalls = result.drawCalls + extra.drawCalls + creatures.drawCalls + frost.drawCalls + threats.drawCalls, triangles = result.triangles + extra.triangles + creatures.triangles + frost.triangles + threats.triangles;
      peakDrawCalls = Math.max(peakDrawCalls, result.peakDrawCalls, drawCalls);
      peakTriangles = Math.max(peakTriangles, result.peakTriangles, triangles);
      return {...result, drawCalls, triangles, peakDrawCalls, peakTriangles, windForms: extra, corridorCreatures: creatures, frostCircuitArt: frost, pressureArt: threats};
    },
    reset(id) { garden.reset(id); wind.reset(); corridor.reset(); stormglass.reset(); pressure.reset(); peakDrawCalls = peakTriangles = 0; },
    dispose() { garden.dispose(); wind.dispose(); corridor.dispose(); stormglass.dispose(); pressure.dispose(); }
  };
}
