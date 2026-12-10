import * as THREE from 'three';
import {RIGHT, DOWN} from './world.js';
import {iceSwordContactHeight} from './ice-sword-flight.js?v=g21';

const ATLAS = new URL('./assets/ice-sword-impacts.webp?v=g21', import.meta.url).href;
const LIMIT = 18;
const QUADS_PER_HIT = 12;
const ICE_TICK = .22;
const ICE_SPLINTER = .42;
const THAW = .46;
const clamp = value => Math.min(1, Math.max(0, value));
const easeOut = value => 1 - (1 - clamp(value)) ** 3;
const faceUp = new THREE.Vector3(-DOWN.x * .624695, .780869, -DOWN.z * .624695);
const atlasFrames = {
  chip:0, rightCrystals:1, leftCrystals:2, fireGround:4, crack:5, glint:6,
};

// Each effect starts at an observed collision. The screen-facing crystal and
// ground-facing frost share a contact point, with their depth tested separately.
export function createIceSwordImpact({scene,toWorld}) {
  const maxQuads = LIMIT * QUADS_PER_HIT;
  const geometry = new THREE.BufferGeometry();
  function attribute(name, components) {
    const attr = new THREE.Float32BufferAttribute(maxQuads * 4 * components, components);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attr);
    return attr;
  }
  const position = attribute('position',3), uv = attribute('uv',2), color = attribute('color',4);
  const index = new Uint16Array(maxQuads * 6);
  for (let i=0; i<maxQuads; i++) {
    const j = i * 4;
    index.set([j,j+1,j+2,j,j+2,j+3], i * 6);
  }
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.setDrawRange(0,0);
  const material = new THREE.MeshBasicMaterial({
    transparent:true, vertexColors:true, depthTest:true, depthWrite:false,
    side:THREE.DoubleSide, toneMapped:false, fog:false,
  });
  material.forceSinglePass = true;
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name = 'grimoire-ice-sword-impact';
  mesh.frustumCulled = false;
  mesh.renderOrder = 19;
  mesh.visible = false;
  scene.add(mesh);
  let loaded = false, disposed = false;
  const ready = new THREE.TextureLoader().loadAsync(ATLAS).then(texture => {
    if (disposed) { texture.dispose(); return false; }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    material.map = texture;
    material.needsUpdate = true;
    loaded = true;
    return true;
  }).catch(() => false);

  const contact = new THREE.Vector3();
  const slots = Array.from({length:LIMIT}, () => ({live:false}));
  let lastEvent = 0, count = 0, quads = 0, peak = 0;
  let iceHits = 0, rankTwoHits = 0, fireHits = 0, evictions = 0, lastImpact = null;

  // Local corners have a freely placeable pivot. In particular the crystals'
  // painted roots and the fire's first curl stay still as their tips emerge.
  function stamp(frame,x,y,height,width,length,angle,opacity,{floor=false,pivotX=.5,pivotY=.05,mirror=false}={}) {
    if (quads>=maxQuads || opacity<.01) return;
    toWorld(x,y,height,contact);
    const c = Math.cos(angle), s = Math.sin(angle);
    const vAxis = floor ? DOWN : faceUp;
    const col = frame % 4, row = Math.floor(frame/4);
    for (let j=0; j<4; j++) {
      const a = +(j===1 || j===2), b = +(j>=2);
      const across = (a-pivotX)*width, up = (b-pivotY)*length;
      const dx = c*across + s*up, dy = c*up - s*across;
      const i = 4*quads+j;
      position.setXYZ(i,contact.x+RIGHT.x*dx+vAxis.x*dy,contact.y+vAxis.y*dy,contact.z+RIGHT.z*dx+vAxis.z*dy);
      uv.setXY(i,(col+(mirror?1-a:a))/4,1-(row+1-b)/2);
      color.setXYZW(i,1,1,1,opacity);
    }
    quads++;
  }

  // Bend the authored tongue along a cubic arc in the camera plane. Its base
  // stays at the sword, the belly sweeps sideways clear of damage numbers,
  // then the tip curls back. Sampling the original plume keeps its dark gaps.
  function flameHook(hit,t,age,side,alpha) {
    const steps = 6;
    if (quads+steps>maxQuads || alpha<.01) return;
    const emerge = .18+.82*easeOut(age/.115);
    const reach = emerge*(1-.28*easeOut((t-.59)/.41));
    const lift = emerge*(.93+.12*Math.sin(Math.PI*t));
    toWorld(hit.x,hit.y,hit.height,contact);
    for (let row=0; row<steps; row++) {
      for (let j=0; j<4; j++) {
        const a=+(j===1 || j===2), u=(row + +(j>=2))/steps, v=1-u;
        const x = 3*v*v*u*1.58 + 3*v*u*u*2.34 + u*u*u*1.18;
        const y = 3*v*v*u*(-.24) + 3*v*u*u*.59 + u*u*u*1.5;
        const dx = (3*v*v*1.58 + 6*v*u*.76 - 3*u*u*1.16)*reach;
        const dy = (3*v*v*(-.24) + 6*v*u*.83 + 3*u*u*.91)*lift;
        const across = (a-.5)*(.84+.35*emerge)/Math.hypot(dx,dy);
        const lx = side*(x*reach+dy*across), ly = y*lift-dx*across;
        const i=quads*4+j;
        position.setXYZ(i,contact.x+RIGHT.x*lx+faceUp.x*ly,
          contact.y+faceUp.y*ly,contact.z+RIGHT.z*lx+faceUp.z*ly);
        uv.setXY(i,(3+a)/4,.5+u*.5);
        color.setXYZW(i,1.16,1.10,1,alpha);
      }
      quads++;
    }
  }

  function addHit(s,e) {
    if (!Number.isFinite(e.impactX) || !Number.isFinite(e.impactY)) return;
    const rank = e.iceRank;
    iceHits++;
    if (rank>=2) rankTwoHits++;
    let slot = slots.find(item=>!item.live);
    if (!slot) {
      slot = slots.reduce((oldest,item)=>item.time<oldest.time?item:oldest);
      evictions++;
    }
    const enemy = s.enemies?.find(target=>target.id===e.enemyId);
    const h = iceSwordContactHeight(enemy,e.elite);
    // Face out along the approach. The rear-right crystal already leans right
    // in the art, so the remaining tilt is small and retains its cut facets.
    Object.assign(slot,{live:true,id:e.projectileId,enemyId:e.enemyId,time:e.time,rank,
      x:e.impactX,y:e.impactY,height:h,dx:e.dirX||0,dy:e.dirY||0,
      fire:false,life:rank>=2?ICE_SPLINTER:ICE_TICK});
    lastImpact = slot;
  }
  function ignite(e) {
    // An ice sword can also explode on a wall. Only an actual sword–enemy
    // collision can decorate that enemy with the joined ice-and-fire motif.
    const slot = slots.find(item=>item.live && item.id===e.sourceId && !item.fire);
    if (!slot) return;
    slot.fire = true;
    slot.fireX = e.x;
    slot.fireY = e.y;
    slot.radius = e.r;
    slot.life = THAW;
    fireHits++;
  }

  function paint(hit,age) {
    const t=clamp(age/hit.life), fade=1-clamp((t-.45)/.55)**1.15;
    const reach = easeOut(age/.085), side = hit.dx<0 ? -1 : 1;
    const x=hit.x, y=hit.y, height=hit.height;
    const strong = hit.rank>=2;
    if (strong || hit.fire) {
      const length = (hit.fire ? .95 : 1.42)*(.48+.52*reach);
      stamp(atlasFrames.crack,x,y,.037+((hit.id%4)*.001),1.35*reach,1.16*reach,
        Math.atan2(hit.dx,hit.dy)-side*.6,fade*.75,{floor:true,pivotY:.32});
      stamp(side>0?atlasFrames.rightCrystals:atlasFrames.leftCrystals,x,y,height-.08,
        length*1.03,length,side*(.12+.09*reach),fade,{pivotX:side>0?.28:.72,pivotY:.08});
    } else {
      stamp(atlasFrames.chip,x,y,height,.43+.32*reach,.44+.34*reach,
        side*.29,fade,{mirror:side<0,pivotX:side>0?.22:.78});
    }
    if (hit.fire) {
      const lift = easeOut(age/.14);
      // The ground lick marks the actual explosion centre/radius. The upright
      // flame starts on the sword's contact point and bends in its direction.
      const radius = hit.radius*(.42+.48*lift);
      stamp(atlasFrames.fireGround,hit.fireX,hit.fireY,.045,radius*2,radius*1.9,
        side*(.32+1.2*t),fade*.86,{floor:true,pivotY:.44,mirror:side<0});
      flameHook(hit,t,age,side,fade);
    }
    if (strong) {
      // Two detached splinters, each with its own ballistic arc; no emitters.
      const travel = easeOut(t);
      for (let j=0; j<2; j++) {
        const k = j ? -1 : 1, distance = (j?.67:.94)*travel;
        stamp(atlasFrames.chip,x+side*k*distance,y+hit.dy*.22*travel,
          height+.13+(.5+j*.15)*Math.sin(Math.PI*t),
          .18+j*.04,.35+j*.04,side*k*(.23+t*1.5),fade*.95,
          {mirror:k<0,pivotY:.5});
      }
    }
    const flash = 1-clamp(age/(hit.fire?.18:strong?.135:.09));
    const r = (strong?.78:.64)*(.62+.38*reach);
    stamp(atlasFrames.glint,x,y,height+.04,r,r,side*(.36+.4*t),flash,{pivotY:.5});
  }

  function update(s,events=[]) {
    if (disposed || !loaded) return;
    const now = s.time;
    for (const hit of slots) if (hit.live && now-hit.time>=hit.life) hit.live=false;
    for (const e of events) {
      if (e.id<=lastEvent) continue;
      lastEvent=e.id;
      if (e.carrier!=='ice') continue;
      if (e.type==='spellHit' && e.source==='sword' && e.iceRank>0 && e.projectileId!=null) addHit(s,e);
      else if (e.type==='fireBurst') ignite(e);
    }
    count=quads=0;
    for (const hit of slots) {
      if (!hit.live) continue;
      const age=Math.max(0,now-hit.time);
      if (age>=hit.life) { hit.live=false; continue; }
      count++;
      paint(hit,age);
    }
    peak=Math.max(peak,count);
    geometry.setDrawRange(0,quads*6);
    mesh.visible=quads>0;
    if (quads) for (const attr of [position,uv,color]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,quads*4*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  function reset() {
    for (const slot of slots) slot.live=false;
    lastEvent=count=quads=peak=iceHits=rankTwoHits=fireHits=evictions=0;
    lastImpact=null;
    mesh.visible=false;
    geometry.setDrawRange(0,0);
  }
  function snapshot() {
    return {loaded,active:count,peak,capacity:LIMIT,quads,drawCalls:quads?1:0,
      iceHits,rankTwoHits,fireHits,evictions,
      lastImpact:lastImpact&&{projectileId:lastImpact.id,enemyId:lastImpact.enemyId,
        x:lastImpact.x,y:lastImpact.y,height:lastImpact.height,rank:lastImpact.rank,fire:lastImpact.fire,time:lastImpact.time}};
  }
  function dispose() {
    disposed=true;
    loaded=false;
    reset();
    mesh.removeFromParent();
    material.map?.dispose();
    material.dispose();
    geometry.dispose();
  }
  return {ready,loaded:()=>loaded,update,reset,snapshot,dispose};
}
