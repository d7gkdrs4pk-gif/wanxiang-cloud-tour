import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const LIMIT=2,PALETTE=['#85eaff','#e5a0ff'];
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const finite=(x,fallback=0)=>Number.isFinite(x)?x:fallback;

// Reuse the authored wizard silhouette and UV palette. The 18 rigid parts are
// baked into body/book + one articulated arm/wand, then shared by two pools.
// No skeleton copy, per-frame geometry, new texture or shadow pass is needed.
export function createMirrorEchoes({scene,toWorld,model,visualScale=.8}){
  if(!scene||!model?.isObject3D||typeof toWorld!=='function')throw Error('镜像需要已加载的小法师模型');
  const armNode=model.getObjectByName('upperArm_R'),tipNode=model.getObjectByName('staffTip');
  if(!armNode||!tipNode)throw Error('镜像缺少施法手臂或杖尖');
  model.updateWorldMatrix(true,true);
  const inverseModel=model.matrixWorld.clone().invert(),inverseArm=armNode.matrixWorld.clone().invert();
  const armMatrix=new THREE.Matrix4().multiplyMatrices(inverseModel,armNode.matrixWorld);
  const armRestPosition=new THREE.Vector3(),armRestQuaternion=new THREE.Quaternion(),armRestScale=new THREE.Vector3();
  armMatrix.decompose(armRestPosition,armRestQuaternion,armRestScale);
  const tipLocal=tipNode.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverseArm);
  const bodyParts=[],armParts=[];let sourceMeshes=0,paletteMap=null;
  const transform=new THREE.Matrix4();
  model.traverse(node=>{
    if(!node.isMesh||!node.geometry)return;
    sourceMeshes++;
    const materials=Array.isArray(node.material)?node.material:[node.material];
    if(!paletteMap)paletteMap=materials.find(m=>m?.map)?.map||null;
    let inArm=false;for(let p=node;p&&p!==model;p=p.parent)if(p===armNode){inArm=true;break;}
    const g=node.geometry.clone();
    // The original book has a vertex palette; its silhouette is retained while
    // the ghost uses the same single wizard palette material as the body.
    for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    transform.multiplyMatrices(inArm?inverseArm:inverseModel,node.matrixWorld);g.applyMatrix4(transform);
    (inArm?armParts:bodyParts).push(g);
  });
  function merge(parts){
    if(!parts.length)throw Error('镜像模型缺少可见网格');
    // Normalize indexed/non-indexed parts once, never in the update loop.
    const normalized=parts.map(g=>{if(!g.index)return g;const q=g.toNonIndexed();g.dispose();return q;});
    const result=mergeGeometries(normalized,false);for(const g of normalized)g.dispose();
    if(!result)throw Error('镜像模型网格无法合并');
    result.computeBoundingSphere();return result;
  }
  const bodyGeometry=merge(bodyParts),armGeometry=merge(armParts);
  const trianglesPerGhost=(bodyGeometry.attributes.position.count+armGeometry.attributes.position.count)/3;
  const root=new THREE.Group();root.name='W057-mirror-echo-pool';scene.add(root);
  const pools=[];const facing=new THREE.Vector3(),rotation=new THREE.Euler(),deltaQ=new THREE.Quaternion();
  const worldTip=new THREE.Vector3();let disposed=false,latestConfig=null,peakVisible=0,updates=0;
  for(let i=0;i<LIMIT;i++){
    const tint=new THREE.Color(PALETTE[i]);
    const material=new THREE.MeshBasicMaterial({map:paletteMap,color:'#ffffff',transparent:true,opacity:0,alphaTest:.015,depthTest:true,depthWrite:false,side:THREE.FrontSide,toneMapped:false});
    material.onBeforeCompile=shader=>{
      shader.uniforms.echoTint={value:tint};
      shader.fragmentShader='uniform vec3 echoTint;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float echoLight=clamp(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))*1.35+.13,0.,1.);
        vec3 spectralColour=echoTint*(.43+echoLight*.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,spectralColour,.87);
      `);
    };
    material.customProgramCacheKey=()=> 'w057-authored-wizard-echo-palette';
    const ghost=new THREE.Group();ghost.name='mirror-caster-'+i;ghost.scale.setScalar(visualScale);ghost.visible=false;root.add(ghost);
    const sway=new THREE.Group();ghost.add(sway);
    const body=new THREE.Mesh(bodyGeometry,material);body.name='mirror-body-book';body.renderOrder=7;sway.add(body);
    const arm=new THREE.Group();arm.position.copy(armRestPosition);arm.quaternion.copy(armRestQuaternion);arm.scale.copy(armRestScale);sway.add(arm);
    const hand=new THREE.Mesh(armGeometry,material);hand.name='mirror-casting-arm-wand';hand.renderOrder=7;arm.add(hand);
    const tip=new THREE.Object3D();tip.name='mirror-staff-tip';tip.position.copy(tipLocal);arm.add(tip);
    pools.push({ghost,sway,arm,tip,material,tint,id:null,state:null,assigned:false,alpha:0,gesture:0});
  }
  function hide(p){p.ghost.visible=false;p.id=null;p.state=null;p.alpha=0;p.material.opacity=0;p.assigned=false;}
  function reset(){for(const p of pools)hide(p);latestConfig=null;peakVisible=0;updates=0;}
  function update(snapshot,dt=0,visualTime=0){
    if(disposed)return;
    const config=snapshot?.configVersion;
    if(latestConfig!==null&&config!==latestConfig)reset();
    latestConfig=config;updates++;
    const rows=snapshot?.mirrorEchoes||[],now=finite(snapshot?.time,visualTime);
    for(const p of pools)p.assigned=false;
    let visible=0;
    for(let i=0;i<rows.length&&visible<LIMIT;i++){
      const e=rows[i];if(e.configVersion!==undefined&&config!==undefined&&e.configVersion!==config)continue;
      const born=finite(e.bornAt,now-finite(e.age)),release=finite(e.releaseAt,born+.35),end=finite(e.endAt,release+.24);
      if(now<born||now>=end)continue;
      let p=pools.find(p=>p.id===e.id&&!p.assigned);if(!p)p=pools.find(p=>!p.assigned&&!p.ghost.visible);if(!p)p=pools.find(p=>!p.assigned);
      if(!p)break;
      p.assigned=true;p.id=e.id;p.state=e;
      const age=Math.max(0,now-born),beforeRelease=now<release,gather=smooth((now-born)/Math.max(.001,release-born));
      const recover=smooth((now-release)/Math.max(.001,end-release));
      p.alpha=.64*smooth(age/.085)*(1-smooth((now-(end-.15))/.15));
      p.material.opacity=p.alpha;p.ghost.visible=p.alpha>.004;
      if(!p.ghost.visible)continue;
      const index=Math.abs(finite(e.echoIndex,i))%LIMIT;p.tint.set(PALETTE[index]);
      toWorld(finite(e.x),finite(e.y),-.01116*visualScale+.025,p.ghost.position);
      toWorld(finite(e.dirX,0),finite(e.dirY,1),0,facing);
      if(facing.lengthSq()>.00001)p.ghost.rotation.y=Math.atan2(facing.x,facing.z);
      // The anticipation raises the real held wand; release points it forward,
      // then the body and hand settle as the same ghost fades away.
      p.gesture=beforeRelease?-.42*gather:.53*(1-recover);
      p.sway.rotation.set(Math.sin(age*7+index)*.025,Math.sin(age*5+index)*.045,beforeRelease?-.035*gather:.05*(1-recover));
      p.sway.position.y=Math.sin(age*6+index)*.018;
      rotation.set(p.gesture,.035*Math.sin(age*8),-.035-.09*(beforeRelease?gather:1-recover),'XYZ');
      deltaQ.setFromEuler(rotation);p.arm.quaternion.copy(armRestQuaternion).multiply(deltaQ);
      p.ghost.updateMatrixWorld(true);visible++;
    }
    for(const p of pools)if(!p.assigned)hide(p);
    peakVisible=Math.max(peakVisible,visible);
  }
  function getStaffTip(id,out=new THREE.Vector3()){
    const p=pools.find(p=>p.id===id&&p.ghost.visible);return p?p.tip.getWorldPosition(out):null;
  }
  function snapshot(){
    const active=[];
    for(const p of pools)if(p.ghost.visible){p.tip.getWorldPosition(worldTip);active.push({id:p.id,sourceCastId:p.state?.sourceCastId,castId:p.state?.castId,echoIndex:p.state?.echoIndex,phase:p.state?.phase,x:p.state?.x,y:p.state?.y,alpha:p.alpha,opacity:p.alpha,position:p.ghost.position.toArray(),visualScale,staffTip:worldTip.toArray(),armPitch:p.gesture});}
    return{version:'W.05.7',disposed,active:active.length,visibleGhosts:active.length,activeGhosts:active.length,staffTips:Object.fromEntries(active.map(e=>[e.id,e.staffTip])),capacity:LIMIT,peakVisible,drawCalls:active.length*2,triangles:active.length*trianglesPerGhost,trianglesPerGhost,sourceMeshes,geometryParts:2,sharedGeometries:2,sharedOriginalPaletteTexture:!!paletteMap,newTextures:0,newShadowPasses:0,depthTest:true,depthWrite:false,visualScale,updates,ghosts:active,geometryMethod:'original rigid meshes merged once into body/book and articulated casting arm/wand; two pooled 3D ghosts'};
  }
  function dispose(){if(disposed)return;disposed=true;for(const p of pools){hide(p);p.material.dispose();}bodyGeometry.dispose();armGeometry.dispose();root.removeFromParent();}
  return{update,getStaffTip,snapshot,reset,dispose};
}
