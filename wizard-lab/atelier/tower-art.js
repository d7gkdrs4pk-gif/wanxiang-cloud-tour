import * as THREE from 'three';
import { createClockSovereign } from './clock-sovereign-art.js?v=w19';
import { createChapterArt as createGardenChapters, geometryBatch } from './chapter-art.js?v=w19';
import { createWardCourt } from './ward-court-art.js?v=g1-coffer';
import { BATTLE_RULES, BATTLE_OBSTACLES } from './rules.js?v=w05';

const TAU = Math.PI * 2;
const colors = {
  ink:'#352f4e', slate:'#475269', teal:'#287c82', verdigris:'#4ca99c', water:'#87c6ba',
  red:'#a45166', rose:'#cd7580', brass:'#b77c4c', gold:'#edb870', ivory:'#ffedbe',
  shadow:'#514850', cream:'#dbcaaa', glass:'#77d9e0', purple:'#6e5e9b'
};

function clockFace(batch, x, up, z, radius, face = colors.ink) {
  batch.put(new THREE.CylinderGeometry(radius,radius,.09,28),face,[x,up,z],[Math.PI/2,0,0]);
  batch.ring(x,up,z+.045,radius,.057*radius,colors.gold,[0,0,0]);
  batch.ring(x,up,z+.052,radius*.85,.018*radius,colors.brass,[0,0,0]);
  for(let i=0;i<12;i++){
    const angle = i*TAU/12, long=i%3===0;
    batch.put(new THREE.BoxGeometry((long?.073:.038)*radius,(long?.21:.12)*radius,.035),
      long?colors.ivory:colors.gold,
      [x+Math.sin(angle)*radius*.73,up+Math.cos(angle)*radius*.73,z+.072],[0,0,-angle]);
  }
}

function roof(batch, x, up, z, r, h) {
  const layers = [
    [0,1.03, .11,colors.brass],[.115,1.00,.13,colors.ink],
    [.23,1.02,.75,colors.teal],[.98,.46,.53,colors.verdigris]
  ];
  for (let i=0;i<layers.length;i++) {
    const [bottom,radius,depth,color]=layers[i];
    const top=i===0?1.08:i===1?1.05:i===2?.49:.06;
    batch.put(new THREE.CylinderGeometry(r*top,r*radius,depth*h,8),color,
      [x,up+(bottom+depth*.5)*h,z],[0,Math.PI/8,0],[1,1,.86]);
  }
  // Copper seams follow the raised eight-sided eaves. The finial stays distinct against the sky.
  for(let i=0;i<8;i++){
    const angle=i*TAU/8+Math.PI/8;
    const rib=(radius,height)=>[x+Math.sin(angle)*radius*r,up+height*h+.015,z+Math.cos(angle)*radius*r*.86];
    batch.rod(rib(.98,.29),rib(.49,.98),.017*r,colors.brass,5);
    batch.rod(rib(.49,.98),rib(.055,1.48),.012*r,colors.gold,5);
  }
  batch.put(new THREE.SphereGeometry(.125*r,8,6),colors.gold,[x,up+1.48*h,z]);
  batch.put(new THREE.ConeGeometry(.043*r,.37*h,6),colors.ivory,[x,up+1.69*h,z]);
}

function bell(batch,x,up,z,size,body=colors.gold) {
  const profile=[[.10,0],[.61,0],[.65,.08],[.54,.15],[.45,.32],[.37,.70],
    [.26,.82],[.11,.85]].map(([r,h])=>new THREE.Vector2(r*size,h*size));
  batch.put(new THREE.LatheGeometry(profile,16),body,[x,up,z]);
  batch.ring(x,up+.095*size,z,.60*size,.045*size,colors.ivory);
  batch.ring(x,up+.54*size,z,.404*size,.028*size,colors.brass);
  batch.put(new THREE.SphereGeometry(.15*size,8,6),colors.ink,[x,up-.065*size,z]);
  batch.rod([x,up+.83*size,z],[x,up+1.16*size,z],.045*size,colors.ink);
}

