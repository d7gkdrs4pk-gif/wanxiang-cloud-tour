import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = n => Math.min(1, Math.max(0, n));
const tones = {
  ink:'#24395f', violet:'#614999', amethyst:'#ba93ee', azure:'#397ec6',
  blue:'#268faa', aqua:'#78ede5', glass:'#c7fffa', pearl:'#fffdf0',
  bronze:'#996643', gold:'#ffcf78', citrine:'#fff0a7', mint:'#a6ffca'
};
const color = Object.fromEntries(Object.entries(tones).map(([key, hex]) => [key, new THREE.Color(hex)]));
const flightColor = {pierce:'azure', fan:'aqua', return:'amethyst'};
const trailSlots = 40, trailSamples = 12;

// Models are authored in a local frame: along the flight, across its silhouette,
// and toward the camera. The tip is the contact point of a straight sword.
function bladeModel(kind) {
  const vertices = [];
  const tri = (a,b,c,ca,cb=ca,cc=cb) => {
    vertices.push([...a,color[ca]], [...b,color[cb]], [...c,color[cc]]);
  };
  const fan = kind === 'fan', shard = kind === 'shard';
  const tip=[0,0,0], ridge=[-.71,0,.085], left=[-.61,fan?.19:.128,0];
  const right=[-.75,fan?-.16:-.12,0], heel=[-.94,0,.015];
  tri(tip,left,ridge,'pearl',fan?'blue':'violet','glass');
  tri(tip,ridge,right,'glass','aqua',fan?'ink':'blue');
  tri(left,heel,ridge,'azure','ink','glass');
  tri(ridge,heel,right,'aqua','ink','blue');
  tri([-.02,0,.003],[-.62,.021,.077],ridge,'pearl','pearl','glass');
  if (shard) return vertices;

  // Two swept bronze quillons and a narrow amethyst grip remain readable
  // against the garden paving when the ice facets catch the light.
  for (const side of [-1,1]) {
    const bend=[-.79,side*(fan?.20:.155),.022], root=[-.91,side*.029,.04];
    const wing=[fan?-.69:-.75,side*(fan?.25:.21),0];
    tri(wing,bend,root,'citrine','gold','bronze');
    tri(bend,[-.88,side*.17,.015],root,'gold','bronze','gold');
    tri([-.94,side*.034,0],[-1.096,side*.028,0],[-1.095,-side*.028,0],
      side>0?'violet':'amethyst','ink','bronze');
  }
  tri([-1.085,.054,0],[-1.151,0,.022],[-1.085,-.054,0],'gold','citrine','bronze');
  return vertices;
}

function crescentModel() {
  const vertices=[];
  const tri=(a,b,c,ca,cb,cc)=>vertices.push([...a,color[ca]],[...b,color[cb]],[...c,color[cc]]);
  // A single open, asymmetric crescent with a raised internal bevel. The
  // empty centre survives at phone scale even while the blade spins.
  const sections=18;
  function cross(i) {
    const t=i/sections, a=-2.56+t*4.96;
    const swell=Math.sin(t*Math.PI)**.70;
    const radius=.72+.08*Math.sin(t*Math.PI);
    const x=Math.cos(a), y=Math.sin(a);
    return [
      [x*radius,y*radius,0],
      [x*(radius-.074*swell),y*(radius-.074*swell),.035*swell],
      [x*(radius-.32*swell),y*(radius-.32*swell),.054*swell],
      [x*(radius-.43*swell),y*(radius-.43*swell),0]
    ];
  }
  const palette=['azure','pearl','aqua','violet'];
  for(let i=0;i<sections;i++) {
    const a=cross(i), b=cross(i+1);
    for(let stripe=0;stripe<3;stripe++) {
      const near=palette[stripe],far=palette[stripe+1];
      tri(a[stripe],b[stripe],b[stripe+1],near,near,far);
      tri(a[stripe],b[stripe+1],a[stripe+1],near,far,far);
    }
  }
  tri([.40,.19,0],[-.11,0,.04],[.40,-.19,0],'gold','citrine','bronze');
  tri([.102,.092,.045],[-.076,0,.075],[.102,-.092,.045],'glass','aqua','azure');
  return vertices;
}

const models = {
  pierce:bladeModel('pierce'), fan:bladeModel('fan'), shard:bladeModel('shard'), return:crescentModel()
};

