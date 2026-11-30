// Canvas2D combat art with original, locally cached painted ice clusters.
// No runtime filters, screen flashes, or random simulation state.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = x => 1 - (1 - clamp(x)) ** 3;
const out = x => (1 - clamp(x)) ** 2;
const rgba = (rgb, a) => `rgba(${rgb},${clamp(a)})`;
const GOLD = '255,198,80', IVORY = '255,247,201', AQUA = '99,237,238', FROST_WHITE = '224,255,255';

function glowStamp(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d'), grad = g.createRadialGradient(48, 48, 1, 48, 48, 47);
  grad.addColorStop(0, rgba(IVORY, .95));
  grad.addColorStop(.12, rgba(rgb, .7));
  grad.addColorStop(.4, rgba(rgb, .15));
  grad.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
  return c;
}

function arc(g, r, start, end, color, width) {
  if (end <= start || width <= 0) return;
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
  g.beginPath(); g.arc(0, 0, r, start, end); g.stroke();
}

// Filled tapered blade rather than a uniformly thick neon circle.
function crescent(g, r, start, end, width, color) {
  if (end - start < .001) return;
  const count = 24;
  g.beginPath();
  for (let i = 0; i <= count; i++) {
    const k = i / count, a = start + (end - start) * k;
    const rr = r + width * Math.sin(Math.PI * k) * (.35 + .65 * k);
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (!i) g.moveTo(x, y); else g.lineTo(x, y);
  }
  for (let i = count; i >= 0; i--) {
    const k = i / count, a = start + (end - start) * k;
    const rr = r - width * .25 * Math.sin(Math.PI * k);
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath(); g.fillStyle = color; g.fill();
}

function star(g, x, y, r, color, rotate = 0, narrow = .3) {
  g.save(); g.translate(x, y); g.rotate(rotate); g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -r); g.quadraticCurveTo(r * .13, -r * .12, r * narrow, 0);
  g.quadraticCurveTo(r * .13, r * .12, 0, r);
  g.quadraticCurveTo(-r * .13, r * .12, -r * narrow, 0);
  g.quadraticCurveTo(-r * .13, -r * .12, 0, -r); g.fill(); g.restore();
}

function sword(g, x, y, size, rotation, alpha, color = AQUA) {
  g.save(); g.translate(x, y); g.rotate(rotation); g.scale(size, size);
  g.fillStyle = rgba(color, alpha); g.beginPath();
  g.moveTo(0, -19); g.lineTo(2.4, -12); g.lineTo(1.8, 1);
  g.lineTo(5, 2); g.lineTo(5, 3.5); g.lineTo(1.2, 3);
  g.lineTo(1.1, 9); g.lineTo(-1.1, 9); g.lineTo(-1.2, 3);
  g.lineTo(-5, 3.5); g.lineTo(-5, 2); g.lineTo(-1.8, 1);
  g.lineTo(-2.4, -12); g.closePath(); g.fill();
  g.strokeStyle = rgba(IVORY, alpha * .8); g.lineWidth = .65;
  g.beginPath(); g.moveTo(0, -16); g.lineTo(0, 0); g.stroke(); g.restore();
}

// High-density, reusable painted ice facets. The actual skill stays real-time;
// these are small original brush stamps, not a pre-recorded animation.
function artStamp(width, height, paint) {
  const c = document.createElement('canvas'); c.width = width * 2; c.height = height * 2;
  const g = c.getContext('2d'); g.scale(2, 2); paint(g); return c;
}
// Preserve continuous alpha: the scene atlas loader intentionally has a hard
// cutout, which is unsuitable for refractive ice and painted edge light.
function loadSkillImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => reject(Error('清霜素材载入超时：' + url.pathname)), 20000);
    image.onload = async () => {
      try { if (image.decode) await image.decode(); clearTimeout(timer); resolve(image); }
      catch (error) { clearTimeout(timer); reject(error); }
    };
    image.onerror = () => { clearTimeout(timer); reject(Error('清霜素材读取失败：' + url.pathname)); };
    image.src = url.href;
  });
}
const smooth = x => { const k = clamp(x); return k * k * (3 - 2 * k); };
function coldMistStamp() {
  return artStamp(160, 72, g => {
    // A single reusable, soft low cloud. No per-frame blur or full-screen fog.
    for (const [x,y,rx,ry,a] of [[42,39,39,22,.32],[77,34,47,24,.3],[115,42,35,20,.31],[67,47,52,16,.22]]) {
      g.save();g.translate(x,y);g.scale(rx,ry);
      const grad=g.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,rgba('221,247,242',a));grad.addColorStop(.5,rgba('200,233,234',a*.55));grad.addColorStop(1,'rgba(185,224,230,0)');
      g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
    }
  });
}

