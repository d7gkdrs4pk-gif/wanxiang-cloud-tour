import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const color = value => new THREE.Color(value);
const paint = {
  bark: color('#682445'), rose: color('#ed4e7e'), gold: color('#ffd988'),
  leaf: color('#76c4a3'), heart: color('#fff1bc'), shadow: color('#ac506b'),
  blush: color('#ffa7a7'), pale: color('#fff6dc')
};

// The shell doubles as a petal and a folded thorn. Its hooked tip and turned lip
// remain visible end-on. A narrow midrib separates the two differently lit faces.
function petalGeometry() {
  const z = [0, .13, .36, .57, .73, .90, 1];
  const width = [.036, .16, .32, .35, .27, .12, .004];
  const lift = [0, .048, .17, .32, .48, .58, .59];
  const across = [-1, -.90, -.055, .035, .90, 1];
  const faces = ['#ffd09d', '#a62f5d', '#e8577e', '#ffc098', '#f37884', '#ffe1ae'];
  const positions = [], colors = [], indices = [];
  for (let i = 0; i < z.length; i++) {
    for (let j = 0; j < across.length; j++) {
      const u = across[j], ridge = 1 - Math.abs(u);
      const curl = Math.sin(Math.PI * z[i]);
      positions.push(u * width[i] + .105 * z[i] ** 2, lift[i] + (.105 * ridge + .036 * u) * curl, z[i] - .13 * Math.abs(u) * curl);
      const c = color(faces[j]).lerp(paint.bark, .73 * (1 - smooth(z[i] / .61))).lerp(paint.heart, .68 * smooth((z[i] - .75) / .25));
      colors.push(c.r, c.g, c.b);
      if (i && j) {
        const k = i * across.length + j, a = k - across.length;
        indices.push(a - 1, k - 1, a, a, k - 1, k);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

// Joined ribbons with a variable cross section. All the shoots, filigree and
// scythe faces share a draw, including the cut-out spaces between strands.
function makeRibbons() {
  const capacity = 640;
  const pos = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const indices = new Uint16Array(capacity * 3), geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', col);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true, toneMapped:false});
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = '御苑花魔 · 藤脉与刀光';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  let vertices = 0, count = 0, start = true;
  return {mesh,
    reset() { vertices = count = 0; },
    begin() { start = true; },
    pair(x, y, z, wx, wy, wz, a, b, alpha = 1) {
      const n = vertices;
      pos.setXYZ(n, x - wx, y - wy, z - wz); col.setXYZW(n, a.r, a.g, a.b, alpha);
      pos.setXYZ(n + 1, x + wx, y + wy, z + wz); col.setXYZW(n + 1, b.r, b.g, b.b, alpha);
      if (!start) {
        indices[count++] = n - 2; indices[count++] = n - 1; indices[count++] = n;
        indices[count++] = n; indices[count++] = n - 1; indices[count++] = n + 1;
      }
      start = false; vertices += 2;
    },
    finish() {
      if (count) {
        for (const [attr, used] of [[pos, vertices * 3], [col, vertices * 4], [geometry.index, count]]) {
          attr.clearUpdateRanges(); attr.addUpdateRange(0, used); attr.needsUpdate = true;
        }
      }
      geometry.setDrawRange(0, count); mesh.visible = Boolean(count);
    }
  };
}

// A soft heart and short rays light the cut edges. One small procedural sprite
// avoids post-processing and does not wash out the edge of the hazard.
function pollenLight() {
  const side = 64, rgba = new Uint8Array(side * side * 4);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    const x = (i + .5) / side * 2 - 1, y = (j + .5) / side * 2 - 1;
    const r = Math.hypot(x, y), phi = Math.atan2(y, x);
    const rays = (.5 + .5 * Math.cos(phi * 12 + Math.sin(phi * 3))) ** 9;
    const glow = clamp(1-r) ** 2;
    const a = clamp(glow * (.46 + .72 * rays) + Math.exp(-r*r*15)*.64);
    const k = 4 * (j * side + i);
    rgba[k] = 255; rgba[k+1] = 135 + 110 * glow; rgba[k+2] = 99 + 78 * glow; rgba[k+3] = a * 255;
  }
  const texture = new THREE.DataTexture(rgba, side, side);
  texture.colorSpace=THREE.SRGBColorSpace; texture.magFilter=texture.minFilter=THREE.LinearFilter; texture.needsUpdate=true;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
  sprite.name = '金蕊花芒'; sprite.renderOrder = 2;
  return sprite;
}

export function createGardenSovereignArt(parent) {
  const group = new THREE.Group();
  group.name = '御苑花魔 · 冠法';
  parent.add(group);
  const mat = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, toneMapped:false});
  const petals = new THREE.InstancedMesh(petalGeometry(), mat, 36);
  petals.name = '七瓣蔷薇 · 花冠与萼片'; petals.frustumCulled = false;
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ribbons = makeRibbons(), light = pollenLight(), pose = new THREE.Object3D();
  pose.rotation.order = 'YXZ';
  group.add(petals, ribbons.mesh, light); group.visible = false;
  let used = 0, last = null, lastAt = -Infinity, info = null;
  function petal(x, y, z, a, pitch, roll, width, height, length, tint) {
    pose.position.set(x, y, z); pose.rotation.set(-pitch, Math.PI / 2 - a, roll, 'YXZ');
    pose.scale.set(width, height, length); pose.updateMatrix();
    petals.setMatrixAt(used, pose.matrix); petals.setColorAt(used++, tint);
  }

  function anther(x, y, z, size) {
    for (let k = 0; k < 2; k++) {
      const xRay = k ? size * .71 : 0, yRay = k ? 0 : size;
      const w = size * (k ? .14 : .18);
      ribbons.begin();
      ribbons.pair(x-xRay, y-yRay, z, 0, 0, 0, paint.gold, paint.gold, .50);
      ribbons.pair(x, y, z, k ? 0 : w, k ? w : 0, 0, paint.heart, paint.pale);
      ribbons.pair(x+xRay, y+yRay, z, 0, 0, 0, paint.heart, paint.heart, .50);
    }
  }

  function castHalo(e, progress, release) {
    const fade = release ? 1 - smooth(progress / .62) : .38 + .62 * smooth(progress * 3);
    if (fade < .02) return;
    for (let stem = 0; stem < 3; stem++) {
      const phase = TAU * stem / 3 + (release ? 1 : progress) * 1.5;
      ribbons.begin();
      for (let i = 0; i <= 18; i++) {
        const u = i / 18, a = phase + 2.9 * u;
        const radius = (.56 + .81 * Math.sin(u * Math.PI * .8)) * (.83 + .17 * fade);
        const x = e.x + radius * Math.cos(a), z = e.y + radius * Math.sin(a);
        const y = .58 + u * (2.14 + .25 * (release ? 1 : progress)) + .16 * Math.sin(a);
        const w = Math.sin(u * Math.PI) * (.048 + .040 * u) * fade;
        ribbons.pair(x, y, z, w * Math.cos(a), w * .36, w * Math.sin(a), paint.leaf, paint.heart, fade);
      }
      const a = phase + 2.9, r = 1.02;
      petal(e.x + r * Math.cos(a), 2.74, e.y + r * Math.sin(a), a, .48, -.22,
        .57 * fade, .59 * fade, .71 * fade, paint.blush);
    }
  }

  function pollenFlight(e, t, progress) {
    const dx = t.fromX - e.x, dz = t.fromY - e.y;
    for (let i = 0; i < 3; i++) {
      const u = clamp((progress - .08 - i * .068) / .78);
      const size = Math.sin(Math.PI * u) * (.38 - i * .07);
      if (size < .01) continue;
      petal(e.x + dx * u, 2.27 * (1-u) + .43 * u + .92 * Math.sin(u * Math.PI),
        e.y + dz * u, Math.atan2(dz, dx), .22 - u * .81, i * .42, size, size, size * 1.4, paint.heart);
    }
  }

  function bloom(x, z, radius, progress, stage, echo) {
    const warn = stage === 'warning', fading = stage === 'after';
    const fade = fading ? 1 - smooth(progress) : 1;
    const opening = warn ? .04 + .18 * smooth(progress) : fading ? .93 : .78 + .22 * Math.sin(progress * Math.PI);
    const strength = warn ? .13 + .49 * smooth(progress) : fade;
    const turn = echo ? .82 : .19;
    // A folded bud lifts out of the ground. The outer sepals flare outward,
    // while the inner petals remain upright and leave the centre open.
    for (let tier = 0; tier < 2; tier++) {
      const number = tier ? 5 : 7;
      for (let i = 0; i < number; i++) {
        const a = turn + i * TAU / number + tier * .39, variation = .95 + .05 * Math.sin(i * 6.7);
        const basal = radius * (tier ? .07 : .18) * opening;
        const length = radius * (tier ? .98 : .80) * strength * variation;
        const pitch = tier ? mix(1.02, .37, opening) : mix(.84, -.20, opening);
        petal(x + basal * Math.cos(a), .065, z + basal * Math.sin(a), a, pitch, .14 * Math.sin(a),
          length * (tier ? 1.12 : .98), length * (tier ? 1.51 : .97), length, tier ? paint.pale : paint.blush);
      }
    }
    // An upright rear whorl gives the flower its tall, asymmetrical silhouette.
    // Leave the camera-facing lip low so the player's escape remains visible.
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i - 1) * .82;
      const rear = i === 1 ? 1.23 : 1.05;
      const length = radius * rear * strength;
      petal(x + Math.cos(a) * radius * .19, .085, z + Math.sin(a) * radius * .19,
        a, .80 + .05 * Math.sin(a), .17 * (i-1), length * .99, length * 1.41, length, paint.pale);
    }
    const flare = warn ? .17 + .28 * smooth(progress) : .91 * fade;
    light.visible = flare > .08;
    light.position.set(x, .31 + strength * .79, z - .20);
    light.scale.setScalar(radius * (warn ? 1.1 : 2.25) * (.74 + .26 * strength));
    light.material.opacity = flare;

    // Separate creeping shoots make the warning readable against warm floor tiles.
    // Their endpoints stay within the simulation's damage disk.
    if (!fading) for (let k = 0; k < 5; k++) {
      ribbons.begin();
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, a = turn + k * TAU / 5 + .87 * u + .17 * Math.sin(u * 6.2);
        const r = radius * (.97 - (.28 + .64 * (warn ? smooth(progress) : 1)) * u);
        const w = Math.sin(Math.PI * u) * (warn ? .036 + progress * .028 : .063);
        ribbons.pair(x + r * Math.cos(a), .085 + (warn ? .025 : .15) * u, z + r * Math.sin(a),
          -Math.sin(a) * w, .004, Math.cos(a) * w, paint.rose, paint.gold, warn ? .85 : .9);
      }
    }
    // Five long recurved stamens open above the heavier corolla. The gaps
    // between them keep the wizard visible in the centre of the strike.
    for (let i = 0; i < 5; i++) {
      const a = turn + i * TAU / 5 + .34;
      const rise = warn ? .45 * smooth(progress) : fade * (1 + .12 * Math.sin(progress * Math.PI));
      ribbons.begin();
      for (let j = 0; j <= 17; j++) {
        const u = j / 17, bend = a + .91 * u * u;
        const r = radius * (.20 + (.14 * u + .43 * u ** 3) * rise);
        const high = radius * (1.11 + .20 * Math.sin(i * 4.2));
        const h = .075 + high * rise * (1.37 * Math.sin(1.73 * u) - .24 * u ** 3);
        const w = (.014 + .050 * Math.sin(Math.PI * u) + .026 * u) * rise;
        ribbons.pair(x + r * Math.cos(bend), h, z + r * Math.sin(bend),
          -Math.sin(bend) * w, w * .35, Math.cos(bend) * w, paint.rose, paint.heart, .94 * fade);
        if (j === 17) {
          const size = (.20 + .10 * rise) * rise;
          petal(x + r * Math.cos(bend), h, z + r * Math.sin(bend), bend - .5, .2, i, size, size, size, paint.heart);
          if (!warn) anther(x + r * Math.cos(bend), h+.065, z + r * Math.sin(bend), size * (.85 + .24*Math.cos(i + progress*5)));
        }
      }
    }
    if (!warn) {
      // Expelled stamens carry the eye up and disperse after the impact.
      const age = fading ? 1 + progress : progress;
      for (let i = 0; i < 9; i++) {
        const a = turn + TAU * i / 9 + age * (i % 2 ? .15 : -.18);
        const r = radius * (.24 + .32 * age) * (.75 + .23 * Math.sin(i * 3.7));
        const y = .32 + (.83 + .35 * Math.sin(i * 5.3)) * Math.sin(Math.min(1.99, age + .26) * Math.PI / 2);
        const size = (.32 + .10 * Math.cos(i * 5)) * fade;
        petal(x + r * Math.cos(a), y, z + r * Math.sin(a), a, .89 - age * 1.05, i * .56, size, size, size, paint.heart);
      }
    }
  }

  function sweep(t, progress, stage) {
    const warn = stage === 'warning', after = stage === 'after';
    const side = t.side || 1, a0 = t.angle - side * t.halfAngle, span = 2 * side * t.halfAngle;
    const fade = after ? 1 - smooth(progress) : 1;
    const head = warn ? .018 + .09 * smooth(progress) : after ? 1 : .45 + .55 * smooth(progress / .84);
    const tail = warn ? 0 : after ? .76 + .22 * progress : Math.max(0, head - .55);
    const tip = a0 + span * head;
    light.visible = !warn;
    light.position.set(t.fromX + Math.cos(tip) * t.radius * .86, .38 + Math.sin(Math.PI * head) * .76, t.fromY + Math.sin(tip) * t.radius * .86);
    light.scale.setScalar(1.62 * (.7 + .3 * fade)); light.material.opacity = .85 * fade;
    if (!warn) anther(light.position.x, light.position.y, light.position.z, .42 * fade);
    for (let strand = 0; strand < 3; strand++) {
      ribbons.begin();
      for (let i = 0; i <= 26; i++) {
        const u = i / 26, s = mix(tail, head, u), a = a0 + span * s;
        const envelope = Math.sin(Math.PI * u) ** .65;
        const r = t.radius * (.82 + .10 * u) - strand * .13;
        const h = .26 + .76 * Math.sin(Math.PI * s) + .28 * u + strand * .055;
        const w = (strand === 0 ? .32 : strand === 1 ? .16 : .046) * envelope * fade * (warn ? .38 : 1);
        ribbons.pair(t.fromX + Math.cos(a) * r, h, t.fromY + Math.sin(a) * r,
          Math.cos(a) * w * .66, w, Math.sin(a) * w * .66,
          strand === 0 ? paint.bark : paint.rose, strand === 0 ? paint.rose : paint.heart, fade);
      }
    }
    for (let i = 0; i < 5; i++) {
      const s = mix(tail, head, (i + 1) / 6), a = a0 + span * s;
      const r = t.radius * (.85 + .03 * i / 4), h = .31 + .76 * Math.sin(s * Math.PI);
      const size = (warn ? .27 + .26 * progress : .70 - .045 * i) * fade;
      petal(t.fromX + r * Math.cos(a), h, t.fromY + r * Math.sin(a), a - side * .94, .23, side * .28, size, size, size, paint.pale);
    }
  }

  function update(e, now) {
    const t = e?.wardTell;
    let stage, progress, move;
    if (t && (t.phase === 'warning' || t.phase === 'strike')) {
      move = t; stage = t.phase;
      progress = clamp(1 - t.remaining / Math.max(.001, t.duration));
      last = t; lastAt = now;
    } else if (e && last?.phase === 'strike' && now >= lastAt && now - lastAt < .26) {
      move = last; stage = 'after'; progress = (now - lastAt) / .26;
    } else {
      last = null; group.visible = false; info = null; return;
    }
    group.visible = true; used = 0; ribbons.reset();
    if (stage !== 'after') castHalo(e, progress, stage === 'strike');
    if (move.pattern === 'root-bloom' || move.pattern === 'root-echo') {
      if (stage === 'warning') pollenFlight(e, move, progress);
      bloom(move.fromX, move.fromY, move.radius, progress, stage, move.pattern === 'root-echo');
    } else sweep(move, progress, stage);
    petals.count = used; petals.visible = Boolean(used);
    petals.instanceMatrix.needsUpdate = true;
    if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
    ribbons.finish();
    info = {kind:move.pattern || 'sweep', phase:stage, radius:move.radius, x:move.fromX, y:move.fromY, petals:used};
  }
  function dispose() {
    petals.dispose(); light.material.map.dispose(); light.material.dispose();
  }
  return {update, snapshot:() => info, dispose};
}
