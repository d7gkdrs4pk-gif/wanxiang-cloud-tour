import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Coordinates below follow the garden's ground plane: X across the screen,
// Y vertical, Z along the path. All raised fixtures sit on existing colliders.
const TAU = 2 * Math.PI;
const C = {
  base:'#323b59', enamel:'#405d7b', jade:'#457e83', copper:'#a86e52', gold:'#dfa971',
  edge:'#ecd396', darkGlass:'#4b507f', iris:'#7c74b6', violet:'#a78bc8',
  blue:'#779eca', aqua:'#82d9d3', pearl:'#e3e6bf', pink:'#cc91af'
};

export function geometryBatch() {
  const parts = [];
  const transform = new THREE.Object3D();
  function put(geometry,color,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if(g !== geometry) geometry.dispose();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    if(!g.attributes.normal) g.computeVertexNormals();
    transform.position.fromArray(position);
    transform.rotation.set(...rotation);
    transform.scale.fromArray(scale);
    transform.updateMatrix();
    g.applyMatrix4(transform.matrix);
    const rgb = new THREE.Color(color), count = g.attributes.position.count;
    const colors = new Float32Array(count*3);
    for(let i=0;i<count;i++) rgb.toArray(colors,i*3);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(g);
  }
  function rod(a,b,radius,color,segments=8) {
    const from = new THREE.Vector3(...a), delta = new THREE.Vector3(...b).sub(from);
    const g = new THREE.CylinderGeometry(radius,radius,delta.length(),segments);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()));
    g.translate(...from.addScaledVector(delta,.5).toArray());
    put(g,color);
  }
  function curve(points,radius,color,divisions=14) {
    const spline = new THREE.CatmullRomCurve3(points.map(a=>new THREE.Vector3(...a)));
    put(new THREE.TubeGeometry(spline,divisions,radius,6,false),color);
  }
  function ring(x,up,z,radius,thickness,color,rotation=[Math.PI/2,0,0],scale=[1,1,1]) {
    put(new THREE.TorusGeometry(radius,thickness,6,24),color,[x,up,z],rotation,scale);
  }
  function panel(corners,color) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(corners.flat(),3));
    g.setIndex(corners.length===3 ? [0,1,2] : [0,1,2,0,2,3]);
    g.computeVertexNormals();
    put(g,color);
  }
  function finish(name,material) {
    const result = mergeGeometries(parts);
    for(const g of parts) g.dispose();
    parts.length=0;
    const mesh = new THREE.Mesh(result,material);
    mesh.name=name;
    return mesh;
  }
  return {put,rod,curve,ring,panel,finish};
}

// An enamel dome in six stained-glass bays replaces the rainbow roof silhouette.
// Each cut pane has a copper spine and a small contrasting jewel.
function glassRoof(batch,x,z,scale=1) {
  const p=(a,h,d)=>[x+a*scale,h*scale,z+d*scale];
  function rib(a,end) {
    const angle=a*Math.PI/6;
    return p(-2.68*Math.cos(angle),1.66+1.65*Math.sin(angle),end);
  }
  for(let i=0;i<6;i++) {
    const a=rib(i,-.96),b=rib(i,1),c=rib(i+1,1),d=rib(i+1,-.96);
    batch.panel([a,b,c,d],[C.darkGlass,C.iris,C.blue,C.violet,C.blue,C.darkGlass][i]);
    const center=a.map((v,k)=>(v+b[k]+c[k]+d[k])/4);
    center[1]+=.024;
    const over=(u,v)=>u.map((n,k)=>n+(v[k]-n)*.59);
    batch.panel([over(center,a),over(center,b),over(center,c),over(center,d)],i%2?C.iris:C.blue);
    batch.rod(a,b,.038*scale,C.copper);
    batch.rod(b,c,.055*scale,C.edge);
    batch.rod(a,d,.045*scale,C.gold);
  }
  const face=p(0,1.33,1.13);
  batch.ring(...face,.57*scale,.074*scale,C.gold,[0,0,0]);
  batch.put(new THREE.CylinderGeometry(.56*scale,.56*scale,.09*scale,20),C.darkGlass,face,[Math.PI/2,0,0]);
  const bolt=[[.11,.47],[-.29,-.02],[-.045,-.01],[-.16,-.45],[.31,.13],[.07,.09]];
  const shape=new THREE.Shape(bolt.map(([a,b])=>new THREE.Vector2(a*scale,b*scale)));
  batch.put(new THREE.ShapeGeometry(shape),C.pearl,[face[0],face[1],face[2]+.058*scale]);
  for(const side of[-1,1]) {
    const start=p(side*2.21,.43,1.01), elbow=p(side*2.21,1.45,1.01),tip=p(side*1.74,1.72,1.01);
    batch.rod(start,elbow,.065*scale,C.copper);
    batch.rod(elbow,tip,.056*scale,C.gold);
  }
}

