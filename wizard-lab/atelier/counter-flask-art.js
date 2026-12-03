import * as THREE from 'three';
import { geometryBatch } from './chapter-art.js?v=w15';

function buildBottle() {
  const b = geometryBatch();
  const profile = [[0,.02],[.21,.04],[.32,.16],[.34,.31],[.29,.44],[.145,.55],[.145,.66],[0,.66]];
  b.put(new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),12),'#57d8c3');
  b.ring(0,.10,0,.264,.026,'#235a5e');
  b.put(new THREE.CylinderGeometry(.18,.17,.09,12),'#ffdb8f',[0,.64,0]);
  b.put(new THREE.CylinderGeometry(.135,.115,.13,10),'#b57848',[0,.73,0]);
  for (let side=0;side<4;side++) {
    const a=side*Math.PI/2, dx=Math.cos(a),dz=Math.sin(a);
    b.rod([.327*dx,.23,.327*dz],[.318*dx+.085*dz,.40,.318*dz-.085*dx],.028,'#f1ffce',5);
  }
  return b.finish('反咒瓶 · 翡翠玻璃与蜡封',new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.12}));
}

function burstRing() {
  const b=geometryBatch();
  for (let i=0;i<14;i++) {
    const angle=i*2*Math.PI/14;
    const point=(r,a)=>[r*Math.cos(a),.015,r*Math.sin(a)];
    b.panel([point(.91,angle),point(1,angle+.06),point(1,angle+.32),point(.95,angle+.28)],i%2?'#b1ffdd':'#fff0a2');
    b.panel([point(.95,angle+.08),point(1.015,angle+.11),point(1.05,angle+.045)],'#6bdcc8');
  }
  return b.finish('反咒震波',new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
}

export function createCounterFlaskArt(scene,toWorld) {
  const bottle=buildBottle(), bottles=[bottle,bottle.clone()];
  const ripple=burstRing();
  for(const item of [...bottles,ripple]) {item.visible=false;scene.add(item);}
  return (snap,time)=>{
    const f=snap.flask;
    for(let i=0;i<bottles.length;i++) {
      const mesh=bottles[i], drop=f?.drops[i];
      mesh.visible=Boolean(drop);
      if(!drop)continue;
      const t=time*3.8+drop.id;
      toWorld(drop.x,drop.y,.23+.075*Math.sin(t),mesh.position);
      mesh.rotation.set(.14,time*1.8,.20);
      mesh.scale.setScalar(1.24+(drop.expires-snap.time<3 ? .10*Math.sin(t*3) : 0));
    }
    const pulse=f?.lastBurst, age=pulse?snap.time-pulse.at:Infinity;
    ripple.visible=age<.36;
    if(!ripple.visible)return;
    toWorld(pulse.x,pulse.y,.10,ripple.position);
    const t=age/.36;
    ripple.scale.setScalar(pulse.radius*(.18+.82*Math.sin(t*Math.PI/2)));
    ripple.material.opacity=1-t*t;
  };
}
