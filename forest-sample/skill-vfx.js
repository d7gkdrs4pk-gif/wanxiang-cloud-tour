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

export function createSkillVFX() {
  const goldGlow = glowStamp(GOLD), aquaGlow = glowStamp(AQUA);
  const stats = { draws: { slash: 0, pulse: 0, impact: 0 }, phases: {}, maxParticlesPerEvent: 24,
    cachedStamps: 2, fullscreenFlash: false, cameraShake: false, effectVersion: 'F.1.2' };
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

  function pulse(g, e, front) {
    const t = Math.max(0, e.t || 0), duration = e.duration || .55, k = clamp(t / duration);
    const alpha = out(k), reach = e.r || 188;
    const expansion = ease(k * 2.6), r = reach * (.79 + .21 * expansion);
    if (front) mark('pulse', k < .19 ? 'burst' : k < .65 ? 'unfurl' : 'dissolve');
    g.save(); g.translate(e.x, e.y - 4);
    g.globalCompositeOperation = 'lighter';
    if (!front) {
      // The full-radius seal is present on the impact frame. Subsequent rings are
      // afterimages, never a late arriving damage wave or a solid filled disk.
      g.scale(1, .72);
      glow(g, 0, 0, reach, alpha * .22, true, 1);
      const rot = -.16 + k * .65;
      arc(g, reach, 0, TAU, rgba(AQUA, .42 * alpha), 1);
      arc(g, r, 0, TAU, rgba(AQUA, .8 * alpha), 2.2 - k);
      arc(g, r - 9, 0, TAU, rgba(GOLD, .72 * alpha), 1.1);
      arc(g, r * .69, 0, TAU, rgba(AQUA, .28 * alpha), 1);
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + rot, inner = r * .76, outer = r * .85;
        const ca = Math.cos(a), sa = Math.sin(a);
        g.strokeStyle = rgba(GOLD, .55 * alpha); g.lineWidth = 1;
        g.beginPath(); g.moveTo(ca * inner, sa * inner); g.lineTo(ca * outer, sa * outer); g.stroke();
        if (i % 2 === 0) sword(g, ca * (r * .82), sa * (r * .82), .8 + k * .16, a + Math.PI / 2, alpha * .72);
        else {
          g.save(); g.translate(ca * r * .9, sa * r * .9); g.rotate(a);
          g.strokeStyle = rgba(GOLD, alpha * .65); g.strokeRect(-2.5, -2.5, 5, 5); g.restore();
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + rot * 1.5;
        arc(g, r - 17 - i * 3, a, a + 1.3, rgba(IVORY, alpha * .55), 1.7);
      }
      g.restore(); return;
    }
    // Sweeping, feather-shaped paired wings frame rather than cover the actor.
    const lift = ease(k * 3), featherAlpha = Math.min(1, .8 + k * 2) * out(k * .93);
    g.translate(0, -27);
    for (const side of [-1, 1]) {
      g.save(); g.scale(side, 1);
      // A broad cool underpainting joins the individually tapered feathers.
      // The open centre remains an actual gap, not a transparent full-screen wash.
      g.beginPath(); g.moveTo(37, 17);
      g.bezierCurveTo(70, -52 - lift * 10, 130, -99, 177 + lift * 14, -69);
      g.bezierCurveTo(147, -5, 78, 45, 37, 24);
      g.closePath(); g.fillStyle = rgba('43,158,182', .38 * featherAlpha); g.fill();
      for (let i = 5; i >= 0; i--) {
        const spread = i / 5, tipX = 70 + spread * 87 + lift * 17;
        const tipY = -14 - Math.sin(spread * 2.1) * 61 - lift * 13 + k * 19;
        const rootX = 35 + spread * 13, rootY = 6 + i * 3.4;
        const a = featherAlpha * (.65 + (1 - spread) * .22);
        g.beginPath(); g.moveTo(rootX, rootY);
        g.bezierCurveTo(66, -8 - i * 6, tipX - 29, tipY - 11, tipX, tipY);
        g.quadraticCurveTo(tipX - 4, tipY + 17, tipX - 26, tipY + 31);
        g.bezierCurveTo(84, 32 + i * 1.5, 58, 34, rootX, rootY + 4);
        g.closePath(); g.fillStyle = rgba(i % 2 ? '74,215,237' : '92,241,228', a * .44); g.fill();
        // Only the swept leading lip receives ivory, with gold at its warm root.
        g.beginPath(); g.moveTo(rootX, rootY);
        g.bezierCurveTo(66, -8 - i * 6, tipX - 29, tipY - 11, tipX, tipY);
        g.strokeStyle = rgba(IVORY, a * .86); g.lineWidth = i === 0 ? 2.5 : 1.65; g.stroke();
        g.beginPath(); g.moveTo(rootX + 4, rootY + 2);
        g.quadraticCurveTo(77, 26 - i * 2, tipX - 27, tipY + 24);
        g.strokeStyle = rgba(GOLD, a * .6); g.lineWidth = 1.1; g.stroke();
        if (i % 2 === 0) star(g, tipX, tipY, (3 + 4 * (1 - k)) * featherAlpha, rgba(IVORY, a), -.6);
      }
      g.restore();
    }
    // Two opposing brush-like crescents carry the circular sword release.
    g.save(); g.scale(1, .72);
    for (let i = 0; i < 2; i++) {
      const start = i * Math.PI + .22 + k * 3.7;
      crescent(g, reach * (.63 + .3 * expansion), start, start + 1.8, (5 + 8 * (1 - k)) * alpha,
        rgba(i ? GOLD : AQUA, .78 * alpha));
      arc(g, reach * (.63 + .3 * expansion) + 3, start + .4, start + 1.8, rgba(IVORY, .72 * alpha), 1.4);
    }
    g.restore();
    // Six translucent sword-shaped frost wisps: broad facets, not more particles.
    for (let i = 0; i < 6; i++) {
      const angle = i * TAU / 6 + .2 + k * .4;
      const rr = reach * (.64 + .22 * expansion);
      const x = Math.cos(angle) * rr, y = Math.sin(angle) * rr * .7;
      const length = (22 + i % 2 * 9) * (1 - k * .3), width = 4 + i % 2 * 2;
      g.save(); g.translate(x, y); g.rotate(angle + Math.PI / 2);
      g.beginPath(); g.moveTo(0, -length);
      g.lineTo(width, -length * .16); g.lineTo(0, 12);
      g.lineTo(-width * .75, -length * .08); g.closePath();
      g.fillStyle = rgba(AQUA, alpha * .58); g.fill();
      g.strokeStyle = rgba(IVORY, alpha * .78); g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, -length); g.lineTo(0, 5); g.stroke();
      g.restore();
    }
    // Bounded, deterministic glints: 24 instead of an unbounded emitter.
    for (let i = 0; i < 24; i++) {
      const a = i * 2.399963 + (e.id || 0) * .37;
      const speed = .42 + (i % 5) * .09, rr = reach * (.25 + ease(k * 1.8) * speed);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * .7 - k * 24;
      const pa = alpha * (i % 4 === 0 ? 1 : .65);
      star(g, x, y, (i % 4 === 0 ? 7 : 3) * (1 - k * .6), rgba(i % 3 ? GOLD : AQUA, pa), a + k * 2);
    }
    // Very brief local core, with the upper-body silhouette kept in a clear hole.
    glow(g, -29, -5, 31 + expansion * 6, out(k * 3.5) * .9, true);
    glow(g, 29, -5, 31 + expansion * 6, out(k * 3.5) * .9);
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
    draw(ctx, event, { front = true } = {}) {
      if (!event || !Number.isFinite(event.x) || !Number.isFinite(event.y)) return false;
      if (event.type === 'slash') { slash(ctx, event, front); return true; }
      if (event.type === 'pulse') { pulse(ctx, event, front); return true; }
      if ((event.type === 'impact' && !event.boss) || event.type === 'hit') { impact(ctx, event, front); return true; }
      return false;
    },
    snapshot: () => ({ ...stats, draws: { ...stats.draws }, phases: { ...stats.phases } }),
    reset: () => { for (const k of Object.keys(stats.draws)) stats.draws[k] = 0; stats.phases = {}; }
  };
}
