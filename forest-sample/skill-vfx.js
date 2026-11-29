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
    // The real, opaque base edge is y=150. Renderers anchor that edge to ground,
    // not to the bottom of the 160px canvas (which includes transparent padding).
    const tip = [40, 5], left = variant ? [9, 104] : [7, 111];
    const right = variant ? [71, 108] : [67, 115], ridge = variant ? [43, 92] : [36, 99];
    const lowerLeft = [23, 150], lowerRight = [57, 150];
    const facet = (points, color) => { g.fillStyle = color; g.beginPath();
      points.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); };
    const shell = g.createLinearGradient(8, 22, 67, 149);
    shell.addColorStop(0, '#e5fff57c'); shell.addColorStop(.4, '#9de5eb63'); shell.addColorStop(1, '#4c91ab83');
    facet([tip, left, lowerLeft, lowerRight, right], '#86d8e65c');
    facet([tip, left, ridge], shell);
    facet([tip, ridge, right], '#b3f3f46e');
    facet([left, lowerLeft, ridge], '#74bfc77d');
    facet([ridge, lowerLeft, lowerRight], '#33708b9e');
    facet([ridge, lowerRight, right], '#2e658790');
    // Mottled milky refraction lives inside the transparent shell.
    facet([[39, 22], [26, 102], [31, 134], [43, 144], [48, 100]], '#edfff56e');
    facet([[41, 33], [45, 105], [53, 129], [55, 99]], '#e2ffff48');
    facet([[37, 14], [35, 58], [34, 101], [39, 121], [42, 71]], '#f3fffc96');
    g.strokeStyle = '#effff5dc'; g.lineWidth = 1.25; g.beginPath();
    g.moveTo(...left); g.lineTo(...tip); g.lineTo(...right); g.stroke();
    g.strokeStyle = '#c8ffff9e'; g.lineWidth = .85; g.beginPath();
    g.moveTo(...tip); g.lineTo(...ridge); g.lineTo(...lowerLeft);
    g.moveTo(...ridge); g.lineTo(...lowerRight); g.stroke();
    // Uneven, branching internal fissures and trapped pale grain, baked once.
    g.strokeStyle = '#f1fff9a0'; g.lineWidth = .65; g.beginPath();
    g.moveTo(39, 54); g.lineTo(31, 76); g.lineTo(36, 84); g.lineTo(26, 110);
    g.moveTo(34, 82); g.lineTo(45, 91); g.lineTo(46, 113);
    g.moveTo(42, 104); g.lineTo(50, 119); g.lineTo(46, 133); g.stroke();
    for (let i = 0; i < 13; i++) {
      const x = 27 + (i * 17 % 26), y = 89 + (i * 13 % 53);
      g.fillStyle = i % 3 ? '#e7fffa54' : '#f4fff88c';
      g.fillRect(x, y, i % 3 ? .8 : 1.2, i % 4 ? 1 : 1.5);
    }
    // Frost is part of the actual touching base, without floating lower padding.
    facet([[20, 139], [29, 135], [34, 141], [42, 136], [49, 141], [59, 138], lowerRight, lowerLeft], '#e4fff2b8');
    g.strokeStyle = '#f2fff5d9'; g.lineWidth = 1; g.beginPath();g.moveTo(23,150);g.lineTo(57,150);g.stroke();
  });
}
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

