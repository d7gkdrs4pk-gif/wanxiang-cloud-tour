import * as THREE from 'three';

const TAU = Math.PI * 2;
const palette = Object.fromEntries(Object.entries({
  copper:'#987649', butter:'#fff0a9', brass:'#edc473', teal:'#2c9eab',
  spark:'#e3fff6', violet:'#605882', turquoise:'#76eddb',
}).map(([key, color]) => [key, new THREE.Color(color)]));

// One streamed mesh draws the short-lived traces and a worn bell ward.
// Ground marks use the same trail endpoints as the battle's damage checks.
export function createFieldRelicArt(scene,toWorld) {
  const capacity = 4096;
  const positions = new Float32Array(capacity*3), colors = new Float32Array(capacity*4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,4).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name = '遗物 · 铃盾与余电';
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const right = toWorld(1,0,0).sub(toWorld(0,0,0)).normalize();
  const front = toWorld(0,1,0).sub(toWorld(0,0,0)).normalize();
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),front));
  scene.add(mesh);
  let n = 0, block = null;

  function vertex(x,h,y,color,a) {
    positions[n*3] = x; positions[n*3+1] = h; positions[n*3+2] = y;
    colors[n*4] = color.r; colors[n*4+1] = color.g; colors[n*4+2] = color.b; colors[n*4+3] = a;
    n++;
  }

  function strip(x,h,y,toX,toH,toY,width,color,opacity) {
    const dx = toX-x, dy = toY-y, length = Math.hypot(dx,dy);
    if (length < .001 || n+6 > capacity) return;
    const sx = -dy*width/length, sy = dx*width/length;
    vertex(x+sx,h,y+sy,color,opacity); vertex(x-sx,h,y-sy,color,opacity); vertex(toX-sx,toH,toY-sy,color,opacity);
    vertex(x+sx,h,y+sy,color,opacity); vertex(toX-sx,toH,toY-sy,color,opacity); vertex(toX+sx,toH,toY+sy,color,opacity);
  }

  function ring(x,y,r,h,tilt,a,span,width,color,alpha,steps) {
    let oldX = x+r*Math.cos(a), oldY = y+r*Math.sin(a), oldH = h+.45*tilt*Math.sin(a);
    for (let i=1;i<=steps;i++) {
      const angle = a+span*i/steps, xx = x+r*Math.cos(angle), yy = y+r*Math.sin(angle);
      const hh = h+.45*tilt*Math.sin(angle);
      strip(oldX,oldH,oldY,xx,hh,yy,width,color,alpha);
      oldX = xx; oldY = yy; oldH = hh;
    }
  }

  function shield(p,now) {
    const bob = .035*Math.sin(4*now), phi = now*.95;
    // The shield's glancing edge stays readable around both the brim and boots.
    // Its plane follows the game's fixed camera, while the orbit curls around the body.
    const point = (angle,r,color,a) => {
      const vertical = Math.sin(angle)*r*1.04;
      vertex(p.x+Math.cos(angle)*r*.89,1.03+bob+vertical*.78,p.y+.08-vertical*.625,color,a);
    };
    for (let i=0;i<36;i++) {
      const a = i*TAU/36, b = (i+1)*TAU/36;
      const light = Math.max(0,Math.cos(a-2.35)), accent = .60+.28*light;
      point(a,.76,palette.turquoise,.028); point(a,1,palette.teal,.26); point(b,1,palette.teal,.26);
      point(a,.76,palette.turquoise,.028); point(b,1,palette.teal,.26); point(b,.76,palette.turquoise,.028);
      const stroke = i>8 && i<17 || i>21 && i<26 ? palette.butter : palette.turquoise;
      point(a,.966,stroke,accent); point(a,1.014,stroke,accent); point(b,1.014,stroke,accent);
      point(a,.966,stroke,accent); point(b,1.014,stroke,accent); point(b,.966,stroke,accent);
    }
    for (let k=0;k<4;k++) {
      const a = phi+k*TAU/4, radius = .60;
      ring(p.x,p.y,radius,.69+bob,.66,a,1.13,.045,palette.teal,.92,7);
      ring(p.x,p.y,radius,.725+bob,.66,a+.055,.98,.024,palette.butter,.98,6);
      const x = p.x+Math.cos(a)*radius, y = p.y+Math.sin(a)*radius, h = .71+bob+.30*Math.sin(a);
      const tx = -.08*Math.sin(a), ty = .08*Math.cos(a);
      vertex(x-tx,h,y-ty,palette.copper,1); vertex(x,h+.105,y,palette.butter,1); vertex(x+tx,h,y+ty,palette.brass,1);
      vertex(x-tx,h,y-ty,palette.copper,1); vertex(x+tx,h,y+ty,palette.brass,1); vertex(x,h-.11,y,palette.brass,1);
    }
  }

  function wire(segment,now) {
    const {x,y,x2,y2} = segment;
    const dx = x2-x, dy = y2-y, len = Math.hypot(dx,dy);
    if (len < .005) return;
    const nx = -dy/len, ny = dx/len;
    const alpha = Math.min(1,Math.max(0,(segment.expiresAt-now)*2.15));
    const flip = Math.sin(segment.id*2.121+Math.floor(now*8)*1.27) > 0 ? 1 : -1;
    const bendX = x+.48*dx+.105*nx*flip, bendY = y+.48*dy+.105*ny*flip;
    strip(x,.073,y,x2,.073,y2,.11,palette.violet,alpha*.68);
    for (const [w,h,color] of [[.069,.086,palette.teal],[.03,.098,palette.spark]]) {
      strip(x,h,y,bendX,h+.032,bendY,w,color,alpha);
      strip(bendX,h+.032,bendY,x2,h,y2,w,color,alpha);
    }
    if (segment.id%3 === 0) {
      const tipX = bendX+dx*.17+nx*.13*flip, tipY = bendY+dy*.17+ny*.13*flip;
      strip(bendX,.14,bendY,tipX,.22,tipY,.023,palette.butter,alpha);
    }
  }

  function sparks(hit,now) {
    const age = Math.max(0,now-hit.time);
    if (age > .24) return;
    for (let i=0;i<4;i++) {
      const a = hit.enemyId*.8+i*TAU/4, dx = Math.cos(a), dy = Math.sin(a), r = .14+age*1.4;
      strip(hit.x+r*dx,.27+age,hit.y+r*dy,hit.x+(r+.13)*dx,.42+age,hit.y+(r+.13)*dy,
        .028,palette.spark,1-age/.24);
    }
  }

  function reset() { n = 0; block = null; mesh.visible = false; geometry.setDrawRange(0,0); }
  function update(s,events) {
    const relic = s.fieldRelic, now = s.time;
    n = 0;
    if (relic?.charged) shield(s.player,now);
    for (const hit of events) if (hit.type === 'fieldBellBlock') block = hit;
    if (block) {
      const t = (now-block.time)/.57;
      if (t >= 1 || t < 0) block = null;
      else for (let i=0;i<6;i++) {
        const r = .42+1.82*t, a = i*TAU/6+.1*t;
        ring(block.x,block.y,r,.14+.15*(1-t),0,a,.83,.045,palette.butter,(1-t)*.96,7);
        ring(block.x,block.y,r+.06,.10,0,a,.70,.04,palette.teal,(1-t)*.84,6);
      }
    }
    if (relic?.id === 'fuse-shoes') {
      for (const segment of relic.segments) wire(segment,now);
      for (const hit of s.events) if (hit.type === 'fieldWireHit') sparks(hit,now);
    }
    mesh.visible = n > 0;
    geometry.setDrawRange(0,n);
    if (n) for (const key of ['position','color']) {
      const attr = geometry.attributes[key];
      attr.clearUpdateRanges(); attr.addUpdateRange(0,n*attr.itemSize); attr.needsUpdate = true;
    }
  }
  function dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); }
  return {reset,update,dispose,visible:()=>mesh.visible};
}
