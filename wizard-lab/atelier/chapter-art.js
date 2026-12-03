import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

import { createCorridorScenery } from './corridor-scenery.js?v=w17a';
import { createCorridorRays } from './corridor-rays.js?v=w19';
import { createGardenBellsArt } from './garden-bells-art.js?v=w14';
import { createTideRelicArt } from './tide-relic-art.js?v=w13';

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

export function createChapterArt({scene,toWorld,softwareRendering=false}) {
  const root=new THREE.Group();
  root.name='chapter_2_glass_waterworks';
  root.position.copy(toWorld(0,0,0));
  const right=toWorld(1,0,0).sub(root.position).normalize();
  const down=toWorld(0,1,0).sub(root.position).normalize();
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),down));
  root.visible=false;
  scene.add(root);

  const garden=scene.getObjectByName('W05_connected_rainbow_gardens');
  const floor=scene.getObjectByName('continuous_low_contrast_garden_floor');
  let chapter=1, corridor, lane, rays, relicArt, gardenArt, previousBackground, previousGardenVisibility;
  let shown=[], lastCharge=null;
  function build() {
    corridor=createCorridorScenery(geometryBatch,floor,softwareRendering);
    root.add(corridor.root);
    lane=chargeLane();
    root.add(lane);
    rays=createCorridorRays(root);
  }
  function setChapter(number) {
    if(number===chapter)return;
    if(chapter===2) {
      garden.visible=previousGardenVisibility;
      scene.background=previousBackground;
      root.visible=false;
      lane.visible=false;
      rays.update([]);
      shown=[];lastCharge=null;
    }
    chapter=number;
    if(chapter===2) {
      if(!corridor)build();
      previousGardenVisibility=garden.visible;
      previousBackground=scene.background;
      garden.visible=false;
      scene.background=new THREE.Color('#607e91');
      root.visible=true;
    }
  }
  function update(s,time=s.time) {
    if(chapter===1){
      const expedition=s.chapterInfo?.exploration;
      const bells=expedition?.kind==='garden' && !expedition.seals?.[0]?.guardTotal ? expedition : null;
      if(bells && !gardenArt)gardenArt=createGardenBellsArt(garden,geometryBatch,bells);
      gardenArt?.update(bells,s.time,s.player);
      return;
    }
    if(!root.visible)return;
    corridor.update(time,s.player);
    const queen=s.enemies.find(enemy=>!enemy.dead && enemy.chapterRole==='warden');
    rays.update(s.chapterInfo?.rays||[],queen,s.time);
    const exploration=s.chapterInfo?.exploration;
    const legacySeals=exploration && !exploration.seals?.[0]?.guardTotal ? exploration : null;
    if(legacySeals && !relicArt)relicArt=createTideRelicArt(root,geometryBatch,legacySeals);
    relicArt?.update(legacySeals,s.time,s.player);
    shown=s.enemies.filter(e=>!e.dead && e.chapterRole).map(e=>e.chapterRole);
    lastCharge=null;
    const charge=s.chapterInfo?.charge;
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
    gardenArt?.dispose();
    rays?.dispose();
    relicArt?.dispose();
    corridor?.dispose();
    if(lane)for(const child of lane.children){
      child.geometry.dispose();child.material.dispose();
    }
    root.removeFromParent();
  }
  return {setChapter,update,dispose,snapshot:()=>({
    chapter,visible:root.visible,exploration:(chapter===1?gardenArt:relicArt)?.snapshot()||null,eliteRoles:[...shown],warning:lastCharge,
    greenhouseTriangles:corridor?.triangles||0,
    scenery:chapter===2?'glass-locks':null
  })};
}