function clockhouse(batch,x,z,scale=1) {
  const p=(a,h,d)=>[x+a*scale,h*scale,z+d*scale];
  const box=(w,h,d,at,col,tilt=0)=>batch.put(new THREE.BoxGeometry(w*scale,h*scale,d*scale),col,p(...at),[0,0,tilt]);
  // The pendulum is hung in a genuinely open arcade between the supporting piers.
  box(4.98,.10,1.96,[0,.06,0],colors.slate);
  box(4.83,.19,1.79,[0,.18,0],colors.shadow);
  box(4.64,.29,1.65,[0,.32,0],colors.cream);
  box(2.19,2.18,.15,[0,1.57,-.51],colors.ink);
  for(const side of [-1,1]) {
    box(.38,2.02,1.26,[side*.84,1.51,0],colors.red);
    box(.12,1.95,.095,[side*.98,1.51,.675],colors.brass);
    box(.47,.21,1.38,[side*.84,.57,0],colors.gold);
    box(.51,.18,1.42,[side*.84,2.48,0],colors.brass);
    batch.curve([p(side*.88,1.80,.67),p(side*.76,2.03,.68),p(side*.48,2.24,.68),p(0,2.37,.68)],.05*scale,colors.gold,8);
    const bx=x+side*1.76*scale;
    for(const post of [-1,1]){
      box(.13,1.37,.14,[side*1.76+post*.44,1.19,.04],colors.teal);
      box(.20,.13,.25,[side*1.76+post*.44,.56,.04],colors.brass);
    }
    bell(batch,bx,.86*scale,z+.06*scale,.66*scale);
    roof(batch,bx,1.85*scale,z,.77*scale,.49*scale);
  }
  box(2.42,.27,1.62,[0,2.57,0],colors.ink);
  box(2.51,.09,1.72,[0,2.72,0],colors.gold);
  box(2.12,1.80,1.38,[0,3.53,0],colors.red);
  for(const side of [-1,1])box(.115,1.68,.13,[side*.98,3.53,.70],colors.brass);
  clockFace(batch,x,3.54*scale,z+.99*scale,.82*scale);
  roof(batch,x,4.40*scale,z,1.57*scale,1.08*scale);
}

function gear(batch,x,h,z,r,color) {
  batch.ring(x,h,z,r*.75,r*.12,color,[0,0,0]);
  for(let i=0;i<8;i++) {
    const a=i*TAU/8;
    batch.put(new THREE.BoxGeometry(.19*r,.31*r,.15*r),color,
      [x+Math.sin(a)*r*.88,h+Math.cos(a)*r*.88,z],[0,0,-a]);
    if(i%2===0)batch.rod([x,h,z],[x+Math.sin(a)*r*.67,h+Math.cos(a)*r*.67,z],.065*r,color,5);
  }
  batch.put(new THREE.SphereGeometry(r*.18,8,5),colors.gold,[x,h,z]);
}

function hourPost(batch,x,z,size=1) {
  const cyl=(t,b,h,up,c,n=8)=>batch.put(new THREE.CylinderGeometry(t*size,b*size,h*size,n),c,[x,up*size,z]);
  cyl(.40,.47,.16,.09,colors.slate);cyl(.35,.41,.15,.23,colors.gold);
  cyl(.26,.33,.66,.63,colors.teal);
  cyl(.33,.26,.105,.99,colors.brass);cyl(.23,.23,.18,1.12,colors.ink);
  batch.ring(x,1.50*size,z,.33*size,.044*size,colors.gold,[0,0,0]);
  batch.put(new THREE.OctahedronGeometry(1),colors.glass,[x,1.50*size,z],[0,.40,.14],[.14*size,.25*size,.09*size]);
}

function sceneGeometry(material) {
  const batch=geometryBatch();
  clockhouse(batch,0,-6.5);
  // Two smaller bell kiosks occupy the distant solid greenhouse foundations.
  for(const [x,z] of [[12,-16],[-12,15]]) {
    for(const side of [-1,1]){
      batch.put(new THREE.CylinderGeometry(.13,.18,1.83,8),colors.teal,[x+side*.69,1.08,z]);
    }
    batch.put(new THREE.CylinderGeometry(1.35,1.53,.24,8),colors.slate,[x,.12,z]);
    bell(batch,x,.75,z,.93);
    roof(batch,x,1.91,z,1.35,.75);
  }
  for(const [x,z,size] of [[-2.4,-.8,1],[2.4,1,1],[11.5,-3.8,2]])hourPost(batch,x,z,size);
  gear(batch,-.45,2.18,-6.16,.25,colors.gold);
  gear(batch,.01,2.28,-6.15,.21,colors.brass);
  return batch.finish('钟楼、铃亭与水晶时标',material);
}

