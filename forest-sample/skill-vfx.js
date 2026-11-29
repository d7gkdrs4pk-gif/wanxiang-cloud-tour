// Original Canvas2D combat art. No image downloads, filters, screen flashes or
// random simulation state: every ribbon is derived from the real effect time.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = x => 1 - (1 - clamp(x)) ** 3;
const out = x => (1 - clamp(x)) ** 2;
const rgba = (rgb, a) => `rgba(${rgb},${clamp(a)})`;
const GOLD = '255,198,80', IVORY = '255,247,201', AQUA = '99,237,238';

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
function iceSwordStamp() {
  return artStamp(100, 304, g => {
    const body = g.createLinearGradient(30, 0, 70, 0);
    body.addColorStop(0, '#256b96'); body.addColorStop(.35, '#5de4eb');
    body.addColorStop(.49, '#eefff3'); body.addColorStop(.52, '#8becee'); body.addColorStop(1, '#347da4');
    g.fillStyle = '#21647899'; g.beginPath(); g.moveTo(50, 0); g.lineTo(76, 52);
    g.lineTo(67, 224); g.lineTo(33, 224); g.lineTo(24, 52); g.closePath(); g.fill();
    g.fillStyle = body; g.beginPath(); g.moveTo(50, 7); g.lineTo(68, 48);
    g.lineTo(61, 216); g.lineTo(50, 234); g.lineTo(39, 216); g.lineTo(32, 48); g.closePath(); g.fill();
    g.fillStyle = '#b5fff1cc'; g.beginPath(); g.moveTo(50, 7); g.lineTo(42, 55);
    g.lineTo(45, 210); g.lineTo(50, 234); g.closePath(); g.fill();
    g.fillStyle = '#277c9d9c'; g.beginPath(); g.moveTo(68, 48); g.lineTo(51, 78);
    g.lineTo(50, 234); g.lineTo(61, 216); g.closePath(); g.fill();
    g.strokeStyle = '#e5fff7'; g.lineWidth = 1.6; g.beginPath();
    g.moveTo(50, 9); g.lineTo(32, 48); g.lineTo(39, 216); g.stroke();
    g.strokeStyle = '#d8edc0bb'; g.lineWidth = 1; g.beginPath();
    g.moveTo(50, 60); g.lineTo(50, 196); g.moveTo(44, 90); g.lineTo(56, 102);
    g.lineTo(44, 114); g.lineTo(56, 126); g.lineTo(44, 138); g.stroke();
    // A hooked gold guard and a dark jade hilt keep this a sword, not a beam.
    g.fillStyle = '#c3bc79'; g.beginPath(); g.moveTo(14, 214); g.lineTo(37, 224);
    g.lineTo(50, 220); g.lineTo(63, 224); g.lineTo(86, 214); g.lineTo(77, 233);
    g.lineTo(58, 234); g.lineTo(55, 274); g.lineTo(45, 274); g.lineTo(42, 234);
    g.lineTo(23, 233); g.closePath(); g.fill();
    g.fillStyle = '#1d6572'; g.fillRect(46, 235, 8, 37);
    g.strokeStyle = '#f2e5a7'; g.lineWidth = 1.2; g.beginPath();
    g.moveTo(18, 217); g.lineTo(37, 229); g.lineTo(50, 225); g.lineTo(63, 229); g.lineTo(82, 217);
    for (let y = 239; y < 269; y += 8) { g.moveTo(46, y); g.lineTo(54, y + 4); } g.stroke();
    star(g, 50, 281, 11, '#c3f5d9', 0, .53);
    star(g, 50, 226, 8, '#efffdf', 0, .4);
  });
}
function frostWingStamp() {
  return artStamp(258, 176, g => {
    const back = g.createLinearGradient(0, 160, 190, 10);
    back.addColorStop(0, '#22637c22'); back.addColorStop(.45, '#236a8788'); back.addColorStop(1, '#96f9f239');
    g.fillStyle = back; g.beginPath(); g.moveTo(5, 163);
    g.bezierCurveTo(45, 49, 156, -5, 254, 34);
    g.bezierCurveTo(213, 103, 89, 176, 5, 163); g.fill();
    for (let i = 5; i >= 0; i--) {
      const q = i / 5, tx = 77 + i * 34, ty = 116 - Math.sin(q * 2.05) * 103;
      const rootX = 8 + i * 2, rootY = 157 - i * 2;
      const fill = g.createLinearGradient(rootX, rootY, tx, ty);
      fill.addColorStop(0, '#2a7892a8'); fill.addColorStop(.48, i % 2 ? '#52cbdfcf' : '#6be9dfd6');
      fill.addColorStop(1, '#cbfff1ea'); g.fillStyle = fill;
      g.beginPath(); g.moveTo(rootX, rootY);
      g.bezierCurveTo(55, 72 - i * 5, tx - 42, ty - 6, tx, ty);
      g.bezierCurveTo(tx - 8, ty + 31, 98, 154 + i * 2, rootX + 5, rootY + 3);
      g.closePath(); g.fill();
      g.fillStyle = '#e0fff45e'; g.beginPath(); g.moveTo(rootX, rootY);
      g.quadraticCurveTo(67, 78, tx, ty); g.quadraticCurveTo(tx - 40, ty + 18, rootX + 10, rootY); g.fill();
      g.strokeStyle = '#e0fff5dc'; g.lineWidth = 1.35; g.beginPath(); g.moveTo(rootX, rootY);
      g.bezierCurveTo(55, 72 - i * 5, tx - 42, ty - 6, tx, ty); g.stroke();
      g.strokeStyle = '#d9d69b87'; g.lineWidth = .9; g.beginPath();
      g.moveTo(rootX + 5, rootY); g.quadraticCurveTo(100, 146 - i * 5, tx - 25, ty + 24); g.stroke();
    }
  });
}

