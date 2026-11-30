// F.2.6 guardian presentation. Simulation owns every foot position, timer,
// locked path and damage test. The danger boundary is never squashed to an
// ellipse: it is the exact world-space circle/capsule used by simulation.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = x => { const k = clamp(x); return k * k * (3 - 2 * k); };
const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback;
const danger = (alpha = 1) => `rgba(234,116,91,${alpha})`;
const light = (alpha = 1) => `rgba(255,206,157,${alpha})`;
const moss = (alpha = 1) => `rgba(195,204,132,${alpha})`;

function capsulePath(g, x0, y0, x1, y1, radius) {
  const length = Math.hypot(x1 - x0, y1 - y0), angle = Math.atan2(y1 - y0, x1 - x0);
  g.save(); g.translate(x0, y0); g.rotate(angle); g.beginPath();
  g.moveTo(0, -radius); g.lineTo(length, -radius);
  g.arc(length, 0, radius, -Math.PI / 2, Math.PI / 2);
  g.lineTo(0, radius); g.arc(0, 0, radius, Math.PI / 2, Math.PI * 1.5);
  g.closePath(); g.restore();
}
function geometry(e) {
  const shape = e.shape || (e.attackKind === 'charge' ? 'capsule' : 'circle');
  const x = finite(e.warnX, finite(e.startX, finite(e.x)));
  const y = finite(e.warnY, finite(e.startY, finite(e.y)));
  return { shape, x, y, startX: finite(e.startX, x), startY: finite(e.startY, y),
    endX: finite(e.endX, x), endY: finite(e.endY, y), r: Math.max(0, finite(e.r, e.attackRadius || 155)) };
}
function boundary(g, q) {
  if (q.shape === 'capsule') capsulePath(g, q.startX, q.startY, q.endX, q.endY, q.r);
  else { g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); }
}
function arrow(g, x, y, angle, size) {
  g.save(); g.translate(x, y); g.rotate(angle); g.beginPath();
  g.moveTo(-size * .55, -size * .65); g.lineTo(size * .3, 0);
  g.lineTo(-size * .55, size * .65); g.stroke(); g.restore();
}

