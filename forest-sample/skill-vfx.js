// Original Canvas2D combat art. No image downloads, filters, screen flashes or
// random simulation state: every ribbon is derived from the real effect time.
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
function iceShardStamp(variant = 0) {
  return artStamp(80, 160, g => {
    // Unequal polygonal faces give each chunk a thick, broken base and a sharp tip.
    const tip = variant ? [46, 4] : [35, 3], left = variant ? [10, 104] : [7, 111];
    const right = variant ? [72, 107] : [67, 115], ridge = variant ? [44, 95] : [37, 99];
    const lowerLeft = variant ? [24, 146] : [19, 143], lowerRight = variant ? [61, 140] : [56, 151];
    const facet = (points, color) => { g.fillStyle = color; g.beginPath();
      points.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
    const bright = g.createLinearGradient(10, 25, 60, 145);
    bright.addColorStop(0, '#e6fff8'); bright.addColorStop(.34, '#b1f3f1'); bright.addColorStop(1, '#4eb5d5');
    facet([tip, left, lowerLeft, lowerRight, right], '#235e83ed');
    facet([tip, left, ridge], bright);
    facet([tip, ridge, right], '#5bc3dd');
    facet([left, lowerLeft, ridge], '#4b9ebb');
    facet([ridge, lowerLeft, lowerRight], '#267a9e');
    facet([ridge, lowerRight, right], '#205c85');
    facet([tip, [tip[0] - 3, 48], [ridge[0] - 2, ridge[1]], [ridge[0] + 3, ridge[1] - 5]], '#f0fff5d9');
    g.strokeStyle = '#e6fff3e8'; g.lineWidth = 1.2; g.beginPath();
    g.moveTo(...left); g.lineTo(...tip); g.lineTo(...right); g.stroke();
    g.strokeStyle = '#a9f3efaa'; g.lineWidth = .9; g.beginPath();
    g.moveTo(...tip); g.lineTo(...ridge); g.lineTo(...lowerLeft);
    g.moveTo(...ridge); g.lineTo(...lowerRight); g.stroke();
    // A little internal fracture is straight and angular, never a feather vein.
    g.strokeStyle = '#eafffa70'; g.lineWidth = .7; g.beginPath();
    g.moveTo(variant ? 43 : 34, 66); g.lineTo(variant ? 34 : 24, 91);
    g.lineTo(variant ? 39 : 33, 98); g.lineTo(variant ? 29 : 25, 119); g.stroke();
  });
}

export function createSkillVFX() {
  const goldGlow = glowStamp(GOLD), aquaGlow = glowStamp(AQUA), shardArt = [iceShardStamp(0), iceShardStamp(1)];
  const stats = { draws: { slash: 0, pulse: 0, impact: 0 }, phases: {}, maxParticlesPerEvent: 26,
    cachedStamps: 4, primaryIceChunks: 14, secondaryFragments: 12, orbitingSwords: 0, dynamicPlayerCutout: true, fullscreenFlash: false, cameraShake: false, effectVersion: 'F.2.2' };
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
    const t = Math.max(0, e.t || 0), dir = Math.atan2(e.dirY ?? 0, e.dirX ?? 1);
    const radius = Math.max(48, e.r || 106), r = radius * .82;
    const windup = t < .15, recovery = t >= .34;
    const phase = windup ? 'gather' : recovery ? 'recover' : 'sweep';
    if (front) mark('slash', phase);
    g.save(); g.translate(e.x, e.y);
    if (!front) {
      const alpha = windup ? .12 + t * .8 : .3 * out((t - .15) / .35);
      g.scale(1, .44); g.globalCompositeOperation = 'lighter';
      arc(g, 28 + radius * .14, dir - 1.4, dir + 1.4, rgba(GOLD, alpha), 1.7);
      if (!windup) arc(g, radius * .72, dir - 1.38, dir + 1.38, rgba(AQUA, alpha * .5), 1.1);
      g.restore(); return;
    }
    g.translate(0, -27); g.scale(1, .72);
    g.globalCompositeOperation = 'lighter';
    if (windup) {
      const k = t / .15, wx = Math.cos(dir - 1.15) * 30, wy = Math.sin(dir - 1.15) * 30;
      glow(g, wx, wy, 20 + 16 * k, .65 * k);
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 + dir + k * .8, rr = 9 + (1 - k) * 24;
        const x = wx + Math.cos(a) * rr, y = wy + Math.sin(a) * rr;
        g.strokeStyle = rgba(i % 2 ? AQUA : GOLD, .3 + .4 * k); g.lineWidth = 1;
        g.beginPath(); g.moveTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.lineTo(x, y); g.stroke();
      }
      star(g, wx, wy, 3 + 9 * k, rgba(IVORY, k), dir + k);
      arc(g, r * .73, dir - 1.38, dir - 1.18 + .6 * k, rgba(GOLD, .5 * k), 1.1);
    } else {
      // The leading edge crosses the actual aim at .22 s, exactly at melee damage.
      const sweep = clamp((t - .15) / .14);
      const head = dir - 1.35 + 2.7 * sweep;
      const tail = Math.max(dir - 1.55, head - 1.8 - .4 * sweep);
      const alpha = recovery ? out((t - .34) / .22) : 1;
      crescent(g, r, tail, head, (11 + 12 * Math.sin(Math.PI * sweep)) * alpha, rgba(GOLD, .32 * alpha));
      crescent(g, r + 1, tail + .15, head, (7 + 11 * Math.sin(Math.PI * sweep)) * alpha, rgba(GOLD, .9 * alpha));
      crescent(g, r + 3, tail + .3, head, 2.5 * alpha, rgba(IVORY, .96 * alpha));
      arc(g, r + 12, tail + .25, head - .04, rgba(AQUA, .68 * alpha), 1.6 * alpha);
      arc(g, r - 13, tail - .2, head - .15, rgba(GOLD, .36 * alpha), 1.3 * alpha);
      // A second curved ribbon gives the stroke thickness without filling its centre.
      crescent(g, r * .72, tail + .3, head - .1, 3.8 * alpha, rgba(AQUA, .32 * alpha));
      const hx = Math.cos(head) * (r + 4), hy = Math.sin(head) * (r + 4);
      glow(g, hx, hy, 24, .8 * alpha);
      star(g, hx, hy, 7 * alpha, rgba(IVORY, alpha), head);
      for (let i = 0; i < 10; i++) {
        const a = dir - 1.2 + i * .25, birth = .16 + i * .009;
        const age = t - birth;
        if (age < 0 || age > .28) continue;
        const life = out(age / .28), rr = r * (.69 + age * 1.65) + (i % 3) * 6;
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        g.strokeStyle = rgba(i % 3 === 0 ? AQUA : GOLD, life * .8); g.lineWidth = i % 3 === 0 ? 1.8 : 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(a) * (5 + 17 * age), y - Math.sin(a) * (5 + 17 * age)); g.stroke();
      }
    }
    g.restore();
  }

  function pulse(g, e, front, player) {
    const t = Math.max(0, e.t || 0), duration = e.duration || 1.35, k = clamp(t / duration);
    const reach = e.r || 188, phase = t < .18 ? 'burst' : t < .48 ? 'shatter' : t < .92 ? 'drift' : 'dissolve';
    if (front) mark('pulse', phase);
    const tail = out(k), seal = out(t / .65), pop = out((t - .06) / .3);
    g.save();
    if (front && player && Number.isFinite(player.x) && Number.isFinite(player.y)) {
      g.beginPath(); g.rect(-4096, -4096, 8192, 8192);
      g.ellipse(player.x, player.y - 29, 24, 39, 0, 0, TAU); g.clip('evenodd');
    }
    g.translate(e.x, e.y);
    if (!front) {
      // Exact uncompressed damage radius, visible at t=0. Everything after is debris.
      g.save(); g.globalCompositeOperation = 'lighter';
      arc(g, reach, 0, TAU, rgba(AQUA, .28 * tail), 1);
      glow(g, 0, -5, reach * .92, pop * .25, true, .76);
      arc(g, reach * (.89 + .14 * ease(t / .19)), 0, TAU, rgba(FROST_WHITE, .9 * pop), 16 * pop + .3);
      g.save(); g.scale(1, .75);
      arc(g, reach * .88, 0, TAU, rgba(AQUA, .62 * seal), 2.1);
      arc(g, reach * .82, 0, TAU, rgba(GOLD, .32 * seal), .9);
      for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + ease(t / .2) * .17;
        arc(g, reach * (.73 + .27 * ease(t / .17)), a, a + .49, rgba(AQUA, pop * .78), 11 * pop + .2);
      }
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14 + .1, ca = Math.cos(a), sa = Math.sin(a);
        g.strokeStyle = rgba(FROST_WHITE, .76 * pop); g.lineWidth = 3.1 * pop + .4;
        g.beginPath(); g.moveTo(ca * 24, sa * 24); g.lineTo(ca * 55, sa * 55);
        g.lineTo(Math.cos(a + .065) * 76, Math.sin(a + .065) * 76);
        g.lineTo(ca * reach * .79, sa * reach * .79); g.stroke();
      }
      g.restore(); g.restore();
    }
    // Fourteen different solid shards burst in every direction, not two fans.
    // The first 150ms carries almost all acceleration, followed by a short drift.
    for (let i = 0; i < 14; i++) {
      const angle = i * TAU / 14 + .09 + Math.sin(i * 4.17) * .026;
      const sy = Math.sin(angle), q = (i * 7 % 11) / 10;
      if ((sy >= 0) !== front) continue;
      const release = ease(t / (.12 + q * .035));
      const drift = ease((t - .15) / .52);
      const radius = reach * (.08 + .36 * release + .23 * drift);
      const fly = Math.max(0, t - .17), opacity = 1 - clamp((t - .22) / (.46 + q * .09)) ** 1.25;
      if (opacity <= 0) continue;
      const length = (80 + q * 32) * (.38 + .62 * release) * (1 - .26 * drift);
      const width = (36 + q * 18) * (.5 + .5 * release);
      const x = Math.cos(angle) * radius, y = sy * radius * .75 - 10 - Math.sin(clamp(fly / .5) * Math.PI) * (10 + q * 13);
      g.save(); g.translate(x, y); g.scale(1, .82);
      g.rotate(angle + Math.PI / 2 + fly * (i % 2 ? -.22 : .22));
      g.globalAlpha *= opacity * .98;
      g.drawImage(shardArt[i % 2], -width / 2, -length, width, length); g.restore();
      // Brief straight wakes emphasise an explosive push, not an orbit.
      if (t < .36) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(FROST_WHITE, pop * .72); g.lineWidth = (5 + q * 3) * pop + .3;
        g.beginPath(); g.moveTo(x * .3, y * .3); g.lineTo(x * .96, y * .96); g.stroke(); g.restore();
      }
    }
    if (front) {
      // Twelve small angular fragments coast outward/upward after the main impact.
      g.save();
      for (let i = 0; i < 12; i++) {
        const angle = i * 2.399963 + (e.id || 0) * .19, q = i % 4 / 3;
        const age = t - .045 - q * .035; if (age < 0) continue;
        const radius = reach * (.22 + .67 * ease(age / .6));
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius * .77 - 16 - Math.sin(clamp(age / duration) * Math.PI) * (18 + q * 28);
        const a = out(age / (duration - .07)) * .85;
        const size = (9 + q * 11) * (1 - k * .35);
        g.save(); g.translate(x, y); g.rotate(angle + age * (i % 2 ? 2.3 : -2.7));
        g.globalAlpha *= a; g.drawImage(shardArt[i % 2], -size * .22, -size, size * .44, size); g.restore();
        if (i % 3 === 0) { g.save(); g.globalCompositeOperation = 'lighter'; star(g, x, y, 3 * a, rgba(FROST_WHITE, a), angle, .4); g.restore(); }
      }
      g.restore();
    }
    g.restore();
  }

  function impact(g, e, front) {
    if (!front) return;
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
    snapshot: () => ({ ...stats, draws: { ...stats.draws }, phases: { ...stats.phases } }),
    reset: () => { for (const k of Object.keys(stats.draws)) stats.draws[k] = 0; stats.phases = {}; }
  };
}