export function createSkillVFX() {
  const goldGlow = glowStamp(GOLD), aquaGlow = glowStamp(AQUA), bladeArt = iceSwordStamp(), wingArt = frostWingStamp();
  const stats = { draws: { slash: 0, pulse: 0, impact: 0 }, phases: {}, maxParticlesPerEvent: 28,
    cachedStamps: 4, orbitingSwords: 8, dynamicPlayerCutout: true, fullscreenFlash: false, cameraShake: false, effectVersion: 'F.2.1' };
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
    const reach = e.r || 188;
    const phase = t < .16 ? 'burst' : t < .57 ? 'ascend' : t < .98 ? 'whirl' : 'dissolve';
    if (front) mark('pulse', phase);
    const fade = 1 - clamp((t - .74) / Math.max(.2, duration - .74)) ** 1.5;
    const bloom = ease(t / .22), turn = t * 1.75, spread = reach * (.5 + .38 * ease(t / .54));
    g.save();
    if (front && player && Number.isFinite(player.x) && Number.isFinite(player.y)) {
      // The hole follows the real actor, even after walking out of the cast origin.
      g.beginPath(); g.rect(-4096, -4096, 8192, 8192);
      g.ellipse(player.x, player.y - 29, 24, 39, 0, 0, TAU);
      g.clip('evenodd');
    }
    g.translate(e.x, e.y);
    if (!front) {
      // True world-XY boundary precedes the decorative foreshortened seal.
      g.save(); g.globalCompositeOperation = 'lighter';
      arc(g, reach, 0, TAU, rgba(AQUA, .33 * fade), 1.1); g.restore();
      g.save(); g.scale(1, .72); g.globalCompositeOperation = 'lighter';
      glow(g, 0, 0, reach * 1.1, .21 * fade, true);
      // A full seal and immediate shock express the real t=0 damage, never a delayed hit.
      arc(g, reach, 0, TAU, rgba(AQUA, .63 * fade), 1.5);
      arc(g, reach * .91, 0, TAU, rgba(GOLD, .7 * fade), 1.1);
      arc(g, reach * .72, 0, TAU, rgba(AQUA, .32 * fade), 1.2);
      const shock = out(t / .28);
      arc(g, reach * (.92 + .14 * ease(t / .25)), 0, TAU, rgba(IVORY, shock * .92), 8 * shock + .4);
      for (let i = 0; i < 16; i++) {
        const a = i * TAU / 16 - t * .34, ca = Math.cos(a), sa = Math.sin(a);
        g.strokeStyle = rgba(i % 2 ? GOLD : AQUA, fade * .62); g.lineWidth = i % 4 ? 1 : 2;
        g.beginPath(); g.moveTo(ca * reach * .78, sa * reach * .78);
        g.lineTo(ca * reach * .86, sa * reach * .86); g.stroke();
        if (i % 2 === 0) {
          star(g, ca * reach * .94, sa * reach * .94, 5, rgba(GOLD, fade * .72), a, .45);
          g.strokeStyle = rgba(AQUA, shock * .55); g.lineWidth = 2;
          g.beginPath(); g.moveTo(ca * 34, sa * 34); g.lineTo(ca * 71, sa * 71);
          g.lineTo(Math.cos(a + .08) * 95, Math.sin(a + .08) * 95);
          g.lineTo(ca * reach * .75, sa * reach * .75); g.stroke();
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + turn;
        crescent(g, reach * .86, a, a + 1.65, 4 * fade, rgba(AQUA, .37 * fade));
      }
      g.restore();
    } else {
      // Large, sculpted wing masses: two cached brush stamps with changing sweep.
      const wingIn = ease(t / .12), fold = ease((t - .76) / .59), wingWidth = 156 + 66 * bloom - 32 * fold;
      const wingHeight = 130 + 25 * bloom + 30 * fold;
      for (const side of [-1, 1]) {
        g.save(); g.scale(side, 1); g.translate(20, -27 - 26 * fold);
        g.rotate(-.08 + .11 * Math.sin(clamp(t / .85) * Math.PI) - .18 * fold);
        g.globalAlpha *= wingIn * fade * .92;
        g.drawImage(wingArt, 0, -wingHeight, wingWidth, wingHeight); g.restore();
      }
      // A faceted sword spirit, three times actor height, rises above the shoulders.
      const swordIn = ease(t / .14), swordAlpha = swordIn * (1 - ease((t - .65) / .58));
      const bladeHeight = 181 + 28 * bloom, bladeWidth = 69 + 6 * bloom;
      const baseY = -66 - 11 * ease(t / .6);
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, 0, baseY - bladeHeight * .48, 68, swordAlpha * .37, true, 1.5);
      glow(g, 0, baseY - 12, 33, out(t / .25) * .65);
      g.restore();
      g.save(); g.globalAlpha *= swordAlpha * .92;
      g.drawImage(bladeArt, -bladeWidth / 2, baseY - bladeHeight, bladeWidth, bladeHeight); g.restore();
      g.save(); g.globalCompositeOperation = 'lighter';
      star(g, 0, baseY - bladeHeight + 8, 12 * swordAlpha, rgba(IVORY, .8 * swordAlpha), t * .6);
      // Broad opposing sword ribbons turn as the wing silhouette continues to open.
      g.save(); g.translate(0, -12); g.scale(1, .72);
      const ribbonIn = ease(t / .1);
      for (let i = 0; i < 2; i++) {
        const start = i * Math.PI + .13 + t * 4.8, r = reach * (.78 + .16 * bloom);
        crescent(g, r, start, start + 2.05, (11 - k * 5) * fade, rgba(i ? GOLD : AQUA, .78 * fade * ribbonIn));
        arc(g, r + 3, start + .45, start + 2.05, rgba(IVORY, .76 * fade), 1.6);
      }
      g.restore(); g.restore();
    }
    // Upright, orbiting swords have front/back depth instead of flat radial needles.
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + turn + .15, sy = Math.sin(a);
      if ((sy >= 0) !== front) continue;
      const x = Math.cos(a) * spread, y = sy * spread * .55 - 13 - Math.sin(k * Math.PI) * 13;
      const h = 49 + (sy + 1) * 9 + 14 * bloom, w = h * .29;
      g.save(); g.translate(x, y); g.rotate(Math.sin(a) * .18);
      g.globalAlpha *= fade * (.62 + .3 * (sy + 1) / 2) * ease(t / .08);
      g.drawImage(bladeArt, -w / 2, -h, w, h); g.restore();
    }
    if (front) {
      g.save(); g.globalCompositeOperation = 'lighter';
      // Exactly 28 deterministic crystal flecks; their final lift dissolves the sword.
      for (let i = 0; i < 28; i++) {
        const a = i * 2.399963 + (e.id || 0) * .31, q = i % 7 / 6;
        const rr = reach * (.21 + ease(t / .85) * (.35 + q * .46));
        let x = Math.cos(a) * rr, y = Math.sin(a) * rr * .68 - 22 - t * (9 + q * 15);
        let born = 1;
        if (i < 8) { const age = t - (.66 + q * .12); if (age < 0) continue; born = ease(age / .1); x = Math.cos(a) * (12 + age * 50); y = -92 - q * 153 - age * 35; }
        const life = fade * born * (i % 4 === 0 ? .95 : .65), size = (i % 4 === 0 ? 7 : 3.5) * (1 - k * .5);
        star(g, x, y, size, rgba(i % 5 === 0 ? GOLD : AQUA, life), a + t * .8, .45);
        if (i % 4 === 0) star(g, x, y, size * .5, rgba(IVORY, life), a + t * .8);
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