function clockwork(material) {
  const hands=geometryBatch();
  for(const [angle,length,width,color] of [[-.83,.43,.082,colors.gold],[.42,.62,.056,colors.ivory]]) {
    hands.rod([0,0,0],[Math.sin(angle)*length,Math.cos(angle)*length,.015],width,color,5);
  }
  hands.put(new THREE.SphereGeometry(.103,10,6),colors.rose,[0,0,.043]);
  const handMesh=hands.finish('钟楼表针',material);
  handMesh.position.set(0,3.54,-5.38);
  const pendulum=geometryBatch();
  pendulum.rod([0,0,0],[0,-1.03,0],.043,colors.gold);
  pendulum.ring(0,-1.12,0,.25,.055,colors.gold,[0,0,0]);
  pendulum.put(new THREE.OctahedronGeometry(1),colors.glass,[0,-1.12,.012],[0,.3,0],[.19,.23,.10]);
  const pendulumMesh=pendulum.finish('摆轮',material);
  pendulumMesh.position.set(0,2.37,-6.02);
  return {hands:handMesh,pendulum:pendulumMesh};
}

// The floor texture is drawn in world coordinates, including shadows cast toward
// the lower right by the same upper-left key light that illuminates the models.
function paintedCourt() {
  const field=BATTLE_RULES.bounds;
  const width=field.maxX-field.minX+8, depth=field.maxY-field.minY+10;
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=800;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(canvas.width/width,0,0,canvas.height/depth,canvas.width/2,canvas.height/2);
  ctx.fillStyle='#84758d';ctx.fillRect(-width/2,-depth/2,width,depth);
  // Four cool mosaic courts are linked by a continuous limestone processional walk.
  for(let row=-14;row<=14;row++) for(let col=-13;col<=13;col++) {
    const x=(col+(row%2)*.5)*2.13,z=row*2.14;
    const tint=Math.round(5*Math.sin(col*.81+row*1.24));
    ctx.fillStyle='rgb('+[140+tint,133+tint,155+tint].join(',')+')';
    ctx.fillRect(x+.024,z+.022,2.09,2.11);
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  function path(points,c,w) {
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
  }
  for(const [pts,w] of [[[[0,-26],[0,24]],6.5],[[[-19,4.3],[-8,4.3],[0,2.2],[9,.6],[19,.6]],4.5],
    [[[-13,16],[-7,12],[0,6],[7,-2],[11,-15],[16,-22]],4]]) {
    path(pts,'#847f91',w+.72);path(pts,'#b2a1a0',w+.34);path(pts,'#c8b9af',w);
  }
  function dial(x,z,r,center,outline,ticks) {
    ctx.save();ctx.translate(x,z);
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=center;ctx.fill();
    for(const [rad,weight] of [[r,.11],[r-.29,.055],[r*.63,.045]]){
      ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.lineWidth=weight;ctx.strokeStyle=outline;ctx.stroke();
    }
    for(let i=0;i<ticks;i++){
      const a=i*TAU/ticks,s=Math.sin(a),c=Math.cos(a),long=i%3===0;
      path([[s*(r-.38),c*(r-.38)],[s*(r-(long?.83:.58)),c*(r-(long?.83:.58))]],outline,long?.14:.065);
    }
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
      ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(0,-r*.45);
      ctx.lineTo(r*.062,-r*.10);ctx.lineTo(0,-r*.17);ctx.lineTo(-r*.058,-r*.10);
      ctx.closePath();ctx.fillStyle=outline;ctx.fill();ctx.restore();
    }
    ctx.restore();
  }
  dial(0,2.35,4.44,'#c9b9aa','#a58e85',24);
  dial(10.7,-4.65,4.25,'#99aba6','#7c8c91',20);
  dial(-11.9,13.7,4.75,'#b3a4ad','#998493',20);
  dial(4,17,3.32,'#adb0a4','#918e87',16);
  // Flush, inset brass rosettes pick out the corners of the pavement between the larger dials.
  for(const [x,z] of [[-5.3,-4.3],[5.4,-4.9],[4.4,8.6],[-6.2,8.4],[-10.4,-13.4],[12.4,12.8]]) {
    ctx.save();ctx.translate(x,z);ctx.rotate(Math.PI/4);
    ctx.fillStyle='#827d94';ctx.fillRect(-.66,-.66,1.32,1.32);
    ctx.lineWidth=.062;ctx.strokeStyle='#b8a797';ctx.strokeRect(-.58,-.58,1.16,1.16);
    ctx.beginPath();ctx.arc(0,0,.27,0,TAU);ctx.stroke();
    ctx.restore();
  }
  // Subtle irregular slab seams. Keep the combat floor quiet enough to read the ringing band.
  ctx.lineWidth=.034;ctx.strokeStyle='#726a7b3a';ctx.beginPath();
  for(let row=-13;row<13;row++) {
    const z=row*2.3;
    for(let col=-11;col<=11;col++) {
      const x=(col+(row%2)*.5)*2.35;
      ctx.moveTo(x,z);ctx.lineTo(x+.07,z+2.3);
    }
    ctx.moveTo(-width*.5,z);ctx.lineTo(width*.5,z+.026*Math.cos(row));
  }
  ctx.stroke();
  function shade(x,z,rx,rz,power) {
    ctx.save();ctx.translate(x,z);ctx.scale(rx,rz);
    const fade=ctx.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'rgba(48,43,67,'+power+')');fade.addColorStop(.50,'rgba(48,43,67,'+(power*.65)+')');
    fade.addColorStop(1,'rgba(48,43,67,0)');
    ctx.fillStyle=fade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const o of BATTLE_OBSTACLES) {
    shade(o.x+.20,o.y+.22,o.r*1.65,o.r*1.35,.48);
    shade(o.x+.52*o.r,o.y+.69*o.r,o.r*1.75,o.r*1.55,.24);
  }
  // Cast shadow from the arcade's raised eaves stretches beyond its contact shadow.
  shade(.96,-5.12,2.50,1.71,.36);
  const texture=new THREE.CanvasTexture(canvas);
  texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

