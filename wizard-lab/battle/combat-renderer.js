import * as THREE from 'three';

// W04: fixed shared geometry pools. Gameplay owns every hit and target; this
// module only visualises the supplied snapshot and already-occurred events.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => 1 - (1 - clamp(x)) ** 3;
const smooth = x => { const k = clamp(x); return k * k * (3 - 2 * k); };
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const C = {
  ink: '#76536f', inkLight: '#a27f9d', dark: '#302d48', cream: '#fff0c9',
  stem: '#c7b697', cap: '#718777', spots: '#e6dcb6', elite: '#af6f88',
  ice: '#a8e3f0', iceWhite: '#e8fbfb', plum: '#a17ebc',
  lightning: '#c9f5fa', coral: '#ef927e', warm: '#ffdcab', mist: '#d8eef5'
};
const VISUAL_BUDGET=Object.freeze({version:'W.04',maxPools:12,fxToneMapped:false,bloom:false,
  chainTrailSeconds:.78,chainOuterWorldWidth:.24,chainCoreWorldWidth:.082,
  needleWorldLength:.68,projectileTrailSeconds:.3,hitFlowerSeconds:.45,steamSeconds:.95,
  referenceViewHeight:27,referenceCSSHeight:844,
  referenceCSSPixels:{chainOuter:7.5,chainCore:2.56,needle:21.3},
  steamDamageRadius:'event.r, fixed circle',steamCosmeticRadiusMultiplier:1.25});
const COVERAGE_KEYS=['autoGather','manualGather','muzzle','projectileHeads','projectileTrailSegments',
  'iceFlowers','chainLinks','chainBranches','steamBursts','steamRings','steamPuffs','spawnRings','haloInstances'];

function alphaMaterial(material) {
  material.transparent = true; material.depthWrite = false;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float visualAlpha; varying float vVisualAlpha;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvVisualAlpha=visualAlpha;');
    shader.fragmentShader = 'varying float vVisualAlpha;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= vVisualAlpha;');
  };
  material.customProgramCacheKey = () => 'w04-instanced-alpha-1';
  return material;
}
function softTexture(cloud = false) {
  const c = document.createElement('canvas'); c.width = c.height = cloud ? 128 : 64;
  const g = c.getContext('2d'), s = c.width;
  if (cloud) {
    for (const [x, y, r, a] of [[.32,.5,.29,.66],[.57,.43,.32,.7],[.76,.55,.22,.57],[.49,.64,.29,.6]]) {
      const grad = g.createRadialGradient(x*s,y*s,0,x*s,y*s,r*s);
      grad.addColorStop(0,'rgba(255,255,255,'+a+')'); grad.addColorStop(.55,'rgba(255,255,255,'+a*.6+')');
      grad.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=grad;g.fillRect(0,0,s,s);
    }
  } else {
    const grad=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s*.49);
    grad.addColorStop(0,'rgba(255,255,255,.8)');grad.addColorStop(.45,'rgba(255,255,255,.48)');
    grad.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=grad;g.fillRect(0,0,s,s);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function spellTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,63);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.17,'rgba(255,255,255,.97)');
  r.addColorStop(.37,'rgba(255,255,255,.55)');r.addColorStop(.7,'rgba(255,255,255,.16)');
  r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);
  g.fillStyle='rgba(255,255,255,.9)';g.beginPath();
  for(let i=0;i<16;i++){const a=i*Math.PI/8-Math.PI/2,rr=i%2?11:i%4?40:61;
    const x=64+Math.cos(a)*rr,y=64+Math.sin(a)*rr;i?g.lineTo(x,y):g.moveTo(x,y);}
  g.closePath();g.fill();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}