function coilMast(batch,x,z,height,baseY=0) {
  const s=height/2.24, y=v=>baseY+v*s;
  const cyl=(top,bottom,h,level,color,n=10)=>
    batch.put(new THREE.CylinderGeometry(top*s,bottom*s,h*s,n),color,[x,y(level),z]);
  cyl(.32,.43,.21,.13,C.base);
  cyl(.27,.31,.26,.34,C.copper);
  cyl(.15,.2,1.05,.97,C.enamel);
  for(let i=0;i<3;i++){
    const yy=.60+i*.26;
    cyl(.22,.16,.12,yy,C.blue);
    batch.ring(x,y(yy+.045),z,.215*s,.036*s,C.gold);
  }
  cyl(.086,.12,.75,1.66,C.copper);
  // The two curved tines cradle the cut glass, leaving negative space around it.
  for(const side of[-1,1]) {
    batch.curve([[x,y(1.29),z],[x+side*.29*s,y(1.54),z],[x+side*.30*s,y(1.88),z],
      [x+side*.16*s,y(2.02),z]],.046*s,C.gold,10);
  }
  batch.put(new THREE.OctahedronGeometry(1),C.aqua,[x,y(1.87),z],[0,.40,0],[.20*s,.35*s,.17*s]);
  cyl(.018,.067,.20,2.18,C.pearl,8);
}

function groundConduit(batch) {
  // Flush copper inlay follows the two existing branches of the center path.
  for(const side of[-1,1]) {
    const points=[[side*.78,2.5],[side*.81,.0],[side*1.53,-2.42],[side*3.46,-4.74],
      [side*4.64,-6.42],[side*3.87,-8.81],[side*1.71,-10.62],[side*.9,-12.7]];
    const curve = new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,.002,z)));
    const samples=curve.getPoints(36);
    for(let i=0;i<samples.length-1;i++) {
      const a=samples[i],b=samples[i+1],d=b.clone().sub(a).normalize();
      const w=.03, v=[d.z*w,0,-d.x*w];
      const pt=(p,n)=>[p.x+n*v[0],.003,p.z+n*v[2]];
      batch.panel([pt(a,-1),pt(a,1),pt(b,1),pt(b,-1)],C.copper);
    }
    for(const t of [.18,.59,.89]) {
      const p=curve.getPoint(t);
      batch.ring(p.x,.013,p.z,.16,.028,C.gold);
      batch.put(new THREE.CylinderGeometry(.105,.105,.011,8),C.jade,[p.x,.012,p.z]);
    }
  }
}