function kingCostume(material) {
  const b=geometryBatch();
  b.put(new THREE.ConeGeometry(.93,1.47,9),colors.teal,[0,.87,-.01],[0,.22,0],[1,1,.82]);
  const sides=[[-1,.74,1.47],[1,.56,1.66]];
  for(const [s,r,h] of sides) {
    bell(b,s*.78,h-.52,0,r,s===-1?colors.brass:colors.gold);
    b.rod([s*.48,1.30,0],[s*.75,h+.05,.03],.105,colors.ink);
  }
  clockFace(b,0,1.67,.52,.55,colors.ink);
  b.rod([0,1.64,.63],[.19,1.89,.63],.055,colors.ivory);
  b.rod([0,1.64,.63],[-.16,1.69,.63],.061,colors.rose);
  for(let i=-1;i<=1;i++) {
    b.put(new THREE.ConeGeometry(.19,.42+((i===0)?.18:0),5),colors.gold,[i*.28,2.22+(i===0?.06:0),.03],[0,0,-i*.26]);
  }
  b.put(new THREE.OctahedronGeometry(.13),colors.glass,[0,2.58,.03]);
  b.ring(0,1.67,-.09,.72,.064,colors.brass,[0,0,0]);
  return b.finish('失拍钟王 · 钟面与偏冠',material);
}

function keeperCostume(material) {
  const b=geometryBatch();
  // An asymmetric fork carries two full bell faces, a silhouette unlike the single dial king.
  for(const s of [-1,1]) {
    const y=s<0?.89:1.14;
    b.rod([0,.40,0],[s*.42,y,0],.09,colors.teal);
    bell(b,s*.37,y-.24,.05,.62,s<0?colors.red:colors.verdigris);
    for(const off of [-.11,.11])b.put(new THREE.SphereGeometry(.052,8,5),colors.ink,[s*.37+off,y-.034,.34]);
    b.ring(s*.37,y+.38,.04,.124,.033,colors.gold,[0,0,s*.18]);
  }
  b.put(new THREE.OctahedronGeometry(.14),colors.gold,[0,.69,.29]);
  return b.finish('双面司钟 · 高低双铃',material);
}