export function createCardArt({scene,toWorld}) {
  // One bounded, depth-tested colour batch for the whole weapon; no textures,
  // lights, camera effects or per-projectile Three.js objects.
  const capacity=16384;
  const positions=new THREE.BufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  const colors=new THREE.BufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',positions);geometry.setAttribute('color',colors);
  geometry.setDrawRange(0,0);
  const material=new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='冰剑刻印 · 实际弹道与冰纹';
  mesh.frustumCulled=false;mesh.renderOrder=9;mesh.visible=false;
  const origin=toWorld(0,0,0), right=toWorld(1,0,0).sub(origin).normalize();
  const forward=toWorld(0,1,0).sub(origin).normalize();
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),forward));
  mesh.position.copy(origin);
  scene.add(mesh);

  // Local camera-up and camera-normal for the fixed oblique game camera.
  const camH=9.6/Math.hypot(12,9.6), camZ=12/Math.hypot(12,9.6);
  const trails=Array.from({length:trailSlots},()=>({
    id:null,samples:new Float64Array(trailSamples*4),count:0,head:0,seen:0,at:-1
  }));
  let n=0,time=0,runId=null,peak=0,overflows=0,evictions=0,disposed=false;
  let activeHeads=0,activeZones=0,activeTrails=0,returning=0,shards=0;
  let ox=0,oh=0,oz=0,ax=1,ah=0,az=0,bx=0,bh=1,bz=0,scale=1;

  function point(x,h,z,tint,alpha) {
    positions.setXYZ(n,x,h,z);
    colors.setXYZW(n++,tint.r,tint.g,tint.b,alpha);
  }
  function spaceVertex(u,v,edge,tint,opacity) {
    point(ox+scale*(ax*u+bx*v),oh+scale*(ah*u+bh*v+edge*camH),
      oz+scale*(az*u+bz*v+edge*camZ),tint,opacity);
  }
  function reserve(vertices) {
    if(n+vertices<=capacity)return true;
    overflows++;return false;
  }
  function model(vertices,opacity) {
    if(!reserve(vertices.length))return;
    for(const [u,v,edge,tint] of vertices)spaceVertex(u,v,edge,tint,opacity);
  }
  function billboard(turn=0) {
    const c=Math.cos(turn),s=Math.sin(turn);
    ax=c;ah=s*camZ;az=-s*camH;
    bx=-s;bh=c*camZ;bz=-c*camH;
  }
  function axis(dx,dy) {
    const d=Math.hypot(dx,dy)||1;
    ax=dx/d;ah=0;az=dy/d;
    const length=Math.hypot(camH*az,camZ*ax,camH*ax);
    if(length<.001){billboard();return;}
    bx=camH*az/length;bh=camZ*ax/length;bz=-camH*ax/length;
  }
  function diamond(u,v,length,width,edge,light,shadow,alpha) {
    if(!reserve(6))return;
    spaceVertex(u+length,v,edge,light,alpha);
    spaceVertex(u,v+width,edge,shadow,alpha);
    spaceVertex(u-length,v,edge,light,alpha);
    spaceVertex(u-length,v,edge,light,alpha);
    spaceVertex(u,v-width,edge,shadow,alpha);
    spaceVertex(u+length,v,edge,light,alpha);
  }
  function pathStrip(x0,h0,z0,x1,h1,z1,w0,w1,tint,alpha0,alpha1) {
    const dx=x1-x0,dz=z1-z0,dy=h1-h0;
    // Camera-facing width, including on a vertical screen-space return.
    let nx=camH*dz-camZ*dy, nh=camZ*dx, nz=-camH*dx;
    const d=Math.hypot(nx,nh,nz);
    if(d<.0001||!reserve(6))return;
    nx/=d;nh/=d;nz/=d;
    point(x0-w0*nx,h0-w0*nh,z0-w0*nz,tint,alpha0);
    point(x1-w1*nx,h1-w1*nh,z1-w1*nz,tint,alpha1);
    point(x0+w0*nx,h0+w0*nh,z0+w0*nz,tint,alpha0);
    point(x1-w1*nx,h1-w1*nh,z1-w1*nz,tint,alpha1);
    point(x1+w1*nx,h1+w1*nh,z1+w1*nz,tint,alpha1);
    point(x0+w0*nx,h0+w0*nh,z0+w0*nz,tint,alpha0);
  }
  function trailFor(id,form,shard) {
    let oldest=trails[0],available=null;
    for(const t of trails) {
      if(t.id===id)return t;
      if(t.id===null)available=t;
      if(t.seen<oldest.seen)oldest=t;
    }
    const t=available||oldest;
    if(!available)evictions++;
    t.id=id;t.count=0;t.head=0;t.at=-1;t.form=form;t.shard=Boolean(shard);t.hasOrigin=false;
    return t;
  }
  function sample(t,x,h,z,at=time,force=false) {
    t.seen=time;
    if(!force && at-t.at<.026)return;
    const off=t.head*4,s=t.samples;
    s[off]=x;s[off+1]=h;s[off+2]=z;s[off+3]=at;
    t.head=(t.head+1)%trailSamples;t.count=Math.min(trailSamples,t.count+1);t.at=at;
  }
  function paintTrails() {
    for(const t of trails) {
      if(t.id===null)continue;
      const life=t.shard?.13:t.form==='return'?.36:t.form==='fan'?.19:.26;
      if(time-t.seen>life){t.id=null;continue;}
      if(t.count<2)continue;
      const s=t.samples, shade=t.shard?color.mint:color[flightColor[t.form]], width=t.shard?.052:t.form==='return'?.18:.105;
      const first=(t.head-t.count+trailSamples)%trailSamples;
      for(let i=1;i<t.count;i++) {
        const a=((first+i-1)%trailSamples)*4,b=((first+i)%trailSamples)*4;
        const aa=clamp(1-(time-s[a+3])/life),ba=clamp(1-(time-s[b+3])/life);
        if(ba<=0)continue;
        pathStrip(s[a],s[a+1],s[a+2],s[b],s[b+1],s[b+2],width*aa,width*ba,shade,.42*aa,.42*ba);
        pathStrip(s[a],s[a+1]+.014,s[a+2],s[b],s[b+1]+.014,s[b+2],width*aa*.22,width*ba*.22,color.pearl,.58*aa,.58*ba);
      }
      activeTrails++;
    }
  }
  function ground(x0,z0,x1,z1,w,tint,alpha) {
    const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz);
    if(len<.0001||!reserve(6))return;
    const wx=-dz/len*w,wz=dx/len*w,h=.065;
    point(x0+wx,h,z0+wz,tint,alpha);point(x0-wx,h,z0-wz,tint,alpha);point(x1-wx,h,z1-wz,tint,alpha);
    point(x0+wx,h,z0+wz,tint,alpha);point(x1-wx,h,z1-wz,tint,alpha);point(x1+wx,h,z1+wz,tint,alpha);
  }
  function field(z) {
    // Six open frost veins and translucent, faceted ice. Keep the centre open
    // and use the exact damaging radius, leaving hostile clock/rush marks clear.
    const a=clamp(z.age/.16)*clamp((z.duration-z.age)/.26);
    if(a<.015)return;
    activeZones++;
    const breath=.83+.17*Math.cos(z.age*7.5), rot=.16+z.id*.42;
    for(let i=0;i<6;i++) {
      const t=rot+i*TAU/6,nxt=t+TAU/6, c=Math.cos(t),s=Math.sin(t);
      const ex=z.x+c*z.r,ez=z.y+s*z.r, x1=z.x+Math.cos(nxt)*z.r,z1=z.y+Math.sin(nxt)*z.r;
      if(reserve(3)) {
        point(z.x,.04,z.y,color.violet,.025*a);point(ex,.04,ez,color.azure,.28*a);
        point(x1,.04,z1,color.aqua,.17*a);
      }
      ground(ex,ez,x1,z1,.039,color.blue,.94*a);
      ground(z.x+c*z.r*.12,z.y+s*z.r*.12,ex,ez,.044,color.blue,.80*a);
      ground(z.x+c*z.r*.12,z.y+s*z.r*.12,ex,ez,.021,color.pearl,.97*a);
      for(const sign of [-1,1]) {
        const jointX=z.x+c*z.r*.60,jointZ=z.y+s*z.r*.60;
        ground(jointX,jointZ,jointX+z.r*(.12*c-sign*s*.18),
          jointZ+z.r*(.12*s+sign*c*.18),.03,color.glass,a*breath);
      }
    }
  }
  function recordOrigin(t,x,z,tip) {
    t.launchX=t.shard||!tip?0:(tip.x-origin.x)*right.x+(tip.z-origin.z)*right.z-x;
    t.launchZ=t.shard||!tip?0:(tip.x-origin.x)*forward.x+(tip.z-origin.z)*forward.z-z;
    t.launchH=t.shard||!tip ? .64:tip.y;
    t.hasOrigin=true;
  }
  function reset() {
    for(const t of trails)t.id=null;
    n=activeHeads=activeZones=activeTrails=returning=shards=overflows=evictions=peak=0;
    mesh.visible=false;geometry.setDrawRange(0,0);
  }
  function update(s,dt,visualTime,events=[],options={}) {
    if(disposed)return;
    if(options.runId!==runId||s.time<time){reset();runId=options.runId;}
    time=s.time;n=activeHeads=activeZones=activeTrails=returning=shards=0;
    if(!s.cards?.picks?.length || ['won','lost','retired'].includes(s.phase)) {
      mesh.visible=false;geometry.setDrawRange(0,0);return;
    }
    for(const z of s.cards.zones||[])field(z);
    const tip=options.staffTip;
    // A very close blade can be born and hit between two rendered frames.
    // Keep its actual release and contact in the same short-lived path.
    for(const e of events) {
      if(!e.cardForm || e.projectileId==null)continue;
      if(e.type==='spellShot') {
        const t=trailFor(e.projectileId,e.cardForm,e.cardShard);
        if(!t.hasOrigin) {
          recordOrigin(t,e.x,e.y,tip);
          sample(t,e.x+t.launchX,t.launchH,e.y+t.launchZ,e.time,true);
        }
      } else if(e.type==='spellHit' && Number.isFinite(e.impactX) && Number.isFinite(e.impactY)) {
        const t=trailFor(e.projectileId,e.cardForm,e.cardShard);
        sample(t,e.impactX,.64,e.impactY,e.time,true);
      }
    }
    for(const p of s.projectiles) {
      if(!p.cardForm||p.dead)continue;
      const t=trailFor(p.id,p.cardForm,p.cardShard);
      if(!t.hasOrigin)recordOrigin(t,p.fromX,p.fromY,tip);
      const atLaunch=clamp(1-p.age/.13);
      if(p.cardReturning)returning++;
      if(p.cardShard)shards++;
      sample(t,p.x+t.launchX*atLaunch,.64+(t.launchH-.64)*atLaunch,p.y+t.launchZ*atLaunch);
    }
    paintTrails();
    for(const p of s.projectiles) {
      if(!p.cardForm||p.dead)continue;
      const t=trailFor(p.id,p.cardForm,p.cardShard), atLaunch=clamp(1-p.age/.13);
      ox=p.x+t.launchX*atLaunch;oz=p.y+t.launchZ*atLaunch;oh=.64+(t.launchH-.64)*atLaunch;
      const shard=p.cardShard,focus=p.cardMod==='focus'&&!shard;
      const birth=.65+.35*clamp(p.age/.09);
      scale=birth*(focus?1.40:1)*(shard?.70:p.cardForm==='pierce'?1.65:p.cardForm==='fan'?1.19:1.11);
      if(p.cardForm==='return'&&!shard)billboard(p.age*(p.cardReturning?-8.1:8.1)+p.id*.73);
      else axis(p.dirX,p.dirY);
      model(models[shard?'shard':p.cardForm],1);
      if(focus) {
        const crescent=p.cardForm==='return';
        for(const side of [-1,1])diamond(crescent?-.08:-.86,side*(crescent?.75:.30),.15,.048,.018,color.citrine,color.gold,.96);
      }
      activeHeads++;
    }
    mesh.visible=n>0;geometry.setDrawRange(0,n);
    if(n) {
      positions.clearUpdateRanges();positions.addUpdateRange(0,n*3);positions.needsUpdate=true;
      colors.clearUpdateRanges();colors.addUpdateRange(0,n*4);colors.needsUpdate=true;
      peak=Math.max(peak,n);
    }
  }
  function baseView(s) {
    return s.projectiles?.some(p=>p.cardForm)
      ? {...s,projectiles:s.projectiles.filter(p=>!p.cardForm)} : s;
  }
  function baseEvents(events) {
    return events.some(e=>e.type==='spellShot'&&e.cardForm)
      ? events.filter(e=>e.type!=='spellShot'||!e.cardForm) : events;
  }
  function snapshot() {
    return {heads:activeHeads,shards,returning,fields:activeZones,trails:activeTrails,
      vertices:n,peakVertices:peak,vertexCapacity:capacity,drawCalls:mesh.visible?1:0,overflows,trailSlotEvictions:evictions};
  }
  function dispose() {
    if(disposed)return;
    disposed=true;reset();geometry.dispose();material.dispose();mesh.removeFromParent();
  }
  return {baseView,baseEvents,update,reset,snapshot,dispose};
}