function coldGroundAuraStamp() {
  return artStamp(256, 160, g => {
    // One connected, irregular blue vapour bed, baked once. The empty centre
    // preserves the caster; lobe overlaps tie the separate planted roots together.
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 + Math.sin(i * 2.7) * .07;
      const x = 128 + Math.cos(a) * (79 + i % 3 * 3), y = 80 + Math.sin(a) * (32 + i % 2 * 4);
      g.save(); g.translate(x, y); g.scale(44 + i % 3 * 5, 23 + i % 4 * 2);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, 'rgba(79,188,255,.37)');
      grad.addColorStop(.38, 'rgba(64,169,255,.29)');
      grad.addColorStop(.74, 'rgba(64,169,255,.11)');
      grad.addColorStop(1, 'rgba(64,169,255,0)');
      g.fillStyle = grad; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(128, 80); g.scale(47, 32);
    const hole = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    hole.addColorStop(0, 'rgba(0,0,0,.95)'); hole.addColorStop(.55, 'rgba(0,0,0,.6)'); hole.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hole; g.fillRect(-1, -1, 2, 2); g.restore();
  });
}

export function createSkillVFX() {
  const goldGlow = glowStamp(GOLD), aquaGlow = glowStamp(AQUA), mistArt = coldMistStamp(), blueGroundAura = coldGroundAuraStamp();
  const metadataURL = new URL('assets/skills/frost-f2-4/atlas.json', import.meta.url);
  let iceAtlas = null, frostGround = null, metadata = null, iceFrames = new Map();
  let lastLayoutKey = '', clusterLayout = [];
  const stats = { draws: { slash: 0, pulse: 0, impact: 0 }, phases: {}, maxParticlesPerEvent: 8,
    cachedStamps: 4, externalAtlasImages: 2, cachedImages: 6, groundAuraStamps: 1, sourceFrameCount: 6,
    primaryIceChunks: 0, primarySpikes: 0, clusterCount: 8, groundAnchored: true,
    rootChips: 0, mistPuffs: 10, secondaryFragments: 8, orbitingSwords: 0,
    dynamicPlayerCutout: true, fullscreenFlash: false, cameraShake: false,
    effectVersion: 'F.2.5', pulseVersion: 'F.2.4', lastMeleeSlash: null, lastMeleeImpact: null, meleeImpactFragments: 6, atlasReady: false, sourcePaths: { metadata: metadataURL.href },
    atlasDimensions: null, lastPulseGeometry: null };
  const ready = (async () => {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(metadataURL.href, { signal: controller.signal });
      if (!response.ok) throw Error('清霜图集目录 HTTP ' + response.status);
      metadata = await response.json();
    } catch (error) {
      throw Error(error.name === 'AbortError' ? '清霜图集目录载入超时' : error.message);
    } finally { clearTimeout(timer); }
    const imageURL = new URL(metadata.image, metadataURL), groundURL = new URL(metadata.ground.image, metadataURL);
    stats.sourcePaths = { metadata: metadataURL.href, clusters: imageURL.href, ground: groundURL.href };
    [iceAtlas, frostGround] = await Promise.all([loadSkillImage(imageURL), loadSkillImage(groundURL)]);
    if (iceAtlas.naturalWidth !== metadata.width || iceAtlas.naturalHeight !== metadata.height ||
        frostGround.naturalWidth !== metadata.ground.width || frostGround.naturalHeight !== metadata.ground.height) {
      throw Error('清霜图集尺寸与目录不符');
    }
    for (const frame of metadata.frames) {
      if (!frame.name || frame.rect?.length !== 4 || frame.anchor?.length !== 2) throw Error('清霜冰簇锚点缺失');
      iceFrames.set(frame.name, frame);
    }
    for (const name of ['rear-left', 'rear-high', 'rear-right', 'front-left', 'front-low', 'front-right']) {
      if (!iceFrames.has(name)) throw Error('清霜冰簇缺失：' + name);
    }
    stats.sourceFrameCount = iceFrames.size;
    stats.atlasDimensions = { clusters: [iceAtlas.naturalWidth, iceAtlas.naturalHeight], ground: [frostGround.naturalWidth, frostGround.naturalHeight] };
    stats.atlasReady = true;
  })();
  function glow(g, x, y, radius, alpha, cyan = false, sy = 1) {
    if (alpha <= 0 || radius <= 0) return;
    g.save(); g.globalAlpha *= clamp(alpha);
    g.drawImage(cyan ? aquaGlow : goldGlow, x - radius, y - radius * sy, radius * 2, radius * 2 * sy);
    g.restore();
  }
  function mark(type, phase) {
    stats.draws[type]++;
    const key = type + ':' + phase;
    stats.phases[key] = (stats.phases[key] || 0) + 1;
  }

  function slash(g, e, front) {
    if (!front) return;
    const t = Math.max(0, e.t || 0), dir = Math.atan2(e.dirY ?? 0, e.dirX ?? 1);
    const radius = Math.max(48, e.r || 106), r = radius * .94;
    const windup = t < .15, recovery = t >= .34;
    const phase = windup ? 'gather' : recovery ? 'recover' : 'sweep';
    mark('slash', phase);
    const sweep = clamp((t - .15) / .14), head = dir - 1.2 + 2.4 * sweep;
    stats.lastMeleeSlash = { attackId: e.attackId ?? null, age: t, phase, aimAngle: dir,
      headAngle: head, contactTime: .22, originX: e.x, originY: e.y - 27, radius: r };
    g.save(); g.translate(e.x, e.y - 27); g.scale(1, .9);
    g.globalCompositeOperation = 'lighter';
    if (windup) {
      // Read the raised hand and blade, rather than a ring of floating magic.
      const gather = smooth((t - .035) / .115), angle = dir - 1.2;
      const hx = Math.cos(angle) * 27, hy = Math.sin(angle) * 27;
      glow(g, hx, hy, 10 + gather * 5, gather * .52);
      g.strokeStyle = rgba(IVORY, gather * .8); g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(Math.cos(angle) * 17, Math.sin(angle) * 17);
      g.lineTo(Math.cos(angle) * 36, Math.sin(angle) * 36); g.stroke();
      star(g, hx, hy, 2.5 + gather * 2, rgba(IVORY, gather), angle, .17);
    } else {
      // One leading edge crosses the aim exactly at .22 s, the real damage step.
      const fade = 1 - smooth((t - .29) / .14), alpha = ease((t - .15) / .025) * fade;
      const tailLength = (.28 + .92 * smooth(sweep / .65)) * (1 - .7 * smooth((t - .29) / .13));
      const tail = head - tailLength, width = (7 + 7 * Math.sin(Math.PI * sweep)) * fade;
      if (t > .16 && t < .29) {
        // A faint hand-side afterimage, never a long tether to the outer slash.
        const link = alpha * ease((t - .16) / .016) * (1 - smooth((t - .265) / .025));
        crescent(g, 35, head - .74, head, 8.5, rgba(GOLD, link * .15));
      }
      crescent(g, r, tail, head, width + 4, rgba(GOLD, alpha * .22));
      crescent(g, r, tail + .04, head, width, rgba(GOLD, alpha * .84));
      crescent(g, r + .4, tail + .14, head, 2.6 * fade, rgba(IVORY, alpha * .98));
      const hx = Math.cos(head) * (r + 1), hy = Math.sin(head) * (r + 1);
      glow(g, hx, hy, 12, alpha * .62);
      star(g, hx, hy, 5.7 * alpha, rgba(IVORY, alpha), head + Math.PI / 2, .2);
    }
    g.restore();
  }

  function meleeImpact(g, e) {
    const t = Math.max(0, e.t || 0), k = clamp(t / (e.duration || .2));
    const dir = Math.atan2(e.dirY ?? e.dy ?? 0, e.dirX ?? e.dx ?? 1), axis = dir + 1.03;
    const contact = out(t / .105), life = 1 - smooth(k);
    mark('impact', t < .055 ? 'melee-contact' : 'melee-scatter');
    stats.lastMeleeImpact = { attackId: e.attackId ?? null, enemyId: e.enemyId ?? null,
      source: 'melee', age: t, rootX: e.x, rootY: e.y, axisAngle: axis };
    g.save(); g.translate(e.x, e.y - 22); g.globalCompositeOperation = 'lighter';
    glow(g, 0, 0, 17, contact * .7);
    g.save(); g.rotate(axis);
    const length = 15 + ease(t / .035) * 3, width = .7 + contact * 2;
    g.fillStyle = rgba(GOLD, contact * .88); g.beginPath();
    g.moveTo(0, -length - 3); g.lineTo(width + 1.3, -2);
    g.lineTo(0, length + 2); g.lineTo(-width - 1.3, 2); g.closePath(); g.fill();
    g.fillStyle = rgba(IVORY, contact); g.beginPath();
    g.moveTo(0, -length); g.lineTo(width * .55, -2);
    g.lineTo(0, length); g.lineTo(-width * .55, 2); g.closePath(); g.fill();
    g.restore();
    // Six short directional fragments; no expanding halo or arena-size burst.
    g.rotate(dir);
    for (let i = 0; i < 6; i++) {
      const a = -1.16 + i * .46, speed = 17 + i % 3 * 5;
      const distance = 3 + ease(k) * speed, length = (3 + i % 2 * 3) * life;
      const ca = Math.cos(a), sa = Math.sin(a);
      g.strokeStyle = rgba(i % 2 ? GOLD : IVORY, life * .88); g.lineWidth = i % 2 ? 1.1 : 1.6;
      g.beginPath(); g.moveTo(ca * (distance - length), sa * (distance - length));
      g.lineTo(ca * distance, sa * distance); g.stroke();
    }
    g.restore();
  }

  function pulse(g, e, front, player) {
    const t = Math.max(0, e.t || 0), duration = e.duration || 1.35, k = clamp(t / duration);
    const reach = e.r || 188, unit = reach / 188;
    const phase = t < .045 ? 'frost' : t < .29 ? 'erupt' : t < .78 ? 'hold' : 'dissolve';
    if (front) mark('pulse', phase);
    const layoutKey = [e.id ?? 0, e.x, e.y, reach].join('|');
    if (layoutKey !== lastLayoutKey) {
      lastLayoutKey = layoutKey;
      // Deliberately uneven clumps, not fourteen identical spokes. Each source
      // contains a connected root and several thick, differently broken pillars.
      const layout = [
        ['rear-left', -69, -37, 168, .94, false, .009],
        ['rear-high', 8, -57, 194, 1, false, .0],
        ['rear-right', 77, -30, 163, .9, false, .024],
        ['front-left', -109, 5, 150, .8, false, .014],
        ['front-right', 111, 15, 158, .77, false, .029],
        ['front-left', -73, 49, 156, .65, true, .033],
        ['front-low', 12, 68, 145, .65, true, .018],
        ['front-right', 83, 51, 148, .63, true, .04]
      ];
      clusterLayout = layout.map(([sprite, x, y, size, aspect, isFront, delay], index) => ({
        index, sprite, rootX: e.x + x * unit, rootY: e.y + y * unit,
        size: size * unit, aspect, front: isFront, delay, growth: 0,
        scaleX: 0, scaleY: 0, sourceRect: null, sourceAnchor: null
      }));
    }
    const iceFade = 1 - smooth((t - .79) / .46), frostFade = 1 - smooth((t - .94) / .41);
    for (const c of clusterLayout) {
      c.growth = smooth((t - .035 - c.delay) / .23);
      const f = iceFrames.get(c.sprite);
      c.sourceRect = f?.rect || null; c.sourceAnchor = f?.anchor || null;
      c.scaleX = c.size / 512 * (.74 + .26 * c.growth);
      c.scaleY = c.size / 512 * c.aspect * c.growth;
      c.height = f ? f.anchor[1] * c.scaleY : 0;
    }
    stats.lastPulseGeometry = { id: e.id ?? 0, age: t, phase, roots: clusterLayout };
    g.save();
    if (front && player && Number.isFinite(player.x) && Number.isFinite(player.y)) {
      g.beginPath(); g.rect(-4096, -4096, 8192, 8192);
      g.ellipse(player.x, player.y - 29, 24, 39, 0, 0, TAU); g.clip('evenodd');
    }
    if (!front) {
      // This exact world-XY circle communicates the existing instantaneous hit;
      // the later growth is visual follow-through, with no second damage beat.
      const pop = out(t / .24);
      g.save(); g.translate(e.x, e.y); g.globalCompositeOperation = 'lighter';
      arc(g, reach, 0, TAU, rgba(AQUA, .27 * out(k)), 1);
      glow(g, 0, 0, reach, .09 * pop, true, .76);
      arc(g, reach * (.94 + .07 * ease(t / .18)), 0, TAU, rgba(FROST_WHITE, .46 * pop), 4 * pop + .3);
      g.restore();
      if (stats.atlasReady) {
        const width = reach * 1.74 * (.87 + .13 * ease(t / .19)), height = width * .64;
        const [ax, ay] = metadata.ground.anchor;
        g.save(); g.globalAlpha *= (.31 + .33 * ease(t / .1)) * frostFade;
        g.drawImage(frostGround, e.x - ax / metadata.ground.width * width,
          e.y - ay / metadata.ground.height * height, width, height); g.restore();
      }
      // Low ice-blue light and vapour connect the roots without flattening the
      // detailed ice faces above. No blur/filter or extra per-frame particles.
      const auraWidth = reach * 1.91, auraHeight = reach * 1.1;
      g.save(); g.globalAlpha *= ease(t / .13) * frostFade * .93;
      g.drawImage(blueGroundAura, e.x - auraWidth / 2, e.y + 9 * unit - auraHeight / 2, auraWidth, auraHeight); g.restore();
      for (const c of clusterLayout) {
        g.fillStyle = rgba('12,48,62', .3 * iceFade);
        g.beginPath(); g.ellipse(c.rootX + 2, c.rootY + 3, c.size * .22, c.size * .06, -.07, 0, TAU); g.fill();
      }
    }
    if (stats.atlasReady) for (const c of clusterLayout) {
      if (c.front !== front || c.growth < .003 || iceFade <= 0) continue;
      const [sx, sy, sw, sh] = c.sourceRect, [ax, ay] = c.sourceAnchor;
      g.save(); g.translate(c.rootX, c.rootY); g.scale(c.scaleX, c.scaleY);
      g.globalAlpha *= iceFade * Math.min(1, c.growth * 4);
      // Source registration, not canvas bottom: the planted root never travels.
      g.drawImage(iceAtlas, sx, sy, sw, sh, -ax, -ay, sw, sh); g.restore();
    }
    // Ten low puffs skim the shared ice floor; no screen-wide fog or snow.
    const mistAlpha = ease(t / .14) * (1 - ease((t - .98) / .37));
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10 + .19, sy = Math.sin(a); if ((sy >= 0) !== front) continue;
      const q = i % 4 / 3, rr = reach * (.4 + q * .13), drift = Math.sin(t * 2.1 + i) * 7;
      const x = e.x + Math.cos(a) * rr + drift, y = e.y + sy * rr * .69 - 2 - Math.sin(t * 1.8 + i) * 3;
      const w = (80 + q * 25 + ease(t / .6) * 10) * unit, h = (25 + q * 5) * unit;
      g.save(); g.globalAlpha *= mistAlpha * (.55 + q * .13);
      g.drawImage(mistArt, x - w / 2, y - h * .7, w, h); g.restore();
    }
    if (front && t > .79) for (let i = 0; i < 8; i++) {
      const c = clusterLayout[i], age = t - .79 - c.delay, life = out(age / .53);
      if (age < 0) continue;
      const side = i % 2 ? 1 : -1, x = c.rootX + side * (12 + age * 23), y = c.rootY - c.height * .48 - age * 17;
      const w = 2.2 + (i % 3), h = 6 + (i % 4) * 2;
      g.fillStyle = rgba(i % 2 ? '192,246,255' : FROST_WHITE, life * .64);
      g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x - w, y + 3); g.closePath(); g.fill();
    }
    g.restore();
  }

  function impact(g, e, front) {
    if (!front) return;
    if (e.source === 'melee') { meleeImpact(g, e); return; }
    const k = clamp((e.t || 0) / (e.duration || .2)), a = out(k), r = Math.min(38, e.r || 24);
    mark('impact', k < .3 ? 'contact' : 'sparks');
    g.save(); g.translate(e.x, e.y - 24); g.globalCompositeOperation = 'lighter';
    glow(g, 0, 0, r * (1.2 + k * .6), a * .85);
    star(g, 0, 0, (14 + r * .24) * out(k * .9), rgba(IVORY, a), -.65, .24);
    star(g, 0, 0, 9 * a, rgba(AQUA, a), .65, .22);
    arc(g, 7 + ease(k) * r * .85, 0, TAU, rgba(GOLD, a * .68), 1.4 * a + .25);
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.399963 + (e.id || 0) * .31, rr = 4 + ease(k) * (r + (i % 3) * 8);
      const x = Math.cos(angle) * rr, y = Math.sin(angle) * rr * .7;
      g.strokeStyle = rgba(i % 3 ? GOLD : AQUA, a); g.lineWidth = i % 3 ? 1.3 : 1.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(angle) * (3 + 9 * a), y + Math.sin(angle) * (3 + 9 * a) * .7); g.stroke();
    }
    g.restore();
  }

  return {
    /** Call with the same world transform as the actors, once per floor/front pass.
     * Returns true when this module owns the event, so legacy FX can be skipped.
     * Does not mutate the simulation event or apply damage/audio itself. */
    draw(ctx, event, { front = true, player } = {}) {
      if (!event || !Number.isFinite(event.x) || !Number.isFinite(event.y)) return false;
      if (event.type === 'slash') { slash(ctx, event, front); return true; }
      if (event.type === 'pulse') { pulse(ctx, event, front, player); return true; }
      if ((event.type === 'impact' && !event.boss) || event.type === 'hit') { impact(ctx, event, front); return true; }
      return false;
    },
    ready,
    snapshot: () => ({ ...stats, draws: { ...stats.draws }, phases: { ...stats.phases },
      lastMeleeSlash: stats.lastMeleeSlash ? { ...stats.lastMeleeSlash } : null,
      lastMeleeImpact: stats.lastMeleeImpact ? { ...stats.lastMeleeImpact } : null,
      sourcePaths: { ...stats.sourcePaths }, atlasDimensions: stats.atlasDimensions ? { clusters: [...stats.atlasDimensions.clusters], ground: [...stats.atlasDimensions.ground] } : null,
      lastPulseGeometry: stats.lastPulseGeometry ? { id: stats.lastPulseGeometry.id, age: stats.lastPulseGeometry.age, phase: stats.lastPulseGeometry.phase,
        roots: stats.lastPulseGeometry.roots.map(c => ({ index: c.index, sprite: c.sprite, rootX: c.rootX, rootY: c.rootY,
          front: c.front, growth: c.growth, height: c.height, scaleX: c.scaleX, scaleY: c.scaleY,
          sourceRect: c.sourceRect ? [...c.sourceRect] : null, sourceAnchor: c.sourceAnchor ? [...c.sourceAnchor] : null })) } : null }),
    reset: () => { for (const k of Object.keys(stats.draws)) stats.draws[k] = 0; stats.phases = {}; stats.lastPulseGeometry = null; stats.lastMeleeSlash = null; stats.lastMeleeImpact = null; lastLayoutKey = ''; clusterLayout = []; }
  };
}
