// Pose and impact rendering for F.2.5. All times come from real simulation
// state; this module never advances combat, moves feet, or changes damage.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => { const k = clamp(x); return 1 - (1 - k) ** 3; };
const smooth = x => { const k = clamp(x); return k * k * (3 - 2 * k); };
const TAU = Math.PI * 2;
const facing = (x, y) => Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'front' : 'back';
const WARM = '#fff4cc', FROST = '#e1fbff';
const fragmentColors = {
  seed: ['#bdd28d', '#d9c58b', '#7c9b5a'],
  moth: ['#d6c3ec', '#a794c7', '#e6cf9d'],
  shroom: ['#a7c5c1', '#d2c6a3', '#779a97']
};

export function createCombatRenderer() {
  // Crop and tint once after load. No frame-time filter or pixel readback.
  const images = new WeakMap(), masks = new WeakMap();
  const stats = { version: 'F.2.5', heroFrames: {}, heroPhases: {}, heroFallbackFrames: 0,
    enemyHitFrames: 0, meleeHitFrames: 0, pulseHitFrames: 0, deathFrames: 0,
    cachedMasks: 0, cachedSpriteCrops: 0, lastHero: null, lastEnemyReaction: null,
    globalHitstop: false, cameraShake: false, cameraZoom: false };
  function crop(a, f) {
    let cache = images.get(a.image);
    if (!cache) { cache = new Map(); images.set(a.image, cache); }
    const key = f.rect.join(',');
    if (!cache.has(key)) {
      const [x, y, w, h] = f.rect, c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(a.image, x, y, w, h, 0, 0, w, h);
      cache.set(key, c); stats.cachedSpriteCrops++;
    }
    return cache.get(key);
  }
  function mask(a, f, color) {
    let cache = masks.get(a.image);
    if (!cache) { cache = new Map(); masks.set(a.image, cache); }
    const key = f.rect.join(',') + ':' + color;
    if (!cache.has(key)) {
      const source = crop(a, f), c = document.createElement('canvas');
      c.width = source.width; c.height = source.height;
      const g = c.getContext('2d'); g.drawImage(source, 0, 0);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height); cache.set(key, c); stats.cachedMasks++;
    }
    return cache.get(key);
  }
  function prepare(atlas) {
    const a = atlas.enemies;
    if (a) for (const f of a.frames.values()) { mask(a, f, WARM); mask(a, f, FROST); }
  }
  function layer(a, f, alpha = 1, name = '') {
    if (!a || !f) return null;
    return { a, f, s: 62 / a.meta.referenceHeight, alpha, x: 0, y: 0, rotate: 0, name: f.name || name };
  }
  function heroPose(player, atlas, time = 0, { track = true } = {}) {
    const p = player, t = p.attackT, attacking = t >= 0 && t < .56;
    const dir = facing(attacking ? p.attackDirX ?? p.dirX ?? 0 : p.dirX ?? 0,
      attacking ? p.attackDirY ?? p.dirY ?? 1 : p.dirY ?? 1);
    let phase = p.moving ? 'walk' : 'idle', state = 'idle', a = atlas.hero, fallback = false;
    if (attacking) {
      if (t < .15) { phase = 'windup'; state = 'windup'; a = atlas.heroExtra; }
      else if (t < .22) { phase = 'release'; state = 'release'; a = atlas.heroCombat; }
      else if (t < .28) { phase = 'strike'; state = 'attack'; }
      else if (t < .46) { phase = 'followthrough'; state = 'followthrough'; a = atlas.heroCombat; }
      else { phase = 'recover'; state = 'followthrough'; a = atlas.heroCombat; }
    } else if (p.moving) {
      state = ['idle', 'walk', 'idle', 'walk-opposite'][Math.floor(p.walkT * 9) % 4];
      a = state === 'walk-opposite' ? atlas.heroExtra : atlas.hero;
    }
    let f = a?.frames.get(state + '-' + dir);
    if (!f) {
      fallback = attacking && (phase === 'release' || phase === 'followthrough' || phase === 'recover');
      a = phase === 'release' ? atlas.heroExtra : atlas.hero;
      state = phase === 'release' ? 'windup' : attacking ? 'attack' : 'idle';
      f = a?.frames.get(state + '-' + dir) || atlas.hero?.frames.get('idle-' + dir);
    }
    let layers = [layer(a, f, 1, state + '-' + dir)].filter(Boolean);
    if (attacking && t >= .46) {
      // Only a 30ms hand-off at the planted foot; no long double-character fade.
      const k = smooth((t - .46) / .03), idle = atlas.hero.frames.get('idle-' + dir);
      if (k >= 1) layers = [layer(atlas.hero, idle, 1, 'idle-' + dir)].filter(Boolean);
      else {
        layers[0].alpha = 1 - k;
        layers.push(layer(atlas.hero, idle, k, 'idle-' + dir));
      }
    }
    if (!attacking && p.moving) for (const l of layers) l.y = -Math.abs(Math.sin(p.walkT * 14)) * 1.2;
    const result = { phase, dir, layers, fallback };
    if (track) {
      stats.heroPhases[phase] = (stats.heroPhases[phase] || 0) + 1;
      for (const l of layers) if (l.alpha > .01) stats.heroFrames[l.name] = (stats.heroFrames[l.name] || 0) + 1;
      if (fallback) stats.heroFallbackFrames++;
      stats.lastHero = { phase, dir, frameNames: layers.filter(l => l.alpha > .01).map(l => l.name),
        attackT: t, attackId: p.attackId ?? 0, footX: p.x, footY: p.y,
        layerOffsets: layers.map(l => [l.x, l.y]), fallback };
    }
    return result;
  }
  function enemyPose(e, time = 0) {
    const major = e.elite || e.type === 'stag', active = (e.hurtT || 0) > 0;
    if (!active) return { frameKey: null, rotate: 0, scaleX: 1, scaleY: 1, flashAlpha: 0, source: null };
    const duration = e.hurtDuration || .16, age = Math.max(0, e.hurtAge ?? duration - e.hurtT);
    const source = e.hurtSource || 'melee', k = clamp(age / duration);
    const reaction = Math.sin(k * Math.PI), dx = e.hurtDX ?? 0, dy = e.hurtDY ?? 0;
    const side = Math.abs(dx) > .12 ? dx : dy * .35 || -1;
    const amplitude = major ? .022 : e.type === 'moth' ? .14 : e.type === 'shroom' ? .1 : .075;
    const flashAlpha = (major ? .48 : source === 'pulse' ? .5 : .82) * (1 - smooth(age / .065));
    const pose = { frameKey: major ? null : e.type + '-idle',
      rotate: -side * amplitude * reaction,
      scaleX: 1 + (major ? .008 : .055) * reaction,
      scaleY: 1 - (major ? .012 : .075) * reaction, flashAlpha, source };
    stats.enemyHitFrames++; stats[source === 'pulse' ? 'pulseHitFrames' : 'meleeHitFrames']++;
    stats.lastEnemyReaction = { enemyId: e.id, source, age, flashAlpha,
      footX: e.x, footY: e.y, rotate: pose.rotate, major };
    return pose;
  }
  function drawHitFlash(g, { a, f, x = 0, y = 0, s = 1, flip = false, alpha = 0, source = 'melee' }) {
    if (!a || !f || alpha <= .001) return;
    const c = mask(a, f, source === 'pulse' ? FROST : WARM);
    g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
    g.globalAlpha *= clamp(alpha);
    g.drawImage(c, -f.anchor[0] * s, -f.anchor[1] * s, f.rect[2] * s, f.rect[3] * s); g.restore();
  }
  function drawDeath(g, { event: e, atlas: a, frame: f, scale: s, flip = false }) {
    if (!e || !a || !f || e.enemyType === 'stag') return false;
    const t = Math.max(0, e.t || 0), duration = e.duration || .45, k = clamp(t / duration);
    const source = e.source || 'melee', dx = e.dirX ?? e.dx ?? 0, dy = e.dirY ?? e.dy ?? 0;
    const side = Math.abs(dx) > .12 ? Math.sign(dx) : (e.facingX || 0) > 0 ? 1 : -1;
    const fall = ease((t - .035) / .26), life = 1 - smooth((t - .16) / Math.max(.1, duration - .16));
    const ox = dx * 7 * fall, oy = Math.max(-2, dy * 3) * fall + 3 * fall;
    const fly = e.enemyType === 'moth' ? -8 * (1 - fall) : 0;
    const body = crop(a, f), size = e.scale || 1;
    stats.deathFrames++;
    g.save();
    g.fillStyle = 'rgba(10,34,28,' + .19 * life + ')';
    g.beginPath(); g.ellipse(e.x + ox, e.y + 3, 15 * size * (1 + fall * .2), 4 * size, 0, 0, TAU); g.fill();
    g.translate(e.x + ox, e.y + oy + fly); g.rotate(side * fall * .25);
    g.scale(flip ? -1 : 1, 1 - .48 * fall); g.globalAlpha *= life;
    g.drawImage(body, -f.anchor[0] * s, -f.anchor[1] * s, f.rect[2] * s, f.rect[3] * s);
    const flash = .76 * (1 - smooth(t / .06));
    if (flash > .001) {
      g.globalAlpha *= flash;
      g.drawImage(mask(a, f, source === 'pulse' ? FROST : WARM),
        -f.anchor[0] * s, -f.anchor[1] * s, f.rect[2] * s, f.rect[3] * s);
    }
    g.restore();
    // Species-coloured leaf/wing/fungus chips stay local to the falling body.
    if (t > .07) {
      const colors = fragmentColors[e.enemyType] || fragmentColors.seed;
      const drift = (t - .07) / Math.max(.1, duration - .07), alpha = (1 - clamp(drift)) ** 1.6;
      g.save(); g.globalAlpha *= alpha * .85;
      for (let i = 0; i < 6; i++) {
        const angle = i * 2.399963 + (e.enemyId || 0) * .17;
        const spread = 3 + ease(drift) * (9 + i % 3 * 4);
        const x = e.x + dx * 8 * drift + Math.cos(angle) * spread;
        const y = e.y - 19 * size + Math.sin(angle) * spread * .42 - Math.sin(clamp(drift) * Math.PI) * (7 + i % 3 * 3);
        const r = (2.2 + i % 3 * .55) * size;
        g.fillStyle = colors[i % colors.length]; g.beginPath();
        g.moveTo(x - r, y); g.lineTo(x + r * .6, y - r * .55);
        g.lineTo(x + r, y + r * .3); g.lineTo(x - r * .2, y + r * .8); g.closePath(); g.fill();
      }
      g.restore();
    }
    return true;
  }
  return { prepare, heroPose, enemyPose, drawHitFlash, drawDeath,
    snapshot: () => ({ ...stats, heroFrames: { ...stats.heroFrames }, heroPhases: { ...stats.heroPhases },
      lastHero: stats.lastHero ? { ...stats.lastHero, frameNames: [...stats.lastHero.frameNames],
        layerOffsets: stats.lastHero.layerOffsets.map(a => [...a]) } : null,
      lastEnemyReaction: stats.lastEnemyReaction ? { ...stats.lastEnemyReaction } : null }),
    reset: () => {
      stats.heroFrames = {}; stats.heroPhases = {}; stats.heroFallbackFrames = 0;
      stats.enemyHitFrames = stats.meleeHitFrames = stats.pulseHitFrames = stats.deathFrames = 0;
      stats.lastHero = stats.lastEnemyReaction = null;
    }
  };
}