function scenery(material) {
  const batch=geometryBatch(), z=-6.5;
  glassRoof(batch,0,z);
  glassRoof(batch,12,-16,.60);
  glassRoof(batch,-12,15,.60);
  // Collector and return coils stand on the two solid ends of the glasshouse.
  for(const side of[-1,1]) {
    const x=side*2.12;
    coilMast(batch,x,z,2.1,2.52);
    batch.curve([[x,4.42,z],[side*1.42,4.12,z-.26],[side*.7,3.96,z-.30],[0,4.04,z-.27]],
        .032,C.base,12);
    batch.ring(x,2.72,z,.30,.055,C.gold);
  }
  // A calibrated celestial dial on a tripod is visible even from the arrival path.
  batch.rod([-.40,3.17,z],[0,3.80,z],.072,C.copper);
  batch.rod([.40,3.17,z],[0,3.80,z],.072,C.copper);
  batch.ring(0,3.94,z,.55,.067,C.gold,[.09,0,.22]);
  batch.ring(0,3.94,z,.48,.04,C.copper,[.21,1,.22]);
  batch.put(new THREE.OctahedronGeometry(1),C.aqua,[0,3.94,z],[.10,0,.3],[.23,.33,.20]);
  for(const [x,y] of [[-2.4,-.8],[2.4,1]])coilMast(batch,x,y,1.7,.60);
  coilMast(batch,11.5,-3.8,3.10,.20);
  groundConduit(batch);
  return batch.finish('storm_greenhouse_copper_instruments',material);
}

function regalia(role,material) {
  const b=geometryBatch();
  if(role==='summoner') {
    // Broad fluted bell with two hanging clappers, attached to the head of the spore mother.
    const profile=[[.12,.65],[.44,.69],[.48,.77],[.43,.80],[.30,.98],[.22,1.13],[.13,1.15]];
    b.put(new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),12),C.copper);
    b.ring(0,.74,0,.46,.046,C.gold);
    b.ring(0,1.21,0,.11,.036,C.gold,[0,0,.2]);
    for(const side of[-1,1]){
      b.rod([side*.38,.75,0],[side*.56,.51,.02],.03,C.gold);
      b.put(new THREE.IcosahedronGeometry(.099,0),C.aqua,[side*.56,.48,.02]);
    }
  } else if(role==='charger') {
    b.put(new THREE.IcosahedronGeometry(1,0),C.enamel,[0,.53,.1],[0,0,0],[.35,.23,.30]);
    for(const side of[-1,1]){
      b.curve([[side*.17,.57,.08],[side*.38,.77,.08],[side*.48,.92,.21],[side*.45,1.04,.34]],.065,C.violet,8);
      b.rod([side*.40,.82,.12],[side*.62,.94,.11],.043,C.aqua);
      b.put(new THREE.ConeGeometry(.064,.22,5),C.pearl,[side*.45,1.10,.37],[.41,0,-side*.18]);
    }
    b.put(new THREE.OctahedronGeometry(1),C.aqua,[0,.64,.37],[.25,0,0],[.14,.18,.08]);
  } else if(role==='reflection') {
    // Splinters repeat one of the guardian's mirror leaves at the minion's scale.
    b.put(new THREE.OctahedronGeometry(1),C.gold,[0,.63,-.07],[0,0,.23],[.37,.51,.13]);
    b.put(new THREE.OctahedronGeometry(1),C.blue,[0,.64,.035],[0,0,.23],[.31,.44,.095]);
    b.rod([-.16,.53,.11],[.15,.81,.11],.026,C.pearl,5);
  } else {
    // Mirror leaves form a fanned collar behind the final guardian's face.
    for(let i=-2;i<=2;i++) {
      const angle=i*.42,x=Math.sin(angle)*1.02,up=1.24+Math.cos(angle)*.67,z=-.27;
      b.put(new THREE.OctahedronGeometry(1),C.gold,[x,up,z],[0,0,-angle],[.36,.73,.14]);
      b.put(new THREE.OctahedronGeometry(1),i%2?C.violet:C.aqua,[x,up,z+.09],[0,0,-angle],[.285,.62,.11]);
    }
    b.ring(0,1.73,-.38,.83,.055,C.gold,[.09,0,0]);
  }
  return b.finish('chapter_enemy_'+role,material);
}