function shieldParts() {
  const group=new THREE.Group();
  const bubble=new THREE.Mesh(new THREE.SphereGeometry(.86,28,18),new THREE.ShaderMaterial({
    vertexShader:`varying float facing;
      void main(){
        facing=abs(normalize(normalMatrix*normal).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`varying float facing;
      void main(){
        float edge=1.0-smoothstep(.04,.50,facing);
        float bright=smoothstep(.09,.23,facing)*(1.0-smoothstep(.23,.39,facing));
        vec3 tint=mix(vec3(.003,.105,.16),vec3(.21,.97,.81),bright);
        gl_FragColor=vec4(tint,.065+.90*edge);
        #include <colorspace_fragment>
      }`,
    side:THREE.FrontSide,transparent:true,depthWrite:false
  }));
  bubble.position.y=.86;bubble.scale.set(1,1.33,.93);
  group.add(bubble);
  const trim=geometryBatch(),trimMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
  // Armillary guard rails have an ink silhouette and an inner glint on pale stone.
  for(const [tilt,turn] of [[.88,.36],[-.92,-.50]]) {
    const rot=[tilt,.38,turn];
    trim.put(new THREE.TorusGeometry(.77,.047,6,36,Math.PI*1.66),'#136d76',[0,.89,0],rot);
    trim.put(new THREE.TorusGeometry(.77,.019,5,22,Math.PI*.70),'#aaf4ce',[0,.92,.026],rot);
  }
  // The portable pendulum sigil is held off the shoulder, clear of the caster's face.
  trim.put(new THREE.OctahedronGeometry(1),'#176570',[.69,1.38,.12],[0,0,-.18],[.15,.24,.10]);
  trim.put(new THREE.OctahedronGeometry(1),'#ffdd87',[.68,1.39,.17],[0,0,-.18],[.084,.155,.077]);
  group.add(trim.finish('护心钟摆 · 双轨与摆锤',trimMaterial));
  group.visible=false;
  return group;
}

function waveArt() {
  const group=new THREE.Group();
  function band(color,segments,breaking) {
    const pos=new Float32Array(segments*6*3),normal=[];
    for(let i=0;i<segments;i++) {
      const a=TAU*i/segments,b=TAU*(i+(breaking?.68:1))/segments;
      for(const [angle,outer] of [[a,0],[a,1],[b,0],[b,0],[a,1],[b,1]])
        normal.push([Math.sin(angle),Math.cos(angle),outer]);
    }
    const geo=new THREE.BufferGeometry(),attribute=new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position',attribute);
    const mat=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false,forceSinglePass:true});
    const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=4;
    group.add(mesh);
    return (inside,outside,opacity,tint)=>{
      mat.color.set(tint);mat.opacity=opacity;mesh.visible=opacity>.01;
      for (let i=0;i<normal.length;i++) {
        const [s,c,outer]=normal[i],r=outer?outside:Math.max(0,inside);
        attribute.setXYZ(i,s*r,0,c*r);
      }
      attribute.needsUpdate=true;
    };
  }
  const fill=band('#e08259',48,false), edge=band('#ffdd80',48,true);
  return {group,update(r) {
    group.position.set(r.x,.051,r.y);
    const second=r.beat===2, third=r.beat===3 && r.relocked;
    if(r.phase==='warning') {
      // Mark the new launch circle when the final beat changes centre.
      if(third) fill(r.minRadius-.075,r.minRadius+.075,.84,'#d7903e');
      else fill(r.maxRadius-.065,r.maxRadius+.035,.30,second?'#a34c8d':'#925736');
      edge(r.maxRadius-.13,r.maxRadius+.06,.66+.31*r.progress,third?'#fff8c1':second?'#ff99c3':'#ffe6a3');
    } else {
      const inner=r.radius-r.halfWidth,outer=r.radius+r.halfWidth;
      fill(inner,outer,.71,third?'#bb7134':second?'#ca518c':'#e48548');
      edge(Math.max(inner,outer-.095),outer,.98,third?'#fff8c1':second?'#ffdbf5':'#fff1a9');
    }
  }};
}

export function createChapterArt({scene,toWorld,softwareRendering=false}) {
  const old=createGardenChapters({scene,toWorld,softwareRendering});
  const garden=scene.getObjectByName('W05_connected_rainbow_gardens');
  const oldFloor=scene.getObjectByName('continuous_low_contrast_garden_floor');
  const root=new THREE.Group();root.name='倒影钟楼';
  root.position.copy(garden.position);root.quaternion.copy(garden.quaternion);
  root.visible=false;scene.add(root);
  let chapter=1,scenery,pendulum,hands,shield,king,keeper,originalBackground,originalGardenVisible;
  const clockMagic=createClockSovereign(root,geometryBatch);
  let rings=[],visibleRoles=[],shieldVisible=false,visibleRings=0,kingRings=0;
  const courts=new Map(), wardParent=new THREE.Group();
  wardParent.position.copy(garden.position);wardParent.quaternion.copy(garden.quaternion);scene.add(wardParent);
  function build() {
    const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    const floor=new THREE.Mesh(oldFloor.geometry,new THREE.MeshLambertMaterial({map:paintedCourt()}));
    floor.name='时盘拼石庭院';floor.position.y=oldFloor.position.y;floor.receiveShadow=!softwareRendering;root.add(floor);
    scenery=sceneGeometry(material);scenery.castShadow=!softwareRendering;scenery.receiveShadow=!softwareRendering;root.add(scenery);
    ({pendulum,hands}=clockwork(material));root.add(pendulum,hands);
    keeper=keeperCostume(material);king=kingCostume(material);shield=shieldParts();root.add(keeper,king,shield);
    keeper.visible=king.visible=false;
  }
  function setChapter(number) {
    if(chapter===number)return;
    const previousCourt=courts.get(chapter);
    if(previousCourt)previousCourt.root.visible=false;
    if(chapter===3) {
      root.visible=false;garden.visible=originalGardenVisible;scene.background=originalBackground;
      for(const r of rings)r.group.visible=false;
      kingRings=clockMagic.update([],null);
      keeper.visible=king.visible=shield.visible=false;shieldVisible=false;visibleRings=0;visibleRoles=[];
    }
    chapter=number;
    old.setChapter(number===3?1:number);
    if(chapter===3) {
      if(!scenery)build();
      originalGardenVisible=garden.visible;originalBackground=scene.background;
      garden.visible=false;root.visible=true;scene.background=new THREE.Color('#c5bfcc');
    }
  }
  function update(s,time=s.time) {
    const expedition=s.chapterInfo?.exploration;
    const wardRun=Boolean(expedition?.seals?.[0]?.guardTotal);
    if(wardRun && !courts.has(chapter))courts.set(chapter,createWardCourt(wardParent,geometryBatch,expedition,chapter));
    courts.get(chapter)?.update(s);
    if(chapter!==3){old.update(s,time);return;}
    const tower=s.chapterInfo?.tower;
    hands.rotation.z=-time*.18;
    pendulum.rotation.z=Math.sin(time*2.7)*.295;
    visibleRoles=[];keeper.visible=king.visible=false;
    let kingId=null;
    for(const e of s.enemies) {
      if(e.dead)continue;
      const costume=e.chapterRole==='bell-keeper'?keeper:e.chapterRole==='bell-king'?king:null;
      if(!costume)continue;
      if(costume===king)kingId=e.id;
      if(wardRun){visibleRoles.push(e.chapterRole);continue;}
      costume.position.set(e.x,.025*Math.abs(Math.sin(time*5+e.id)),e.y);
      costume.scale.setScalar(Math.max(.12,1-(e.spawnT||0)/.35));
      costume.rotation.z=Math.sin(time*3+e.id)*.044;
      costume.visible=true;visibleRoles.push(e.chapterRole);
    }
    const ended=['won','lost','retired'].includes(s.phase);
    const active=ended?[]:(tower?.rings||[]);
    kingRings=clockMagic.update(active,kingId);
    let ordinary=0;
    for(const r of active) {
      if(r.ownerId===kingId)continue;
      if(!rings[ordinary]){
        const ring=waveArt();rings.push(ring);root.add(ring.group);
      }
      rings[ordinary].group.visible=true;rings[ordinary++].update(r);
    }
    for(let i=ordinary;i<rings.length;i++)rings[i].group.visible=false;
    visibleRings=active.length;
    shield.visible=shieldVisible=Boolean(tower?.shield && !ended);
    if(shield.visible) {
      shield.position.set(s.player.x,0,s.player.y);
      shield.rotation.y=.30*Math.sin(time*2.3);
    }
  }
  function dispose() {
    setChapter(1);
    const geometries=new Set(),materials=new Set();
    root.traverse(o=>{if(o.isMesh){if(o.geometry!==oldFloor.geometry)geometries.add(o.geometry);materials.add(o.material);}});
    for(const g of geometries)g.dispose();
    for(const m of materials){m.map?.dispose();m.dispose();}
    root.removeFromParent();old.dispose();
    for(const court of courts.values())court.dispose();wardParent.removeFromParent();
  }
  return {setChapter,update,dispose,snapshot:()=>chapter!==3?({...old.snapshot(),...(courts.get(chapter)?.snapshot()?{exploration:courts.get(chapter).snapshot()}:{})}):({
    exploration:courts.get(chapter)?.snapshot()||null,
    chapter:3,visible:root.visible,eliteRoles:[...visibleRoles],ringCount:visibleRings,kingClockDials:kingRings,shieldVisible,
    clockhouseTriangles:scenery.geometry.attributes.position.count/3
  })};
}
