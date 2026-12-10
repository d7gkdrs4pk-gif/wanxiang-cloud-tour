import * as THREE from 'three';

const TAU = 2 * Math.PI;
const clamp = value => Math.min(1, Math.max(0, value));
const lerp = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
const palette = new Map();
function color(hex) {
  if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex));
  return palette.get(hex);
}

// Build the bevels and internal reflections just once. The lock and the shell
// each share one indexed-by-instance mesh across player, fork and mirror casts.
function facetedGeometry(build) {
  const positions = [], colors = [];
  function triangle(a, b, c, hex) {
    const tint = color(hex);
    for (const p of [a, b, c]) {
      positions.push(...p);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  build(triangle);
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  result.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return result;
}

const clearIce = ['#265981', '#338eac', '#74cee3', '#c9f9ff', '#a1e9f6', '#50adc9'];
const violetGlass = ['#202755', '#3e418d', '#816dd9', '#e2cbff', '#a8b5ff', '#5c77c9'];
function crystal(tri, x, y, z, radius, height, tiltX, tiltZ, rotation, glass) {
  const foot = [], shoulder = [];
  const tip = [x + tiltX, y + height, z + tiltZ];
  for (let i = 0; i < 6; i++) {
    const a = rotation + i * TAU / 6, u = Math.cos(a) * radius, v = Math.sin(a) * radius;
    foot.push([x + u * .76, y, z + v * .76]);
    shoulder.push([x + tiltX * .50 + u, y + height * (.55 + .06 * Math.sin(a + 1)),
      z + tiltZ * .50 + v]);
  }
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    const face = Math.floor(((rotation + (i + .5) * TAU / 6) % TAU + TAU) % TAU / TAU * 6);
    const light = glass[face], deep = glass[Math.max(0, face - 2)];
    tri(foot[i], foot[j], shoulder[j], deep);
    tri(foot[i], shoulder[j], shoulder[i], light);
    tri(shoulder[i], shoulder[j], tip, glass[Math.min(5, face + 1)]);
    if (i % 2 === 0) {
      // A narrow silver plane inside the face catches even at a 390px viewport.
      const p = lerp(shoulder[i], shoulder[j], .18), q = lerp(shoulder[i], shoulder[j], .30);
      const end = lerp(tip, shoulder[i], .20);
      const a = rotation + (i + .5) * TAU / 6;
      for (const v of [p,q,end]) { v[0] += Math.cos(a) * .008; v[2] += Math.sin(a) * .008; }
      tri(p, q, end, glass === clearIce ? '#ecfdff' : '#f0e5ff');
    }
  }
}
function lockGeometry() {
  return facetedGeometry(tri => {
    // A broken transverse ridge. The tinted undersides, gaps, and alternating
    // lengths preserve the frozen enemy's silhouette within the barricade.
    crystal(tri,-.69,.02, .04,.17,.61,-.19, .03, .26,clearIce);
    crystal(tri,-.38,.02,-.12,.21,1.14,-.27,-.08, .64,clearIce);
    crystal(tri,-.06,.03, .22,.13,.54,-.07, .09, .25,clearIce);
    crystal(tri, .04,.02,-.23,.22,1.33, .09,-.05, .20,clearIce);
    crystal(tri, .35,.02, .00,.19,.85, .22, .13, .51,clearIce);
    crystal(tri, .64,.02,-.15,.16,.57, .23,-.02, .19,clearIce);
    crystal(tri, .49,.02, .26,.11,.36, .14, .10, .23,clearIce);
    crystal(tri,-.57,.02, .25,.10,.30,-.12, .09, .51,clearIce);
  });
}
function shellGeometry() {
  return facetedGeometry(tri => {
    // A split geode: a dark electric seed and seven scooped, separately
    // bevelled plates. The openings expose the pulsing light between them.
    crystal(tri,0,.12,0,.28,.73,-.035,.02,.22,violetGlass);
    for (let i = 0; i < 7; i++) {
      const a = TAU * i / 7;
      const rim = .57 + .09 * Math.sin(2 * a);
      const top = .87 + .13 * Math.cos(3 * a);
      const radial = (angle, r, h) => [Math.cos(angle)*r, h, Math.sin(angle)*r];
      const b0=radial(a-.31,.23,.035), b1=radial(a+.31,.23,.035);
      const m0=radial(a-.32,rim,.39), m1=radial(a+.32,rim,.45);
      const t0=radial(a-.24,.45,top*.82), t1=radial(a+.23,.43,top);
      const inside=radial(a,.32,.48), lip=radial(a+.18,.37,top-.035);
      tri(b0,b1,m1,'#344577'); tri(b0,m1,m0,'#456791');
      tri(m0,m1,t1,i%3===0?'#6e85ce':'#4c84ae');
      tri(m0,t1,t0,i%2===0?'#85c8e7':'#95bdf3');
      tri(t0,t1,lip,'#e6faff'); tri(t0,lip,inside,'#5a56a4');
      tri(t1,m1,lip,'#adc7ed'); tri(m0,t0,inside,'#8b87cb');
    }
  });
}

// Transient pieces use a single alpha batch. Positions are in the simulation
// ground plane, with +z towards the bottom of the screen.
export function lightBatch(group, {capacity = 12288, name = 'Ice fractures and targeted discharge'} = {}) {
  // Four shells, six locks, and up to four simultaneous eight-target burst paths.
  const positions=new Float32Array(capacity*3), colors=new Float32Array(capacity*4);
  const geometry=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage);
  const rgba=new THREE.BufferAttribute(colors,4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',pos); geometry.setAttribute('color',rgba);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});
  const mesh=new THREE.Mesh(geometry,material); mesh.name=name;
  mesh.frustumCulled=false; mesh.renderOrder=10; mesh.visible=false; group.add(mesh);
  let used=0, skipped=0;
  function vertex(v,tint,alpha) {
    let j=used*3; positions[j]=v[0]; positions[j+1]=v[1]; positions[j+2]=v[2];
    j=used*4; colors[j]=tint.r; colors[j+1]=tint.g; colors[j+2]=tint.b; colors[j+3]=alpha;
    used++;
  }
  function tri(a,b,c,hex,alpha,alphaB=alpha,alphaC=alpha) {
    if (Math.max(alpha,alphaB,alphaC)<=.005) return;
    if (used+3>capacity) { skipped++;return; }
    const tint=color(hex);
    vertex(a,tint,alpha);vertex(b,tint,alphaB);vertex(c,tint,alphaC);
  }
  function strip(a,b,w0,w1,hex,alpha) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    // (delta cross camera direction) keeps the width readable at any azimuth.
    let nx=dy*.781-dz*.625, ny=-dx*.781, nz=dx*.625;
    const length=Math.hypot(nx,ny,nz);
    if(length<.0001)return;
    nx/=length;ny/=length;nz/=length;
    const a0=[a[0]-nx*w0,a[1]-ny*w0,a[2]-nz*w0],a1=[a[0]+nx*w0,a[1]+ny*w0,a[2]+nz*w0];
    const b0=[b[0]-nx*w1,b[1]-ny*w1,b[2]-nz*w1],b1=[b[0]+nx*w1,b[1]+ny*w1,b[2]+nz*w1];
    tri(a0,a1,b1,hex,alpha);tri(a0,b1,b0,hex,alpha);
  }
  function finish() {
    geometry.setDrawRange(0,used);mesh.visible=used>0;
    if(used)for(const attr of [pos,rgba]) {
      attr.clearUpdateRanges();attr.addUpdateRange(0,used*attr.itemSize);attr.needsUpdate=true;
    }
  }
  return {tri,strip,finish,begin(){used=skipped=0;},usage(){return {used,skipped};},
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
// Soft contact shadow follows the garden key light, offset towards screen-right.
function grounded(fx,x,z,width,depth,yaw,opacity) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const center=[x+.10,.038,z+.13], segments=12;
  let previous;
  for(let i=0;i<=segments;i++) {
    const a=TAU*i/segments, u=width*Math.cos(a),v=depth*Math.sin(a);
    const edge=[center[0]+c*u+s*v,center[1],center[2]-s*u+c*v];
    if(previous)fx.tri(center,previous,edge,'#2d4a60',opacity,0,0);
    previous=edge;
  }
}
function glint(fx,x,y,z,r,alpha,hex='#f1faff') {
  const h=[x,y+r*.78,z-r*.62],l=[x-r*.22,y,z],b=[x,y-r*.78,z+r*.62],w=[x+r*.22,y,z];
  fx.tri(l,h,w,hex,alpha);fx.tri(l,w,b,hex,alpha);
  fx.strip([x-r*.67,y,z],[x+r*.67,y,z],r*.08,r*.045,hex,alpha);
}
function arc(fx,x,z,r,start,span,width,hex,alpha,seed) {
  let last;
  for(let k=0;k<=8;k++) {
    const a=start+span*k/8,rad=r*(1+.045*Math.sin(k*2.7+seed));
    const point=[x+rad*Math.cos(a),.064,z+rad*Math.sin(a)];
    if(last)fx.strip(last,point,width*(1-(k-1)/9),width*(1-k/9),hex,alpha);
    last=point;
  }
}
function drawBurst(fx,event,age) {
  const {x,y:z,targets}=event;
  const t=clamp(age/.52),fade=1-t;
  for(let i=0;i<4;i++) {
    arc(fx,x,z,(.34+Math.sqrt(t)*.66)*event.r,i*TAU/4+.18,1.13,.065,'#8f78e9',fade*.84,event.id+i);
  }
  for(let i=0;i<7;i++) {
    const a=event.id*.31+TAU*i/7,r=(.20+Math.sin(Math.PI*.58*t)*.85)*(i%2?.82:1.12);
    const h=.50+Math.sin(Math.PI*t)*(.50+i%3*.15)-t*.36,s=.115*(1-t);
    const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
    fx.tri([px-s,h,pz],[px+s,h+.05,pz],[px+Math.cos(a)*s*2,h+.31*fade,pz+Math.sin(a)*s*2],'#c3e3fc',fade);
  }
  if(t<.75)glint(fx,x,.57,z,.61*Math.pow(fade,2),fade);
  if(age>.32)return;
  for(let i=0;i<targets.length;i++) {
    const target=targets[i],dx=target.x-x,dz=target.y-z,len=Math.hypot(dx,dz)||1;
    const flash=1-age/.32;
    let last=[x,.44,z];
    for(let j=1;j<=7;j++) {
      const k=j/7, envelope=Math.sin(Math.PI*k), key=event.id*.83+i*4.2+j*3.1+Math.floor(age*16)*.72;
      const offset=Math.sin(key*2.79)*.15*envelope;
      const p=[x+dx*k-dz/len*offset,.44+.31*envelope+.13*Math.sin(key)*envelope,z+dz*k+dx/len*offset];
      fx.strip(last,p,.10*flash,.074*flash,'#755ce2',.76*flash);
      fx.strip(last,p,.038,.022,'#d5faff',flash);
      if(j===4)fx.strip(p,[p[0]-dz/len*.24,.17,p[2]+dx/len*.24],.022,.004,'#b5cef9',flash);
      last=p;
    }
    glint(fx,last[0],last[1],last[2],.22*flash,flash);
  }
}

export function createStormglassArt({scene,toWorld}) {
  const group=new THREE.Group(); group.name='Frost circuit';
  const origin=toWorld(0,0,0),axis=toWorld(1,0,0).sub(origin);
  group.position.copy(origin);group.rotation.y=Math.atan2(-axis.z,axis.x);scene.add(group);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  function models(geometry,capacity,name) {
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);
    mesh.name=name; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.count=0;mesh.visible=false; group.add(mesh);return mesh;
  }
  const locks=models(lockGeometry(),6,'Glacial transverse ridge');
  const shells=models(shellGeometry(),4,'Split storm geode');
  const fx=lightBatch(group), pose=new THREE.Object3D(),bursts=[];
  let runId, stats={};
  function add(mesh,x,z,yaw,sx,sy) {
    if(mesh.count>=mesh.instanceMatrix.count)return;
    pose.position.set(x,.012,z);pose.rotation.set(0,yaw,0);pose.scale.set(sx,sy,sx);
    pose.updateMatrix();mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  function reset() {
    locks.count=shells.count=0;locks.visible=shells.visible=false;bursts.length=0;
    fx.begin();fx.finish();
    stats={locks:0,shells:0,bursts:0,arcs:0,triangles:0,drawCalls:0,dropped:0};
  }
  reset();
  function update(s,events,nextRun) {
    if(runId!==nextRun){reset();runId=nextRun;}
    const field=s.frostCircuit, now=s.time;
    if (!field?.locks?.length && !field?.shells?.length && !bursts.length && !stats.drawCalls &&
        !events.some(event => event.type === 'frostShellBurst')) return;
    locks.count=shells.count=0; fx.begin();
    for (const e of events) if(e.type==='frostShellBurst' && !bursts.some(live=>live.id===e.id)) bursts.push(e);
    for(let i=bursts.length-1;i>=0;i--)if(now-bursts[i].time>=.52)bursts.splice(i,1);
    for(const lock of field?.locks??[]) {
      const age=now-lock.plantedAt, growth=1-(1-clamp(age/.16))**3;
      const release=clamp((lock.expiresAt-now)/.25);
      const scale=Math.max(.04,growth*release);
      const yaw=Math.atan2(lock.dx,lock.dy);
      add(locks,lock.x,lock.y,yaw,lock.r/.82,scale);
      grounded(fx,lock.x,lock.y,lock.r*1.36,.46,yaw,.48*scale);
      if(age<.38) {
        glint(fx,lock.x,.55+growth*.65,lock.y,.32*(1-age/.38),.8);
        for(let j=0;j<3;j++)arc(fx,lock.x,lock.y,.34+growth*.72,j*TAU/3,1.3,.038,'#65c4de',.78*(1-age/.38),j);
      }
    }
    for(const shell of field?.shells??[]) {
      const age=now-shell.plantedAt, growth=1-(1-clamp(age/.16))**3, charged=now>=shell.armedAt;
      const fade=clamp((shell.expiresAt-now)/.25),scale=Math.max(.04,Math.min(growth,fade));
      add(shells,shell.x,shell.y,shell.id*.72,.87+.13*scale,scale);
      grounded(fx,shell.x,shell.y,.70,.61,0,.48*scale);
      const pulse=.66+.34*Math.sin(age*(charged?10:5));
      glint(fx,shell.x,scale*.87,shell.y,.11+pulse*.16,scale*(charged?.94:.42),'#e2c9ff');
      for(let i=0;i<3;i++) {
        const a=i*TAU/3+shell.id*.31;
        arc(fx,shell.x,shell.y,shell.r*.94,a,.8,.038,charged?'#8772c1':'#749cad',scale*pulse*.72,i);
      }
    }
    for(const e of bursts)drawBurst(fx,e,Math.max(0,now-e.time));
    fx.finish();
    let calls=0,triangles=0;
    for(const mesh of [locks,shells]) {
      mesh.visible=mesh.count>0;
      if(mesh.visible) {
        mesh.instanceMatrix.needsUpdate=true;calls++;triangles+=mesh.count*mesh.geometry.attributes.position.count/3;
      }
    }
    const {used,skipped}=fx.usage();
    stats={locks:locks.count,shells:shells.count,bursts:bursts.length,
      arcs:bursts.reduce((sum,e)=>sum+(now-e.time<.32?e.targets.length:0),0),
      triangles:triangles+used/3,drawCalls:calls+Number(used>0),dropped:skipped};
  }
  function dispose() {
    for(const mesh of [locks,shells]) {mesh.dispose();mesh.geometry.dispose();}
    material.dispose();fx.dispose();group.removeFromParent();
  }
  return {update,reset,dispose,snapshot:()=>({...stats})};
}