export function createSkillVFX() {
  const goldGlow = glowStamp(GOLD), aquaGlow = glowStamp(AQUA), shardArt = [iceShardStamp(0), iceShardStamp(1)], mistArt = coldMistStamp();
  let lastLayoutKey = '', spikeLayout = [];
  const stats = { draws: { slash: 0, pulse: 0, impact: 0 }, phases: {}, maxParticlesPerEvent: 12,
    cachedStamps: 5, primaryIceChunks: 14, primarySpikes: 14, groundAnchored: true, rootChips: 28, mistPuffs: 10, secondaryFragments: 12, orbitingSwords: 0, dynamicPlayerCutout: true, fullscreenFlash: false, cameraShake: false, effectVersion: 'F.2.3', lastPulseGeometry: null };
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
    const reach = e.r || 188, phase = t < .06 ? 'frost' : t < .25 ? 'erupt' : t < .7 ? 'hold' : 'sublimate';
    if (front) mark('pulse', phase);
    const layoutKey = [e.id ?? 0, e.x, e.y, reach].join('|');
    if (layoutKey !== lastLayoutKey) {
      lastLayoutKey = layoutKey;
      spikeLayout = Array.from({length:14},(_,i)=>{
        const angle = i * TAU / 14 + .09 + Math.sin(i * 4.17) * .026, q = (i * 7 % 11) / 10;
        const sy=Math.sin(angle), frontness=(sy+1)/2, radius=reach*(.49+q*.045);
        const lean=65+41*frontness+q*(18-frontness), rise=95-63*frontness+q*(15-frontness);
        return {index:i,angle,q,sy,rootX:e.x+Math.cos(angle)*radius,rootY:e.y+sy*radius*.69,
          fullX:Math.cos(angle)*lean,fullY:sy*lean*.58-rise,rise,lean,width:46+q*17,
          tipX:0,tipY:0,growth:0,height:0};
      });
    }
    const iceFade=1-ease((t-.73)/.49), frostFade=1-ease((t-.95)/.4), pop=out(t/.24);
    for(const r of spikeLayout){
      const grow=clamp((t-.04-r.q*.01)/.22);r.growth=grow*grow*(3-2*grow);r.height=r.rise*r.growth;
      r.tipX=r.rootX+r.fullX*r.growth;r.tipY=r.rootY+r.fullY*r.growth;
    }
    stats.lastPulseGeometry={id:e.id??0,age:t,phase,roots:spikeLayout};
    g.save();
    if (front && player && Number.isFinite(player.x) && Number.isFinite(player.y)) {
      g.beginPath();g.rect(-4096,-4096,8192,8192);
      g.ellipse(player.x,player.y-29,24,39,0,0,TAU);g.clip('evenodd');
    }
    if(!front){
      // The damaging impulse is still instantaneous. Growth is visual follow-through.
      g.save();g.translate(e.x,e.y);g.globalCompositeOperation='lighter';
      arc(g,reach,0,TAU,rgba(AQUA,.27*out(k)),1);
      glow(g,0,0,reach,.12*pop,true,.76);
      arc(g,reach*(.94+.07*ease(t/.18)),0,TAU,rgba(FROST_WHITE,.54*pop),5*pop+.3);
      g.scale(1,.69);arc(g,reach*.79,0,TAU,rgba(AQUA,.26*pop),1.4);
      for(let i=0;i<14;i++){
        const a=i*TAU/14+.1,ca=Math.cos(a),sa=Math.sin(a);
        g.strokeStyle=rgba(FROST_WHITE,.53*pop);g.lineWidth=1.8*pop+.4;
        g.beginPath();g.moveTo(ca*27,sa*27);g.lineTo(ca*50,sa*50);
        g.lineTo(Math.cos(a+.07)*68,Math.sin(a+.07)*68);g.lineTo(ca*reach*.56,sa*reach*.56);g.stroke();
      }
      g.restore();
      // Each contact shadow, frost crust, and pair of short buds has a fixed root.
      for(const r of spikeLayout){
        const x=r.rootX,y=r.rootY,w=r.width;
        g.save();g.fillStyle=rgba('16,59,63',.34*iceFade);
        g.beginPath();g.ellipse(x+3,y+3,w*.4,w*.13,0,0,TAU);g.fill();
        g.fillStyle=rgba('220,248,240',.31*frostFade);
        g.beginPath();g.ellipse(x,y,w*.46,w*.16,-.12,0,TAU);g.fill();
        g.strokeStyle=rgba('235,255,249',.49*frostFade);g.lineWidth=.8;
        g.beginPath();g.moveTo(x-w*.47,y+1);g.lineTo(x-5,y-3);g.lineTo(x+1,y+2);g.lineTo(x+w*.43,y-1);g.stroke();
        for(const side of [-1,1]){
          const bx=x+side*w*.34,by=y+side*2,h=5+r.q*5;
          g.fillStyle=rgba('178,228,233',.55*iceFade);g.beginPath();g.moveTo(bx-3,by);g.lineTo(bx+side*3,by-h);g.lineTo(bx+4,by+1);g.closePath();g.fill();
        }
        g.restore();
      }
    }
    // Root-to-tip affine projection includes real vertical rise as well as an
    // outward lean; its screen-perpendicular width never collapses edge-on.
    // No primary crystal translates, tumbles, or leaves the soil.
    for(const r of spikeLayout){
      if((r.sy>=0)!==front||r.growth<.003||iceFade<=0)continue;
      const axisLength=Math.hypot(r.fullX,r.fullY)||1;
      let tangentX=-r.fullY/axisLength,tangentY=r.fullX/axisLength;
      if(tangentX<0){tangentX=-tangentX;tangentY=-tangentY;}
      const width=r.width*(.24+.76*r.growth),vx=r.fullX*r.growth,vy=r.fullY*r.growth;
      g.save();g.transform(tangentX*width,tangentY*width,-vx,-vy,r.rootX,r.rootY);
      g.globalAlpha*=iceFade*.97;
      // Source y=150 is the real base edge; y=5 is the point. Padding stays below.
      g.drawImage(shardArt[r.index%2],-.5,-150/145,1,160/145);g.restore();
    }
    // Only ten low, gently flowing puffs. Their centres stay near the frozen roots.
    const mistAlpha=ease(t/.14)*(1-ease((t-.91)/.44));
    for(let i=0;i<10;i++){
      const a=i*TAU/10+.19,sy=Math.sin(a);if((sy>=0)!==front)continue;
      const q=i%4/3,rr=reach*(.43+q*.12),drift=Math.sin(t*2.1+i)*7;
      const x=e.x+Math.cos(a)*rr+drift,y=e.y+sy*rr*.69-2-Math.sin(t*1.8+i)*3;
      const w=80+q*25+ease(t/.6)*10,h=25+q*5;
      g.save();g.globalAlpha*=mistAlpha*(.6+q*.12);
      g.drawImage(mistArt,x-w/2,y-h*.7,w,h);g.restore();
    }
    if(front){
      // Late fragments come from crystal tips, not from drifting primary roots.
      for(let i=0;i<12;i++){
        const r=spikeLayout[(i*5)%14],birth=.68+r.q*.1,age=t-birth;if(age<0)continue;
        const life=out(age/Math.max(.2,duration-birth));
        const x=r.rootX+r.fullX*(.52+r.q*.32)+Math.cos(r.angle)*age*22;
        const y=r.rootY+r.fullY*(.52+r.q*.32)-age*(15+r.q*15);
        const size=(6+r.q*8)*(1-age*.25);
        g.save();g.translate(x,y);g.rotate(r.angle+age*(i%2?1.5:-1.5));g.globalAlpha*=life*.5;
        g.drawImage(shardArt[i%2],-size*.2,-size,size*.4,size);g.restore();
      }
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
    snapshot: () => ({ ...stats, draws: { ...stats.draws }, phases: { ...stats.phases }, lastPulseGeometry: stats.lastPulseGeometry ? { id:stats.lastPulseGeometry.id, age:stats.lastPulseGeometry.age, phase:stats.lastPulseGeometry.phase, roots:stats.lastPulseGeometry.roots.map(r=>({index:r.index,rootX:r.rootX,rootY:r.rootY,tipX:r.tipX,tipY:r.tipY,growth:r.growth,height:r.height,lean:r.lean})) } : null }),
    reset: () => { for (const k of Object.keys(stats.draws)) stats.draws[k] = 0; stats.phases = {}; stats.lastPulseGeometry=null;lastLayoutKey='';spikeLayout=[]; }
  };
}