function chargeLane() {
  const group=new THREE.Group(), positions=[],indices=[];
  const quad=(corners)=>{
    const start=positions.length/3;
    positions.push(...corners.flat());
    indices.push(start,start+1,start+2,start,start+2,start+3);
  };
  for(const x of [-1,.92])quad([[x,0,0],[x+.08,0,0],[x+.08,0,1],[x,0,1]]);
  for(const z of [.08,.37,.66]) {
    for(const side of[-1,1])quad([[.60*side,0,z],[.60*side,0,z+.048],[0,0,z+.13],[0,0,z+.076]]);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  const ink=new THREE.MeshBasicMaterial({color:'#ffb765',side:THREE.DoubleSide,depthWrite:false});
  const lines=new THREE.Mesh(geo,ink);
  const wash=new THREE.Mesh(new THREE.PlaneGeometry(2,1),new THREE.MeshBasicMaterial({
    color:'#bb5677',side:THREE.DoubleSide,transparent:true,opacity:.24,depthWrite:false
  }));
  wash.geometry.rotateX(-Math.PI/2);
  wash.position.set(0,-.003,.5);
  group.add(wash,lines);group.visible=false;
  return group;
}

function stormTurf(source) {
  // Preserve the hand-shaped forks, spatial shading and baked planter contacts
  // from the original texture. The warmer stone becomes blue-grey ceramic.
  const old=source.image, pixels=new Uint8Array(old.data.length);
  for(let i=0;i<pixels.length;i+=4) {
    const r=old.data[i],g=old.data[i+1],b=old.data[i+2];
    const grass=Math.min(1,Math.max(0,(g-r+1)/14));
    const green=g/165, stone=r/217;
    pixels[i]=Math.min(255,(80*green+(r-b)*.22)*grass+143*stone*(1-grass));
    pixels[i+1]=Math.min(255,132*green*grass+160*stone*(1-grass));
    pixels[i+2]=Math.min(255,(134*green+(b-r)*.35)*grass+177*stone*(1-grass));
    pixels[i+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,old.width,old.height,THREE.RGBAFormat);
  texture.colorSpace=source.colorSpace;
  texture.magFilter=source.magFilter;
  texture.minFilter=source.minFilter;
  texture.needsUpdate=true;
  return texture;
}

export function createChapterArt({scene,toWorld}) {
  const root=new THREE.Group();
  root.name='storm_greenhouse_chapter';
  root.position.copy(toWorld(0,0,0));
  const right=toWorld(1,0,0).sub(root.position).normalize();
  const down=toWorld(0,1,0).sub(root.position).normalize();
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),down));
  root.visible=false;
  scene.add(root);

  let chapter=1,material,outline,lane,turf,originalMap,sceneryMesh,background;
  let shown=[],lastCharge=null;
  const roles={}, reflections=[], tints=new Map(), pavers=[];
  const staticTint=new THREE.Color();
  const floor=scene.getObjectByName('continuous_low_contrast_garden_floor');
  function build() {
    material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    sceneryMesh=scenery(material);
    root.add(sceneryMesh);
    outline=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    for(const role of ['summoner','charger','warden']){
      roles[role]=regalia(role,outline);
      roles[role].visible=false;
      root.add(roles[role]);
    }
    const shard=regalia('reflection',outline);
    for(let i=0;i<4;i++) {
      const copy=i===0?shard:shard.clone();
      copy.visible=false;reflections.push(copy);root.add(copy);
    }
    lane=chargeLane();
    root.add(lane);
    const garden=scene.getObjectByName('W05_connected_rainbow_gardens');
    garden?.traverse(node=>{
      if(!node.name.startsWith('garden_cell_'))return;
      if(!tints.has(node.material))tints.set(node.material,node.material.color.clone());
      // Warm limestone in the old map would read as white stepping-stones on
      // the new blue path. Reglaze just the low, pale paving faces.
      const g=node.geometry, old=g.attributes.color, pos=g.attributes.position;
      let glazed;
      for(let i=0;i<old.count;i++) {
        const h=pos.getY(i), red=old.getX(i), green=old.getY(i), blue=old.getZ(i);
        if(h<-.042 || h>.012 || red<.55 || red<green || green<blue)continue;
        glazed??=old.clone();
        staticTint.set('#9eacbd').multiplyScalar(.70+.36*red);
        glazed.setXYZ(i,staticTint.r,staticTint.g,staticTint.b);
      }
      if(glazed)pavers.push({g,old,glazed});
    });
    if(floor?.material.map?.image?.data) {
      originalMap=floor.material.map;
      turf=stormTurf(originalMap);
    }
    background=scene.background;
  }
  function setChapter(number) {
    if(number===chapter)return;
    chapter=number;
    if(chapter===2 && !material)build();
    root.visible=chapter===2;
    if(!material)return;
    if(turf)floor.material.map=root.visible?turf:originalMap;
    for(const [surface,original] of tints) {
      surface.color.copy(original);
      if(root.visible)surface.color.multiplyScalar(.88);
    }
    for(const {g,old,glazed} of pavers)g.setAttribute('color',root.visible?glazed:old);
    scene.background=root.visible?new THREE.Color('#bdc8d3'):background;
    for(const item of Object.values(roles))item.visible=false;
    for(const copy of reflections)copy.visible=false;
    lane.visible=false;
    shown=[];lastCharge=null;
  }
  function update(s,time=s.time) {
    if(!root.visible)return;
    for(const item of Object.values(roles))item.visible=false;
    for(const copy of reflections)copy.visible=false;
    shown=[];lastCharge=null;
    let reflectionCount=0;
    const charge=s.chapterInfo?.charge;
    for(const enemy of s.enemies) {
      if(enemy.dead)continue;
      const role=enemy.chapterRole;
      const object=role==='reflection'?reflections[reflectionCount++]:roles[role];
      if(!object)continue;
      object.visible=true;
      object.position.set(enemy.x,.024*Math.abs(Math.sin(time*6+enemy.id)),enemy.y);
      object.scale.setScalar(1-Math.min(.8,Math.max(0,(enemy.spawnT||0)/.32)));
      if(role==='charger') {
        const aimed=charge?.enemyId===enemy.id;
        const dx=aimed?charge.toX-charge.fromX:s.player.x-enemy.x;
        const dz=aimed?charge.toY-charge.fromY:s.player.y-enemy.y;
        object.rotation.y=Math.atan2(dx,dz);
      }
      shown.push(role);
    }
    lane.visible=Boolean(charge) && s.phase==='play';
    if(lane.visible) {
      const dx=charge.toX-charge.fromX, dz=charge.toY-charge.fromY;
      lane.position.set(charge.fromX,.043,charge.fromY);
      lane.rotation.y=Math.atan2(dx,dz);
      lane.scale.set(charge.radius,1,Math.hypot(dx,dz));
      const dash=charge.phase==='dash',progress=1-charge.remaining/charge.duration;
      lane.children[0].material.opacity=dash?.40:.20+.14*progress;
      lane.children[1].material.color.set(dash?'#ffedbd':'#ffad5c');
      lastCharge=charge.phase;
    }
  }
  function dispose() {
    setChapter(1);
    const geometries=new Set();
    root.traverse(o=>{if(o.isMesh)geometries.add(o.geometry);});
    for(const g of geometries)g.dispose();
    material?.dispose();outline?.dispose();turf?.dispose();
    if(lane)for(const child of lane.children)child.material.dispose();
    root.removeFromParent();
  }
  return {setChapter,update,dispose,snapshot:()=>({
    chapter,visible:root.visible,eliteRoles:[...shown],warning:lastCharge,
    greenhouseTriangles:sceneryMesh?sceneryMesh.geometry.attributes.position.count/3:0
  })};
}