export function createGuardianRenderer() {
  let dust = null;
  const seen = new Set(), order = [];
  const stats = { version: 'F.2.6', phaseFrames: {}, warningCounts: { circle: 0, capsule: 0 },
    impactCounts: { stomp: 0, charge: 0 }, warningDraws: 0, warningEdgeDraws: 0,
    chargeTrailFrames: 0, recoveryFrames: 0, cachedCanvases: 0,
    lastPose: null, lastWarning: null, lastImpact: null,
    geometryPolicy: 'Exact world-space simulation circle/capsule; no squash, camera zoom or motion shake' };
  function prepare() {
    if (dust || typeof document === 'undefined') return;
    dust = document.createElement('canvas'); dust.width = dust.height = 48;
    const g = dust.getContext('2d'), fill = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    fill.addColorStop(0, 'rgba(186,179,137,.4)');
    fill.addColorStop(.46, 'rgba(153,160,117,.22)'); fill.addColorStop(1, 'rgba(122,151,115,0)');
    g.fillStyle = fill; g.fillRect(0, 0, 48, 48); stats.cachedCanvases = 1;
  }
  function claim(e) {
    const key = `${e.type}:${e.enemyId ?? ''}:${e.attackSerial ?? e.id ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key); order.push(key); if (order.length > 256) seen.delete(order.shift()); return true;
  }
  function bossPose(e, time = 0) {
    if (!e || e.type !== 'stag') return null;
    const mode = e.mode || 'chase', kind = e.attackKind || 'stomp';
    const duration = e.phaseDuration || (mode === 'windup' ? .9 : mode === 'charge' ? .55 : 1.05);
    const k = clamp((e.attackT || 0) / duration), side = (e.dirX || 0) > 0 ? -1 : 1;
    let frameKey = 'boss-idle', rotate = 0, scaleX = 1, scaleY = 1, offsetY = 0;
    if (mode === 'windup') {
      // The existing painted attack pose has its head and antlers lowered.
      // Hold that silhouette after the early weight shift, rather than rapidly
      // alternating the two poses throughout the tell.
      const weight = smooth(k / .65);
      frameKey = k < .18 ? 'boss-idle' : 'boss-attack';
      scaleX = 1 + .025 * weight; scaleY = 1 - .075 * weight;
      rotate = side * .022 * weight;
    } else if (mode === 'charge') {
      frameKey = 'boss-attack'; scaleX = 1.025; scaleY = .96;
      rotate = side * .025; offsetY = -Math.abs(Math.sin((e.attackT || 0) * 24)) * 1.7;
    } else if (mode === 'recover') {
      const release = smooth((k - .25) / .75);
      frameKey = k < .72 ? 'boss-attack' : 'boss-idle';
      scaleY = .93 + .07 * release; scaleX = 1.012 - .012 * release;
      rotate = side * .015 * (1 - release);
    } else if (e.moving) {
      frameKey = Math.sin(e.animT * 8) > .82 ? 'boss-attack' : 'boss-idle';
      offsetY = -Math.abs(Math.sin(e.animT * 8)) * 1.1;
    }
    const pose = { frameKey, rotate, scaleX, scaleY, offsetY, flip: (e.dirX || 0) > 0,
      mode, attackKind: kind, progress: k };
    stats.phaseFrames[mode] = (stats.phaseFrames[mode] || 0) + 1;
    stats.lastPose = { enemyId: e.id, attackSerial: e.attackSerial ?? 0, mode, attackKind: kind,
      progress: k, footX: e.x, footY: e.y, ...pose };
    return pose;
  }
  function drawWarning(g, e, time) {
    const q = geometry(e), k = clamp((e.t || 0) / (e.duration || .9));
    stats.warningDraws++;
    if (claim(e)) stats.warningCounts[q.shape] = (stats.warningCounts[q.shape] || 0) + 1;
    stats.lastWarning = { effectId: e.id, enemyId: e.enemyId, attackSerial: e.attackSerial, attackKind: e.attackKind,
      ...q, progress: k, eventTime: e.t || 0, duration: e.duration || .9, observedAt: time };
    g.save();
    boundary(g, q); g.fillStyle = danger(.075 + .065 * k); g.fill();
    g.strokeStyle = 'rgba(55,43,31,.56)'; g.lineWidth = 4; g.stroke();
    g.strokeStyle = danger(.55 + k * .32); g.lineWidth = 1.7; g.stroke();
    if (q.shape === 'capsule') {
      const dx = q.endX - q.startX, dy = q.endY - q.startY, length = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
      const count = Math.max(1, Math.floor(length / 63));
      g.strokeStyle = light(.4 + .35 * k); g.lineWidth = 2; g.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const along = length * (i + 1) / (count + 1);
        arrow(g, q.startX + Math.cos(angle) * along, q.startY + Math.sin(angle) * along, angle, 11);
      }
      // A brighter leading chevron approaches the end, while the complete
      // attack corridor and its rounded ends remain visible from frame one.
      const along = length * (.12 + .73 * k);
      g.strokeStyle = light(.75); g.lineWidth = 2.1;
      arrow(g, q.startX + Math.cos(angle) * along, q.startY + Math.sin(angle) * along, angle, 13);
    } else {
      const radius = q.r * (.22 + .74 * k);
      g.strokeStyle = light(.22 + .35 * k); g.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.arc(q.x, q.y, radius, i * Math.PI / 2 + .12, i * Math.PI / 2 + .55); g.stroke();
      }
      // Four inward teeth mark a planted foot strike, visually distinct from
      // the linear antler charge. They never imply a different damage radius.
      g.strokeStyle = danger(.82); g.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2, x = q.x + Math.cos(a) * (q.r - 9), y = q.y + Math.sin(a) * (q.r - 9);
        arrow(g, x, y, a + Math.PI, 7);
      }
    }
    g.restore();
  }
  function drawWarningEdge(g, e) {
    if (e.type !== 'guardian-warning') return false;
    const q = geometry(e), k = clamp((e.t || 0) / (e.duration || .9));
    g.save(); boundary(g, q); g.strokeStyle = 'rgba(48,37,31,.48)'; g.lineWidth = 3.6; g.stroke();
    g.strokeStyle = light(.78 + .16 * k); g.lineWidth = 1.45;
    g.setLineDash(q.shape === 'capsule' ? [9, 5] : [7, 5]); g.lineDashOffset = -k * 10; g.stroke();
    g.restore(); stats.warningEdgeDraws++; return true;
  }
  function dustPuff(g, x, y, size, alpha) {
    if (!dust) prepare(); if (!dust) return;
    g.save(); g.globalAlpha *= clamp(alpha); g.drawImage(dust, x - size, y - size * .36, size * 2, size * .72); g.restore();
  }
  function drawBossFloor(g, e, time = 0) {
    if (!e || e.type !== 'stag' || e.hp <= 0) return false;
    if (e.mode === 'charge') {
      const dx = e.dirX || 0, dy = e.dirY || 0;
      const travelled = Math.hypot(e.x - finite(e.startX, e.x), e.y - finite(e.startY, e.y));
      // Only already-travelled ground receives dust; no damage is suggested
      // beyond the locked capsule or ahead of the real moving hooves.
      for (let i = 0; i < 4; i++) {
        const behind = 8 + i * 15;
        if (behind > travelled + 4) break;
        dustPuff(g, e.x - dx * behind, e.y - dy * behind + 3, 12 + i * 4, .5 - i * .09);
      }
      stats.chargeTrailFrames++;
    } else if (e.mode === 'recover') {
      const k = clamp((e.attackT || 0) / (e.phaseDuration || 1.05)), alpha = Math.sin(Math.PI * k) * .7;
      g.save(); g.strokeStyle = moss(alpha); g.lineWidth = 1.3;
      // Small open brackets indicate the recovery opportunity, not a second
      // area attack or a damage multiplier.
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.ellipse(e.x, e.y + 2, 25, 8, 0, i * TAU / 3 + .22, i * TAU / 3 + .96); g.stroke();
      }
      g.restore(); stats.recoveryFrames++;
    }
    return true;
  }
  function drawBossFront(g, e, time = 0) {
    if (!e || e.type !== 'stag' || e.hp <= 0) return false;
    if (e.mode !== 'charge') return true;
    // Four moss flecks follow the actual moving body; the centre of the deer
    // and the player's silhouette remain clear. No full-body afterimages.
    const dx = e.dirX || 0, dy = e.dirY || 0, sx = -dy, sy = dx;
    g.save();
    for (let i = 0; i < 4; i++) {
      const phase = ((e.attackT || 0) * 5 + i * .29) % 1, behind = 11 + phase * 30;
      const spread = (i % 2 ? 1 : -1) * (7 + phase * 7);
      const x = e.x - dx * behind + sx * spread, y = e.y - dy * behind + sy * spread - 8 - Math.sin(phase * Math.PI) * 9;
      g.strokeStyle = moss((1 - phase) * .5); g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * 6 + sx * 2, y - dy * 6 + sy * 2); g.stroke();
    }
    g.restore(); return true;
  }
  function drawImpact(g, e, front) {
    const kind = e.attackKind || (e.shape === 'capsule' ? 'charge' : 'stomp');
    const k = clamp((e.t || 0) / (e.duration || .48)), fade = (1 - k) ** 1.6;
    if (!front && claim(e)) stats.impactCounts[kind] = (stats.impactCounts[kind] || 0) + 1;
    stats.lastImpact = { effectId: e.id, enemyId: e.enemyId, attackSerial: e.attackSerial, attackKind: kind,
      ...geometry(e), impactX: e.x, impactY: e.y, eventTime: e.t || 0, progress: k };
    g.save();
    if (!front) {
      if (kind === 'stomp') {
        const r = e.r || 155;
        g.strokeStyle = light(fade * .65); g.lineWidth = 3 * (1 - k) + .4;
        g.beginPath(); g.arc(e.x, e.y, r * (.72 + .28 * smooth(k / .45)), 0, TAU); g.stroke();
        for (let i = 0; i < 7; i++) {
          const a = i * 2.399963 + (e.enemyId || 0) * .11, reach = r * (.2 + .55 * k);
          dustPuff(g, e.x + Math.cos(a) * reach, e.y + Math.sin(a) * reach, 18 + 10 * k, fade * .52);
        }
      } else {
        const dx = e.dirX || 0, dy = e.dirY || 0, sideX = -dy, sideY = dx;
        for (let i = -1; i <= 1; i++) dustPuff(g, e.x + sideX * i * 13 - dx * k * 13,
          e.y + sideY * i * 13 - dy * k * 13, 20 + 17 * k, fade * .8);
      }
    } else {
      const count = kind === 'stomp' ? 7 : 5, reach = kind === 'stomp' ? 36 : 23;
      for (let i = 0; i < count; i++) {
        const a = i * 2.399963 + (e.enemyId || 0) * .11, dist = 5 + smooth(k) * reach;
        const x = e.x + Math.cos(a) * dist, y = e.y + Math.sin(a) * dist * .4 - Math.sin(k * Math.PI) * (9 + i % 3 * 3);
        g.fillStyle = i % 2 ? moss(fade * .7) : `rgba(164,146,104,${fade * .78})`;
        g.beginPath(); g.moveTo(x - 2.5, y); g.lineTo(x + 1.5, y - 1.8); g.lineTo(x + 3, y + 1); g.lineTo(x, y + 2); g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  function drawEffect(g, e, { front = false, time = 0 } = {}) {
    if (e.type === 'guardian-warning') { if (!front) drawWarning(g, e, time); return true; }
    if (e.type === 'guardian-impact') { drawImpact(g, e, front); return true; }
    return false;
  }
  function hud(e) {
    if (!e || e.type !== 'stag') return null;
    if ((e.spawnT || 0) > 0) return { phase: 'arrival', label: '古木守关 · 灵鹿现身', tone: 'moss' };
    const charge = e.attackKind === 'charge';
    if (e.mode === 'windup') return { phase: 'windup', label: charge ? '鹿角蓄势 · 横移避开直线' : '踏地蓄势 · 退到红圈外', tone: 'danger' };
    if (e.mode === 'charge') return { phase: 'charge', label: '鹿角突进 · 路线已锁定', tone: 'danger' };
    if (e.mode === 'recover') return { phase: 'recover', label: '收势破绽 · 贴近回身出剑', tone: 'moss' };
    return { phase: 'chase', label: '古木灵鹿 · 留意鹿角与脚下', tone: 'neutral' };
  }
  return { prepare, bossPose, drawBossFloor, drawBossFront, drawEffect, drawWarningEdge, hud,
    snapshot: () => ({ ...stats, phaseFrames: { ...stats.phaseFrames }, warningCounts: { ...stats.warningCounts },
      impactCounts: { ...stats.impactCounts }, lastPose: stats.lastPose ? { ...stats.lastPose } : null,
      lastWarning: stats.lastWarning ? { ...stats.lastWarning } : null, lastImpact: stats.lastImpact ? { ...stats.lastImpact } : null }),
    reset: () => {
      seen.clear(); order.length = 0; stats.phaseFrames = {}; stats.warningCounts = { circle: 0, capsule: 0 };
      stats.impactCounts = { stomp: 0, charge: 0 }; stats.warningDraws = stats.warningEdgeDraws = 0;
      stats.chargeTrailFrames = stats.recoveryFrames = 0; stats.lastPose = stats.lastWarning = stats.lastImpact = null;
    }
  };
}