export function createCombatRenderer({ scene, toWorld, softwareRendering = false }) {
  const group=new THREE.Group();group.name='W04-combat-fixed-pools';scene.add(group);
  const origin=toWorld(0,0,0), right=toWorld(1,0,0).sub(origin).normalize();
  const front=toWorld(0,1,0).sub(origin).normalize(), up=new THREE.Vector3(0,1,0);
  const yaw=Math.atan2(front.x,front.z), elevation=38.7*Math.PI/180;
  const cameraNormal=front.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(up,Math.sin(elevation));
  const cameraUp=up.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(front,-Math.sin(elevation));
  const billboard=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,cameraUp,cameraNormal));
  const floorQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,yaw,0,'YXZ'));
  const dummy=new THREE.Object3D(), color=new THREE.Color(), baseColor=new THREE.Color();
  const frozenColor=new THREE.Color('#79bfdf'), flashColor=new THREE.Color(C.cream);
  const position=new THREE.Vector3(), aWorld=new THREE.Vector3(), bWorld=new THREE.Vector3();
  const liveStaffTip=new THREE.Vector3();let hasStaffTip=false;
  const v1=new THREE.Vector3(), v2=new THREE.Vector3(), q1=new THREE.Quaternion(), q2=new THREE.Quaternion();
  const euler=new THREE.Euler(0,0,0,'YXZ'), cloudMap=softTexture(true), shadowMap=softTexture(false),spellMap=spellTexture();
  const pools=[], effects=[], history=new Map(), hurts=new Map(), launches=new Map(), seen=new Set();
  let visualNow=0, runId=null, disposed=false, aliveMap=new Map(),lastMuzzle=-99;
  const coverage=Object.fromEntries(COVERAGE_KEYS.map(k=>[k,0])),peakCoverage={...coverage};
  const stats={version:'W.04',softwareRendering,frames:0,eventCount:0,visibleEnemies:0,visibleModels:0,frozenEnemies:0,
    activeEffects:0,drawCalls:0,triangles:0,peakDrawCalls:0,peakTriangles:0,poolOverflows:0,
    cosmeticBudgetDrops:0,lastActualHit:null,lastChainHit:null,lastSteam:null,lastEliteImpact:null};

  function world(x,y,h=0,out=position) {
    return out.copy(origin).addScaledVector(right,x).addScaledVector(front,y).addScaledVector(up,h);
  }
  function pool(name, geometry, material, capacity, faded=false, order=0) {
    if(faded){geometry.setAttribute('visualAlpha',new THREE.InstancedBufferAttribute(new Float32Array(capacity),1));alphaMaterial(material);}
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.name='combat-'+name;
    mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=order;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color('#ffffff'));group.add(mesh);
    const p={name,mesh,geometry,material,capacity,n:0,faded,triangles:(geometry.index?geometry.index.count:geometry.attributes.position.count)/3};
    pools.push(p);return p;
  }
  const lambert=()=>new THREE.MeshLambertMaterial({color:'#ffffff'});
  const basic=()=>new THREE.MeshBasicMaterial({color:'#ffffff'});
  const fxBasic=()=>new THREE.MeshBasicMaterial({color:'#ffffff',toneMapped:false});
  const body=pool('bodies',new THREE.IcosahedronGeometry(1,0),lambert(),200);
  const profile=[[0,-.12],[.65,-.12],[.98,-.02],[1.03,.13],[.84,.43],[.45,.7],[0,.77]].map(p=>new THREE.Vector2(...p));
  const capGeometry=new THREE.LatheGeometry(profile,10),capVertexColors=[];
  for(let i=0;i<capGeometry.attributes.position.count;i++){
    const y=capGeometry.attributes.position.getY(i),f=smooth((y+.03)/.3);
    capVertexColors.push(.57+.43*f,.49+.51*f,.64+.36*f);
  }
  capGeometry.setAttribute('color',new THREE.Float32BufferAttribute(capVertexColors,3));
  const capMaterial=lambert();capMaterial.vertexColors=true;
  const cap=pool('bevel-caps',capGeometry,capMaterial,30);
  const eyes=pool('eyes',new THREE.SphereGeometry(1,6,3),basic(),64);
  const ink=pool('brows-pupils-mouths',new THREE.BoxGeometry(1,1,1),basic(),180);
  const ice=pool('crystal-coats',new THREE.OctahedronGeometry(1,0),lambert(),120,true,6);
  const shards=pool('needles-teeth-chips',new THREE.ConeGeometry(1,1,5),fxBasic(),256,true,9);
  const lines=pool('spell-lines',new THREE.BoxGeometry(1,1,1),fxBasic(),384,true,10);
  const orbs=pool('warm-cores',new THREE.SphereGeometry(1,8,4),fxBasic(),32,true,7);
  const mist=pool('cold-steam',new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffffff',map:cloudMap,side:THREE.DoubleSide,toneMapped:false}),40,true,12);
  const halos=pool('saturated-spell-halos',new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffffff',map:spellMap,side:THREE.DoubleSide,toneMapped:false}),96,true,11);
  const rings=pool('ground-telegraphs',new THREE.RingGeometry(.91,1,32),new THREE.MeshBasicMaterial({color:'#ffffff',side:THREE.DoubleSide,toneMapped:false}),24,true,30);
  const shadows=pool('contact-shadows',new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffffff',map:shadowMap}),30,true,1);

  function put(p,x,y,z,sx,sy,sz,tint,alpha=1,rotation=null) {
    if(alpha<=.005||sx<=.0001||sy<=.0001||sz<=.0001)return;
    if(p.n>=p.capacity){stats.poolOverflows++;return;}
    const i=p.n++;dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);
    dummy.quaternion.copy(rotation||floorQ);dummy.updateMatrix();p.mesh.setMatrixAt(i,dummy.matrix);
    color.set(tint);p.mesh.setColorAt(i,color);
    if(p.faded)p.geometry.attributes.visualAlpha.setX(i,clamp(alpha));
  }
  function part(p,e,x,h,z,sx,sy,sz,tint,rx=0,ry=0,rz=0,alpha=1) {
    world(e.x+x,e.y+z,h);q1.setFromEuler(euler.set(rx,yaw+ry,rz,'YXZ'));
    put(p,position.x,position.y,position.z,sx,sy,sz,tint,alpha,q1);
  }
  function floor(p,x,y,h,sx,sz,tint,alpha=1){world(x,y,h);put(p,position.x,position.y,position.z,sx,sz,1,tint,alpha,floorQ);}
  function segment(a,b,width,tint,alpha=1,p=lines) {
    v1.subVectors(b,a);const length=v1.length();if(length<.001)return;
    q1.setFromUnitVectors(Y,v1.multiplyScalar(1/length));v2.addVectors(a,b).multiplyScalar(.5);
    put(p,v2.x,v2.y,v2.z,width,length,width,tint,alpha,q1);
  }
  function needle(at,direction,length,width,tint,alpha=1) {
    v1.copy(direction).normalize();q1.setFromUnitVectors(Y,v1);
    put(shards,at.x,at.y,at.z,width,length,width,tint,alpha,q1);
  }
  function puff(x,y,h,w,hh,tint,alpha,roll=0) {
    world(x,y,h);q1.copy(billboard);q2.setFromAxisAngle(Z,roll);q1.multiply(q2);
    put(mist,position.x,position.y,position.z,w,hh,1,tint,alpha,q1);
  }
  function haloWorld(at,w,h,tint,alpha,roll=0){
    q1.copy(billboard);q2.setFromAxisAngle(Z,roll);q1.multiply(q2);
    const before=halos.n;put(halos,at.x,at.y,at.z,w,h,1,tint,alpha,q1);
    if(halos.n>before)coverage.haloInstances++;
  }
  function halo(x,y,h,size,tint,alpha,roll=0){
    world(x,y,h,aWorld);haloWorld(aWorld,size,size,tint,alpha,roll);
  }
  function flower(e,age,duration,size=1){
    const k=clamp(age/duration),alpha=1-smooth(k),h=e.chipHeight??impactHeight(e.enemyId);
    const before=halos.n+orbs.n;
    halo(e.x,e.y,h,size*1.16,'#3b32d3',alpha*.92,.2);
    halo(e.x,e.y,h+.015,size*.72,'#19bbf4',alpha*.8,-.18);
    if(age<.16){
      const a=1-smooth(age/.16),r=.13+ease(age/.12)*.07;
      part(orbs,e,0,h,0,r,r,r,'#f5fdff',0,0,0,a*.98);
    }
    if(halos.n+orbs.n>before)coverage.iceFlowers++;
  }
  function sampleTrail(launch,x,y,z,at=visualNow){
    if(!launch.points){launch.points=new Float32Array(24);launch.times=new Float64Array(8);launch.count=0;launch.head=0;launch.last=-99;}
    const previous=(launch.head+7)%8,pi=previous*3;
    if(launch.count&&Math.hypot(x-launch.points[pi],y-launch.points[pi+1],z-launch.points[pi+2])<.015)return;
    if(launch.count&&at-launch.last<.022)return;
    const i=launch.head;launch.points[i*3]=x;launch.points[i*3+1]=y;launch.points[i*3+2]=z;launch.times[i]=at;
    launch.head=(i+1)%8;launch.count=Math.min(8,launch.count+1);launch.last=at;
  }
  function drawTrails(){
    for(const l of launches.values()){
      if(!l.points||l.count<2)continue;
      for(let i=1;i<l.count;i++){
        const from=(l.head-l.count+i-1+16)%8,to=(from+1)%8;
        const age=visualNow-l.times[to],alpha=(1-clamp(age/.3))*.85;if(alpha<=.02)continue;
        aWorld.fromArray(l.points,from*3);bWorld.fromArray(l.points,to*3);
        segment(aWorld,bWorld,.115,'#6034db',alpha);
        segment(aWorld,bWorld,.045,'#2dc9ff',alpha*.88);coverage.projectileTrailSegments++;
      }
    }
  }
  function highlighted(tint,flash,frozenMix=0) {
    baseColor.set(tint);if(frozenMix)baseColor.lerp(frozenColor,frozenMix);
    baseColor.lerp(flashColor,clamp(flash));return baseColor;
  }
  function monster(e,scale=1,death=0,deathFlash=0) {
    const elite=!!e.elite||e.type==='elite', mushroom=elite||e.type==='sprout';
    const birth=(e.spawnT||0)>0?.18+.82*smooth(1-clamp(e.spawnT/.32)):1;
    const unit=(elite?2.14:1)*scale*birth, frozen=(e.frozenT||0)>0;
    const frozenMix=frozen?(elite?.24:.58):0;
    const identity=Number(e.id)||0, hit=hurts.get(e.id), hurtAge=hit?visualNow-hit.born:99;
    const flash=Math.max(deathFlash,hurtAge<.085?(1-hurtAge/.085)*.78:0);
    const chase=e.mode!=='windup'&&e.mode!=='recover';
    const walk=frozen||!chase?0:Math.sin(visualNow*7+identity*1.73);
    const wind=e.mode==='windup'?clamp((e.attackT||0)/(e.phaseDuration||.75)):0;
    const recover=e.mode==='recover'?Math.sin(clamp((e.attackT||0)/.16)*Math.PI):0;
    const squash=1-wind*.12-recover*.1-death*.55, lean=(hit?hit.dx:0)*Math.sin(clamp(hurtAge/.18)*Math.PI)*.09;
    const lift=(mushroom?.012:.035)*Math.abs(walk)*(1-death), stemColor=mushroom?C.stem:C.ink;
    floor(shadows,e.x,e.y,.009,.55*unit*(1+wind*.15),.35*unit,C.dark,.22*(1-death));
    const sy=unit*squash, hz=v=>v*sy+lift;
    // Rounded bodies and planted toes use one shared toy geometry.
    part(body,e,lean,hz(mushroom?.28:.34),0,(mushroom?.17:.27)*unit,(mushroom?.27:.32)*sy,.22*unit,highlighted(stemColor,flash,frozenMix),0,0,-lean);
    for(const side of[-1,1]){
      part(body,e,side*.14*unit,hz(.065)+Math.max(0,walk*side)*.035*unit,.055*unit,.105*unit,.065*unit,.14*unit,highlighted(mushroom?'#89788a':'#66516e',flash,frozenMix*.7));
      part(body,e,side*(mushroom?.205:.28)*unit+lean,hz(.29),.045*unit,.07*unit,.11*unit,.075*unit,highlighted(stemColor,flash,frozenMix),0,0,side*.3+walk*.08);
    }
    if(mushroom){
      part(cap,e,lean,hz(.51),-.005*unit,.4*unit,.43*sy,.37*unit,highlighted(elite?C.elite:C.cap,flash,frozenMix),.04+wind*.14,0,-.09-walk*.045-lean);
      for(const [x,z,h,s]of[[-.14,.08,.78,.07],[.13,.12,.76,.085],[.015,-.085,.84,.065]])
        part(body,e,x*unit+lean,hz(h),z*unit,s*unit,.023*unit,s*.8*unit,highlighted(elite?'#e8c1aa':C.spots,flash,frozenMix*.6));
    }else{
      for(const side of[-1,1])part(shards,e,side*.16*unit,hz(.69),-.01*unit,.065*unit,.17*unit,.065*unit,'#bba4cd',0,0,-side*.3);
    }
    // Keep the mushroom's face below and in front of its cap's projected rim.
    // At the fixed 38.7-degree camera the old .195 registration was hidden.
    // The fixed high camera must see the eyes below the cap, including squash.
    const eyeY=mushroom?.31:.435, faceZ=(mushroom?.34:.215)*unit;
    const player=latestPlayer, look=clamp(((player?.x||0)-e.x)*.01,-.013,.013)*unit;
    for(const side of[-1,1]){
      part(eyes,e,side*.083*unit+lean,hz(eyeY),faceZ,.064*unit,.077*unit,.035*unit,C.cream);
      part(ink,e,side*.083*unit+look+lean,hz(eyeY-.002),faceZ+.035*unit,.025*unit,.043*unit,.025*unit,C.dark);
      part(ink,e,side*.083*unit+lean,hz(eyeY+(mushroom?.065:.075)),faceZ+(mushroom?.066:.018)*unit,.095*unit,.025*unit,.034*unit,C.dark,0,0,side*(elite?.37:.24));
    }
    part(ink,e,lean,hz(eyeY-.115),faceZ+.006*unit,.13*unit,.035*unit,.028*unit,C.dark);
    for(const side of[-1,1])part(shards,e,side*.032*unit+lean,hz(eyeY-.13),faceZ+.025*unit,.018*unit,.04*unit,.018*unit,C.cream,Math.PI);
    if(frozen&&death<.3){
      part(ice,e,lean,hz(.35),0,.275*unit,.38*sy,.26*unit,'#75c5e4',0,.12,0,elite?.2:.44);
      for(const side of[-1,1]){
        part(ice,e,side*.16*unit,.065*unit,.07*unit,.15*unit,.09*unit,.12*unit,C.iceWhite,0,side*.2,side*.15,.85);
        if(!elite)part(shards,e,side*.235*unit,hz(.49),.07*unit,.065*unit,.31*unit,.065*unit,C.ice,0,0,-side*.42,.87);
      }
      if(!elite)part(shards,e,.025*unit,hz(mushroom?.79:.7),-.02*unit,.055*unit,.29*unit,.055*unit,C.iceWhite,0,.17,-.13,.9);
    }
    stats.visibleModels++;if(frozen&&!e.visualDeath)stats.frozenEnemies++;
  }
  let latestPlayer=null;
  function addFX(type,event,duration) {
    if(effects.length>=64)effects.shift();
    const age=Number.isFinite(event.age)?Math.max(0,event.age):Math.max(0,(latestSnapshotTime||0)-(event.time||0));
    effects.push({type,born:visualNow-age,duration,event});
  }
  function impactHeight(enemyId) {
    const e=aliveMap.get(enemyId)||history.get(enemyId);
    return e?.elite||e?.type==='elite'?1.94:(e?.frozenT||0)>0?.99:.95;
  }
  let latestSnapshotTime=0;
  function accept(events,staffTip) {
    for(const e of events||[]){
      if(e.id!==undefined&&seen.has(e.id))continue;
      if(e.id!==undefined){seen.add(e.id);if(seen.size>512)seen.delete(seen.values().next().value);}
      stats.eventCount++;
      if(e.type==='autoWindup'){
        addFX('autoGather',e,.2);
      }else if(e.type==='enemySpawn'&&e.entry==='growth'){
        addFX('spawn',e,.5);
      }else if(e.type==='frostShot'&&e.projectileId!==undefined){
        const launch={born:visualNow,tip:staffTip?[staffTip.x,staffTip.y,staffTip.z]:null};
        launches.set(e.projectileId,launch);
        if(staffTip)sampleTrail(launch,staffTip.x,staffTip.y,staffTip.z,visualNow-(e.age||0));
        if(visualNow-lastMuzzle>.045){addFX('muzzle',e,.2);lastMuzzle=visualNow;}
      }else if(e.type==='frostHit'||e.type==='freeze'){
        const launch=launches.get(e.projectileId);
        if(launch){world(e.x,e.y,impactHeight(e.enemyId),aWorld);sampleTrail(launch,aWorld.x,aWorld.y,aWorld.z,visualNow-(e.age||0));}
        addFX(e.type,e,e.type==='freeze'?.5:.45);
      }else if(e.type==='chainHit'){
        let previous=null;
        for(let i=effects.length-1;i>=0;i--){
          const p=effects[i];
          if(p.type==='chain'&&p.event.castId===e.castId&&p.event.index===(e.index||0)-1){previous=p.event;break;}
        }
        const targetHeight=impactHeight(e.enemyId);
        addFX('chain',{...e,staffTip:(e.index||0)===0&&staffTip?[staffTip.x,staffTip.y,staffTip.z]:null,
          fromHeight:previous?.targetHeight||.98,targetHeight,chipHeight:targetHeight},.78);
        stats.lastActualHit={kind:'chain',id:e.id,enemyId:e.enemyId,index:e.index,time:e.time};
        stats.lastChainHit={id:e.id,enemyId:e.enemyId,index:e.index,time:e.time,fromX:e.fromX,fromY:e.fromY,x:e.x,y:e.y};
      }else if(e.type==='steamBulge'){
        addFX('bulge',e,.16);stats.lastSteam={phase:'bulge',x:e.x,y:e.y,time:e.time};
      }else if(e.type==='steamBurst'){
        addFX('steam',e,.95);stats.lastSteam={phase:'burst',x:e.x,y:e.y,r:e.r||2,time:e.time,hitIds:[...(e.hitIds||[])]};
      }else if(e.type==='enemyHurt'){
        const dx=e.dirX??(e.x-(latestPlayer?.x||0)),dy=e.dirY??(e.y-(latestPlayer?.y||0)),n=Math.hypot(dx,dy)||1;
        hurts.set(e.enemyId,{born:visualNow-(e.age||0),dx:dx/n,dy:dy/n,source:e.source});
        stats.lastActualHit={kind:e.source||'hurt',id:e.id,enemyId:e.enemyId,time:e.time,hp:e.hp};
      }else if(e.type==='enemyDead'){
        const h=history.get(e.enemyId)||{};
        addFX('death',{...e,model:{...h,id:e.enemyId,type:e.enemyType||h.type||'mote',elite:e.enemyType==='elite'||h.elite,x:e.x,y:e.y,visualDeath:true}},.37);
      }else if(e.type==='eliteImpact'){
        addFX('stomp',e,.29);stats.lastEliteImpact={x:e.x,y:e.y,r:e.r||1.3,time:e.time};
      }else if(e.type==='comboWindup'){
        addFX('gather',e,.31);
      }
    }
  }
  function chipBurst(e,age,duration,count=5,tint=C.ice,boost=1) {
    const k=clamp(age/duration),alpha=(1-k)**1.6;
    const baseHeight=e.chipHeight??(e.enemyId!==undefined&&e.type!=='enemyDead'?impactHeight(e.enemyId)-.07:.35);
    const icy=tint===C.ice||tint===C.iceWhite;
    const desired=count;count=Math.min(count,Math.floor((shards.capacity-shards.n)/(icy?2:1)));
    stats.cosmeticBudgetDrops+=desired-count;
    for(let i=0;i<count;i++){
      const a=i*2.399963+(e.id||0)*.39,r=(.08+ease(k)*(.5+(i%3)*.17))*boost,h=baseHeight+Math.sin(k*Math.PI)*(.24+(i%2)*.2)*boost;
      world(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,h,aWorld);
      v2.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(front,Math.sin(a)).addScaledVector(up,.7-k).normalize();
      const length=(.28+(i%3)*.1)*(1-k*.35)*boost;
      needle(aWorld,v2,length,.075*boost,icy?'#2585ef':tint,alpha);
      if(icy){bWorld.copy(aWorld).addScaledVector(v2,length*.35);needle(bWorld,v2,length*.35,.043*boost,C.iceWhite,alpha);}
    }
  }
  function drawFX(f,age) {
    const e=f.event,k=clamp(age/f.duration);
    if(f.type==='chain'){
      const lineBefore=lines.n;
      world(e.fromX??latestPlayer?.x??e.x,e.fromY??latestPlayer?.y??e.y,e.fromHeight||.98,aWorld);
      if((e.index||0)===0&&e.staffTip)aWorld.fromArray(e.staffTip);
      world(e.x,e.y,e.targetHeight||.98,bWorld);
      const ax=aWorld.x,ay=aWorld.y,az=aWorld.z,bx=bWorld.x,by=bWorld.y,bz=bWorld.z;
      const alpha=(.96-.35*k)*(1-smooth((k-.8)/.2));
      const shell=(e.index||0)%2?'#5522d9':'#2f35db';
      let px=ax,py=ay,pz=az;
      for(let j=1;j<=6;j++){
        const u=j/6,jitter=j===6?0:Math.sin((e.id||0)*3.7+j*5.1)*.19;
        const x=ax+(bx-ax)*u+right.x*jitter,y=ay+(by-ay)*u+Math.sin(u*Math.PI)*.6+(j===6?0:j%2?.075:-.035),z=az+(bz-az)*u+right.z*jitter;
        aWorld.set(px,py,pz);bWorld.set(x,y,z);
        segment(aWorld,bWorld,.24,'#26218f',alpha*.96);
        segment(aWorld,bWorld,.16,shell,alpha);
        segment(aWorld,bWorld,.082,'#f1fcff',alpha*.98);
        if((j===2||j===4)&&age<.3){
          const side=j===2?-1:1;
          aWorld.set(x,y,z);bWorld.set(x+(bx-ax)*.13+right.x*side*.43,y+.18,z+(bz-az)*.13+right.z*side*.43);
          const branchAlpha=(1-age/.3)*.9;
          const before=lines.n;segment(aWorld,bWorld,.1,shell,branchAlpha);segment(aWorld,bWorld,.035,'#e6fbff',branchAlpha);
          if(lines.n>before)coverage.chainBranches++;
        }
        px=x;py=y;pz=z;
      }
      if(lines.n>lineBefore)coverage.chainLinks++;
      if(age<.45){flower(e,age,.45,1.3);chipBurst(e,age,.45,7,C.iceWhite,1.18);}
    }else if(f.type==='frostHit'){
      flower(e,age,f.duration,.98);chipBurst(e,age,f.duration,5,C.ice,1);
    }else if(f.type==='freeze'){
      chipBurst(e,age,f.duration,4,C.iceWhite,.9);
      if(age<.2)halo(e.x,e.y,impactHeight(e.enemyId),.95,'#2262e8',(1-age/.2)*.55,.4);
    }else if(f.type==='bulge'){
      const r=.64-.34*smooth(k),h=.43;
      part(orbs,e,0,h,0,r,r*.84,r,'#154dd9',0,0,0,.9);
      part(orbs,e,0,h,.018,r*.52,r*.53,r*.52,'#40dcff',0,0,0,.92);
      if(k>.35){const warm=.08+.18*smooth((k-.35)/.65);part(orbs,e,0,h,.04,warm,warm,warm,'#ffce72',0,0,0,.98);}
      halo(e.x,e.y,h,1.25-k*.35,'#3025c8',.7,-k*.6);
    }else if(f.type==='steam'){
      const r=e.r||2,shock=1-smooth(age/.48);
      const effectBefore=rings.n+orbs.n+mist.n+halos.n+shards.n;
      const ringBefore=rings.n;
      // Actual R=2 is visible on the damage event. The larger second ring is only its aftershock.
      floor(halos,e.x,e.y,.018,r*2.25,r*2.25,'#2451ca',shock*.58);
      floor(rings,e.x,e.y,.032,r,r,'#ff8a27',shock);
      floor(rings,e.x,e.y,.034,r*.86,r*.86,'#19c9ff',shock*.98);
      const wave=r*(1+.25*ease(age/.28));
      floor(rings,e.x,e.y,.03,wave,wave,'#7655f1',(1-smooth(age/.48))*.76);
      coverage.steamRings+=rings.n-ringBefore;
      if(age<.22){
        const a=1-smooth(age/.22),size=.43+ease(age/.17)*.45;
        part(orbs,e,0,.45,0,size,size*.72,size,'#ffbd4b',0,0,0,a*.98);
        part(orbs,e,0,.49,.04,size*.56,size*.55,size*.56,'#f8feff',0,0,0,a);
        halo(e.x,e.y,.55,2.0,'#2e49de',a*.8,.13);
      }
      const steamLife=smooth(age/.07)*(1-smooth((age-.58)/.37));
      for(let i=0;i<8;i++){
        const angle=i*TAU/8+.2,rr=.24+ease(age/.32)*r*(.72+(i%3)*.08);
        const x=e.x+Math.cos(angle)*rr,y=e.y+Math.sin(angle)*rr;
        const h=.28+Math.sin(k*Math.PI)*(.43+(i%3)*.14),size=.8+ease(age/.35)*.8;
        const roll=Math.sin(i+age*2)*.32;
        const before=mist.n;puff(x,y,h,size,size*.78,i%2?'#3d9ed5':'#5eafe0',steamLife*.82,roll);
        puff(x-.05,y,h+.07,size*.57,size*.48,'#effbff',steamLife*.84,roll+.12);
        coverage.steamPuffs+=mist.n-before;
      }
      if(age<.5)chipBurst(e,age,.5,10,C.ice,1.4);
      if(rings.n+orbs.n+mist.n+halos.n+shards.n>effectBefore)coverage.steamBursts++;
    }else if(f.type==='stomp'){
      const r=e.r||1.3,wave=r*(1+.13*ease(k));
      floor(rings,e.x,e.y,.027,wave,wave,'#f18576',(1-k)*.95);
      floor(rings,e.x,e.y,.029,wave*.86,wave*.86,C.cream,(1-k)*.5);
    }else if(f.type==='death'){
      const model=e.model,pop=smooth(age/.22);
      if(age<.22&&stats.visibleModels<27&&body.n+8<=body.capacity)
        monster(model,Math.max(.02,1-pop),pop,1-clamp(age/.08));
      if(age>.055)chipBurst(e,age-.055,.31,5,model.type==='sprout'?C.spots:C.inkLight,.65);
    }else if(f.type==='gather'||f.type==='autoGather'||f.type==='muzzle'){
      const before=halos.n;
      const manual=f.type==='gather',muzzle=f.type==='muzzle';
      const a=muzzle?1-smooth(k):.45+.5*smooth(k),size=muzzle?.92:(manual?.65:.45)+(manual?.4:.25)*k;
      if(hasStaffTip){
        haloWorld(liveStaffTip,size,size,'#4625cf',a,-k*.5);
        haloWorld(liveStaffTip,size*.55,size*.55,'#26caff',a*.96,k*.7);
        put(orbs,liveStaffTip.x,liveStaffTip.y,liveStaffTip.z,.065,.065,.065,'#effdff',a,floorQ);
      }
      if(halos.n>before)coverage[muzzle?'muzzle':manual?'manualGather':'autoGather']++;
    }else if(f.type==='spawn'){
      const r=.22+.4*ease(k),a=(1-smooth(k))*.72;
      const before=rings.n;floor(rings,e.x,e.y,.025,r,r,'#8051ca',a);
      floor(halos,e.x,e.y,.021,r*2.3,r*2.3,'#7349ce',a*.5);if(rings.n>before)coverage.spawnRings++;
    }
  }
  function projectiles(snapshot,staffTip) {
    for(const p of snapshot.projectiles||[]){
      if(p.kind&&p.kind!=='frost')continue;
      const target=aliveMap.get(p.targetId),tx=target?.x??p.x+(p.dirX??0),ty=target?.y??p.y+(p.dirY??1);
      const travelled=Math.hypot(p.x-(p.fromX??p.x),p.y-(p.fromY??p.y));
      const u=clamp(travelled/Math.max(.05,travelled+Math.hypot(tx-p.x,ty-p.y)));
      let launch=launches.get(p.id);
      if(!launch){launch={born:visualNow,tip:staffTip?[staffTip.x,staffTip.y,staffTip.z]:null};launches.set(p.id,launch);}
      const tip=launch.tip,targetH=impactHeight(p.targetId);
      const startH=tip?tip[1]-origin.y:1.35,h=startH*(1-u)+targetH*u;
      world(p.x,p.y,h,aWorld);
      if(tip){world(p.fromX??latestPlayer?.x??0,p.fromY??latestPlayer?.y??0,0,bWorld);aWorld.x+=(tip[0]-bWorld.x)*(1-u);aWorld.z+=(tip[2]-bWorld.z)*(1-u);}
      sampleTrail(launch,aWorld.x,aWorld.y,aWorld.z);
      world(tx,ty,targetH,bWorld);v2.subVectors(bWorld,aWorld).normalize();
      const before=shards.n;needle(aWorld,v2,.68,.12,'#2955db',1);
      needle(aWorld,v2,.53,.068,'#43d4ff',1);
      bWorld.copy(aWorld).addScaledVector(v2,.26);needle(bWorld,v2,.18,.06,'#f4fdff',1);
      if(shards.n>before)coverage.projectileHeads++;
      bWorld.copy(aWorld).addScaledVector(v2,-.65);segment(bWorld,aWorld,.11,'#6034d5',.9);
    }
  }
  function reset(nextRunId=null) {
    effects.length=0;history.clear();hurts.clear();launches.clear();seen.clear();runId=nextRunId;
    hasStaffTip=false;lastMuzzle=-99;
    for(const p of pools){p.n=0;p.mesh.count=0;}
    stats.frames=stats.eventCount=stats.visibleEnemies=stats.visibleModels=stats.frozenEnemies=stats.activeEffects=0;
    stats.drawCalls=stats.triangles=stats.peakDrawCalls=stats.peakTriangles=stats.poolOverflows=0;
    stats.cosmeticBudgetDrops=0;for(const k of COVERAGE_KEYS){coverage[k]=0;peakCoverage[k]=0;}
    stats.lastActualHit=stats.lastChainHit=stats.lastSteam=stats.lastEliteImpact=null;
  }
  function update(snapshot,dt,time,events=[],options={}) {
    if(disposed)return;
    if(options.runId!==undefined&&options.runId!==runId)reset(options.runId);
    latestSnapshotTime=snapshot.time??time??0;visualNow=snapshot.elapsedVisualTime??latestSnapshotTime;
    hasStaffTip=!!options.staffTip;if(hasStaffTip)liveStaffTip.copy(options.staffTip);
    latestPlayer=snapshot.player;aliveMap.clear();for(const e of snapshot.enemies||[])aliveMap.set(e.id,e);
    for(const p of pools)p.n=0;stats.visibleEnemies=stats.visibleModels=stats.frozenEnemies=0;
    for(const k of COVERAGE_KEYS)coverage[k]=0;
    accept(events,options.staffTip);
    for(const e of snapshot.enemies||[]){
      if(e.dead||e.hp<=0)continue;monster(e);stats.visibleEnemies++;
      if((e.elite||e.type==='elite')&&e.mode==='windup'){
        const x=e.warnX??e.x,y=e.warnY??e.y,r=e.attackRadius||1.3,k=clamp((e.attackT||0)/(e.phaseDuration||.75));
        floor(rings,x,y,.026,r,r,C.coral,.8);
        floor(rings,x,y,.027,Math.max(.03,r*k),Math.max(.03,r*k),C.warm,.66);
      }
    }
    projectiles(snapshot,options.staffTip);
    drawTrails();
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i],age=Math.max(0,visualNow-f.born);
      if(age>=f.duration){effects.splice(i,1);continue;}drawFX(f,age);
    }
    for(const e of snapshot.enemies||[]){
      const old=history.get(e.id)||{};Object.assign(old,e);history.set(e.id,old);
    }
    for(const [id,h]of hurts)if(visualNow-h.born>.4)hurts.delete(id);
    for(const [id,l]of launches)if(visualNow-l.born>3)launches.delete(id);
    if(history.size>96)for(const id of history.keys()){if(!aliveMap.has(id))history.delete(id);if(history.size<=64)break;}
    stats.drawCalls=stats.triangles=0;
    for(const p of pools){p.mesh.count=p.n;if(p.n){p.mesh.instanceMatrix.needsUpdate=true;p.mesh.instanceColor.needsUpdate=true;if(p.faded)p.geometry.attributes.visualAlpha.needsUpdate=true;stats.drawCalls++;stats.triangles+=p.n*p.triangles;}}
    coverage.haloInstances=halos.n;for(const k of COVERAGE_KEYS)peakCoverage[k]=Math.max(peakCoverage[k],coverage[k]);
    stats.frames++;stats.activeEffects=effects.length;stats.peakDrawCalls=Math.max(stats.peakDrawCalls,stats.drawCalls);stats.peakTriangles=Math.max(stats.peakTriangles,stats.triangles);
  }
  function snapshot() {
    return {...stats,drawCalls:stats.drawCalls,triangles:Math.round(stats.triangles),
      visualBudget:{...VISUAL_BUDGET,referenceCSSPixels:{...VISUAL_BUDGET.referenceCSSPixels}},
      visualCoverage:{...coverage},peakVisualCoverage:{...peakCoverage},
      visualOpacity:Object.fromEntries(pools.filter(p=>p.faded).map(p=>{
        const a=p.geometry.attributes.visualAlpha.array;let min=1,max=0,sum=0;
        for(let i=0;i<p.n;i++){min=Math.min(min,a[i]);max=Math.max(max,a[i]);sum+=a[i];}
        return[p.name,{count:p.n,min:p.n?min:0,max,mean:p.n?sum/p.n:0}];
      })),
      pools:Object.fromEntries(pools.map(p=>[p.name,{count:p.n,capacity:p.capacity}])),
      lastActualHit:stats.lastActualHit?{...stats.lastActualHit}:null,
      lastChainHit:stats.lastChainHit?{...stats.lastChainHit}:null,
      lastSteam:stats.lastSteam?{...stats.lastSteam,hitIds:stats.lastSteam.hitIds?[...stats.lastSteam.hitIds]:undefined}:null,
      lastEliteImpact:stats.lastEliteImpact?{...stats.lastEliteImpact}:null};
  }
  function dispose() {
    if(disposed)return;disposed=true;group.removeFromParent();
    for(const p of pools){p.geometry.dispose();p.material.dispose();}
    cloudMap.dispose();shadowMap.dispose();spellMap.dispose();reset();
  }
  return {update,snapshot,reset,dispose};
}
