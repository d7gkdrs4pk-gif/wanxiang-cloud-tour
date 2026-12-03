import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v));
const ease = v => v * v * (3 - 2 * v);
const colors = Object.fromEntries(Object.entries({
  plum:'#3a174d', violet:'#8d4ecc', rose:'#f988c4', teal:'#14857e', opal:'#6cf3df',
  gold:'#e8ae61', pearl:'#fff5c8', white:'#fbffff'
}).map(([key, value]) => [key, new THREE.Color(value)]));

// One translucent batch for the moth's glass. All positions use the same
// battle-plane coordinates as the locked strip. Its ground border stays visible.
export function createQueenSpellArt(parent) {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(3072 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const rgba = new THREE.BufferAttribute(new Float32Array(3072 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', rgba);
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    toneMapped:false, forceSinglePass:true
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'queen_stained_glass_corona_and_refracted_lance';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  parent.add(mesh);
  const echoes = new Map();
  let cursor = 0, lastTime = -1;

  function vertex(point, color, alpha) {
    const c = colors[color];
    positions.setXYZ(cursor, ...point);
    rgba.setXYZW(cursor++, c.r, c.g, c.b, alpha);
  }
  function tri(a, b, c, color, alpha) {
    vertex(a,color,alpha); vertex(b,color,alpha); vertex(c,color,alpha);
  }
  // Tapered ribbon between two 3D points, with a width vector at each end.
  function ribbon(a, b, ax, ay, az, bx, by, bz, color, alpha) {
    const p = [a[0]-ax, a[1]-ay, a[2]-az], q = [a[0]+ax, a[1]+ay, a[2]+az];
    const r = [b[0]-bx, b[1]-by, b[2]-bz], s = [b[0]+bx, b[1]+by, b[2]+bz];
    tri(p,r,q,color,alpha); tri(q,r,s,color,alpha);
  }
  // Asymmetric lozenges read as cut crystal at portrait resolution. Shared
  // interior vertex leaves a broad jewel face, a dark bevel and a glint.
  function jewel(x,y,z,w,h,tilt,palette,alpha) {
    const tip = [x+tilt,y+h,z], base = [x-tilt*.65,y-h*.74,z];
    const left = [x-w,y+.04*h,z], right = [x+w,y-.04*h,z];
    const seam = [x-w*.14,y+.09*h,z+.048];
    tri(tip,left,seam,palette[0],alpha); tri(left,base,seam,palette[1],alpha);
    tri(base,right,seam,palette[2],alpha); tri(right,tip,seam,palette[3],alpha);
  }
  const aqua = ['pearl','teal','opal','white'];
  const lilac = ['rose','plum','violet','pearl'];
  function crown(queen, build, recoil, folded, time) {
    const x = queen.x, z = queen.y - .15;
    const tint = folded ? lilac : aqua;
    const opening = ease(clamp(build * 1.5 + .1));
    const strength = (.39 + opening * .59) * (1 - recoil * .78);
    const radius = 1.53 + opening * .38 + recoil * .53;
    // Negative space between the panes keeps the wing/body silhouette legible.
    for (let i = 0; i < 7; i++) {
      const a = (.08 + .84 * i / 6) * Math.PI;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = x + ca * radius, py = 1.41 + sa * (1.89 + recoil*.36);
      const h = (.22 + sa * .19) * (.55 + opening*.45);
      const zPane = z - sa * .24;
      jewel(px,py,zPane,.11 + sa*.12,h,ca * .26, i % 3 === 1 ? lilac : tint,strength);
      if (i === 6) continue;
      // Short arched leadwork between panes; the outline reads on pale tile.
      let last = [px,py,zPane];
      for (let j=1; j<=3; j++) {
        const t = a + .84*Math.PI/6*j/3;
        const point = [x+Math.cos(t)*radius,1.41+Math.sin(t)*(1.89+recoil*.36),z-Math.sin(t)*.24];
        ribbon(last,point,0,.053,0,0,.053,0,'plum',strength*.95);
        ribbon(last,point,0,.025,.018,0,.025,.018,'pearl',strength);
        last=point;
      }
    }
    // Two curls of light drain out of the wings into the lens on the chest.
    for (const side of [-1,1]) {
      for (let i=0; i<3; i++) {
        const t = (time*.93 + i/3) % 1;
        const travel = (1-t);
        jewel(x+side*travel*1.44,1.01+Math.sin(travel*2.26)*.88,
          z+.12+Math.cos(travel*Math.PI)*.18,.052,.115,side*travel*.085,tint,strength*Math.sin(t*Math.PI));
      }
    }
  }

  function getPath(ray) {
    const dx=ray.toX-ray.fromX, dz=ray.toY-ray.fromY;
    const len=Math.hypot(dx,dz) || 1;
    return {x:ray.fromX,z:ray.fromY,dx,dz,nx:-dz/len,nz:dx/len,len};
  }
  function at(p,t,side,height) { return [p.x+p.dx*t+p.nx*side,height,p.z+p.dz*t+p.nz*side]; }
  function lens(p, t, size, alpha, reflected) {
    const x=p.x, z=p.z;
    const tint=reflected?lilac:aqua;
    // A secondary lens is physically stationed at the reflected ray's origin.
    jewel(x,.66,z,.20*size,.51*size,0,tint,alpha);
    const sway=Math.cos(t*5.8)*.07;
    jewel(x-.20*size,.68+sway,z,.074*size,.21*size,-.07*size,tint,alpha*.88);
    jewel(x+.20*size,.68-sway,z,.074*size,.21*size,.07*size,tint,alpha*.88);
  }
  function lance(p, progress, radius, folded) {
    const fade=1-ease(progress)*.79, tint=folded?lilac:aqua;
    const foot=t=>.21+.72*(1-t)*(1-t);
    const shape=t=>Math.min(1,.52+t*6,(1-t)*7+.045);
    const stops=[[-1.18,0,'violet'],[-.73,.30,folded?'rose':'violet'],
      [-.26,.72,'pearl'],[.17,.91,'white'],[.51,.57,folded?'rose':'opal'],
      [1.05,-.16,folded?'violet':'teal']];
    // Longitudinal colour is continuous across every tessellation seam. The
    // near-white spine, tinted shoulder and ink bevel are separate in profile.
    function section(t) {
      const w=radius*shape(t);
      return stops.map(([side,rise,ink])=>[at(p,t,side*w,foot(t)+rise*w),ink]);
    }
    let before=section(0);
    for(let j=1;j<=8;j++) {
      const after=section(j/8);
      for(let k=0;k<stops.length-1;k++) {
        const [a,ai]=before[k], [b,bi]=before[k+1], [c,ci]=after[k], [d,di]=after[k+1];
        vertex(a,ai,fade); vertex(c,ci,fade); vertex(b,bi,fade);
        vertex(b,bi,fade); vertex(c,ci,fade); vertex(d,di,fade);
      }
      before=after;
    }
    // Chromatic refraction peels briefly away from the main spine and rejoins
    // it at the far end, keeping the visible width within the locked ground lane.
    for(const side of [-1,1]) {
      let last=at(p,0,0,foot(0));
      for(let j=1;j<=12;j++) {
        const t=j/12, arch=Math.sin(t*Math.PI);
        const bend=arch*(side*.62+Math.sin(t*TAU+progress*1.6)*.34);
        const rise=arch*(side>0?.78:.42)*(1-progress*.82);
        const point=at(p,t,bend*radius,foot(t)+rise);
        const thick=.044*(.3+arch*.7)*fade;
        ribbon(last,point,0,thick,0,0,thick,0,side>0?'pearl':folded?'rose':'opal',fade*(side>0?.94:.85));
        last=point;
      }
    }
    const t=clamp(progress*1.44), focus=at(p,t,0,foot(t));
    jewel(...focus,.18,.49*(1-progress*.66),0,tint,fade);
    // A four-point flash at the lens is exclusive to the damaging frame.
    // Its upper and side rays have different lengths so the silhouette reads
    // even when the ground beam happens to run horizontally on screen.
    const source=at(p,0,0,foot(0)+.16);
    const [x,y,z]=source, burst=1-ease(progress);
    if(burst>.03) {
      const peak=(.56+.55*burst), width=(.48+.68*burst);
      tri([x-.12,y,z],[x+.12,y,z],[x+.06,y+peak,z],'pearl',burst);
      tri([x-.10,y,z],[x+.10,y,z],[x-.05,y-peak*.59,z],'opal',burst);
      tri([x,y+.09,z],[x,y-.09,z],[x-width,y+.19,z],'white',burst);
      tri([x,y+.12,z],[x,y-.12,z],[x+width*.78,y-.12,z],'pearl',burst);
      jewel(x,y,z+.025,.14,.31,0,tint,burst);
    }
  }
  function splinters(record, t) {
    const p=record.path, tint=record.folded?lilac:aqua;
    const fade=1-ease(t);
    for(let i=0; i<13; i++) {
      const along=((i*7)%13+.6)/13;
      const side=(i%2 ? -1 : 1)*(.035+(i%3)*.096)*t;
      const lift=.15+Math.sin(t*Math.PI)*(.19+(i%4)*.09);
      const point=at(p,along,side,lift);
      jewel(...point,.035+(i%3)*.018,.08+(i%4)*.019,side*.24,tint,fade*.85);
    }
  }
  function update(rays, queen, time) {
    cursor=0;
    if (!queen || time < lastTime) echoes.clear();
    lastTime=time;
    let focus=null, build=-1, recoil=0;
    for(const ray of rays) {
      if (!queen || ray.ownerId !== queen.id) continue;
      const progress=clamp(1-ray.remaining/ray.duration), firing=ray.phase==='flash';
      const p=getPath(ray);
      const reflected = ray.relocked || Math.hypot(p.x-queen.x,p.z-queen.y)>1.65;
      if(!firing || !focus) {
        if(progress>=build || focus===null || focus.phase==='flash') {
          focus=ray; build=progress; recoil=firing?progress:0;
        }
      }
      lens(p,time,firing?1.35-.31*progress:.56+.47*ease(progress),firing?.98: .49+.47*progress,reflected);
      if(firing) {
        lance(p,progress,ray.radius,reflected);
        if(!echoes.has(ray.id)) echoes.set(ray.id,{path:p,folded:reflected,at:time+ray.remaining});
      }
    }
    if(focus) crown(queen,focus.phase==='flash'?1:build,recoil,Boolean(focus.relocked),time);
    for(const [id,record] of echoes) {
      const t=(time-record.at)/.46;
      if(t>=1) echoes.delete(id);
      else if(t>=0) splinters(record,t);
    }
    geometry.setDrawRange(0,cursor);
    mesh.visible=cursor>0;
    if(cursor) {
      positions.clearUpdateRanges();positions.addUpdateRange(0,cursor*3);
      rgba.clearUpdateRanges();rgba.addUpdateRange(0,cursor*4);
      positions.needsUpdate=rgba.needsUpdate=true;
    }
  }
  function dispose() { mesh.removeFromParent(); geometry.dispose(); material.dispose(); echoes.clear(); }
  return { update, dispose };
}
