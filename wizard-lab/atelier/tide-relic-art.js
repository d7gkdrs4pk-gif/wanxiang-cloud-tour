import * as THREE from 'three';
import {treasureChest,treasureIcon,sealBase,boundSeal,sealCracks,sealRubble} from './tide-props.js?v=w13';

const stone = '#365965', bronze = '#976340', brass = '#ecc585', ink = '#193d51';
const glazes = {
  prism: ['#225571', '#38b7b3', '#8ff6cf', '#f2ffd1'],
  wheel: ['#865031', '#e79a49', '#ffe18e', '#ffffd6'],
  bell: ['#53416e', '#a66fb0', '#ffb5cf', '#fff0de'],
};
const ids = Object.keys(glazes);
const full = 2 * Math.PI;
function pedestal(b, top, bottom, h, y, color, sides = 10, x = 0, z = 0) {
  b.put(new THREE.CylinderGeometry(top, bottom, h, sides), color, [x,y,z]);
}

// The girdle is wider than the crown. Alternating cuts keep the stones legible
// against the variegated floor even on renderers with bloom/shadows disabled.
function jewel(b, id, x, y, z, size, lean = 0) {
  const colors = glazes[id], n = 6;
  const point = (i, radius, height) => {
    const a = full*i/n + .28;
    return [x + size*(radius*Math.cos(a) + lean*height), y + size*height, z + size*radius*Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    const left = point(i,.38,.28), right = point(i+1,.38,.28);
    b.panel([point(i,0,-.38),left,right], colors[(i+1)%2]);
    b.panel([left,point(i,0,1.04),right], colors[[3,2,1,0,1,2][i]]);
  }
}

const direction = angle => [Math.sin(angle), Math.cos(angle)];
function sector(b, index, filled) {
  const center = index*full/3;
  const polar = (a,r,y) => [Math.sin(a)*r,y,Math.cos(a)*r];
  const colors=['#553249','#b95d6d','#e69270','#ffe8ac'];
  for (let i=0;i<4;i++) {
    const a=center-.85+i*.425, c=a+.425;
    const y=filled ? .325 : .281;
    b.panel([polar(a,.34,y),polar(c,.34,y),polar(c,.84,y),polar(a,.84,y)],
      filled?colors[[1,2,1,0][i]]:ink);
    if (filled) {
      b.panel([polar(a,.49,y+.009),polar(c,.77,y+.009),polar(c,.82,y+.009)],colors[3]);
    }
  }
}
function altar(b) {
  pedestal(b,1.17,1.29,.12,.095,ink,12);
  pedestal(b,1.12,1.20,.082,.187,bronze,12);
  pedestal(b,1.04,1.11,.055,.250,stone,12);
  b.ring(0,.299,0,.94,.039,brass);
  pedestal(b,.285,.32,.10,.31,bronze,8);
  pedestal(b,.17,.24,.11,.405,'#90a89d',6);
  for (let i=0;i<3;i++) {
    sector(b,i,false);
    const [x,z]=direction((i+.5)*full/3);
    b.rod([x*.30,.30,z*.30],[x*.92,.30,z*.92],.046,brass,5);
    pedestal(b,.11,.145,.11,.32,brass,5,x*1.04,z*1.04);
  }
}

function softFootprints(parent, locations) {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'), gradient=ctx.createRadialGradient(32,32,7,32,32,32);
  gradient.addColorStop(0,'rgba(14,38,52,.55)'); gradient.addColorStop(.58,'rgba(14,38,52,.36)');
  gradient.addColorStop(1,'rgba(14,38,52,0)'); ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false});
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,locations.length);
  const obj=new THREE.Object3D();
  locations.forEach((p,i)=>{
    const r=i===locations.length-1?3.6:2.65;
    obj.position.set(p.x+.15,.025,p.y+.11);obj.scale.set(r,1,r*.93);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
  });
  mesh.renderOrder=-1;parent.add(mesh);
  return texture;
}

// A soft gold column ends below the icon's highest glint. The floor and monsters
// remain visible through it. One small texture is shared by all reward caches.
function rewardLight(){
  const canvas=document.createElement('canvas'); canvas.width=64;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.scale(32,100);ctx.translate(1,1.04);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,'rgba(255,235,142,.73)');
  gradient.addColorStop(.30,'rgba(255,217,110,.31)');
  gradient.addColorStop(.80,'rgba(255,207,114,.065)');
  gradient.addColorStop(1,'rgba(255,207,114,0)');
  ctx.fillStyle=gradient;ctx.fillRect(-1,-1.04,2,1.28);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}
function glints(b){
  for(const[x,y,s]of[[-.69,.08,.13],[.50,.49,.16],[.64,-.16,.077]]){
    b.panel([[x,y+s,.07],[x+s*.26,y+.030,.07],[x+s*.77,y,.07],[x,y-.035,.07]],'#fff4ab');
    b.panel([[x,y-s,.07],[x-s*.25,y-.028,.07],[x-s*.70,y,.07],[x,y+.036,.07]],'#fff9df');
  }
}

export function createTideRelicArt(parent, batchFactory, data) {
  const root=new THREE.Group();parent.add(root);root.name='回廊宝匣与潮镜封印';
  const stoneMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const enamel=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const wash=new THREE.MeshBasicMaterial({color:'#ffdb80',transparent:true,opacity:.70,depthWrite:false,toneMapped:false});
  const rippleGeometry=new THREE.RingGeometry(.94,1,32).rotateX(-Math.PI/2);
  const rewardTexture=rewardLight();
  const shafts=new THREE.MeshBasicMaterial({map:rewardTexture,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  const lightPlane=new THREE.PlaneGeometry(1.79,2.78);
  const footprintTexture=softFootprints(root,[...data.shards,...data.seals,data.altar]);
  function groupAt(name,x,y){
    const group=new THREE.Group();group.position.set(x,0,y);group.name=name;root.add(group);return group;
  }
  function ringInto(group){
    const obj=new THREE.Mesh(rippleGeometry,wash);obj.visible=false;group.add(obj);return obj;
  }
  function part(group,label,material,draw){
    const batch=batchFactory();draw(batch);const mesh=batch.finish(label,material);group.add(mesh);return mesh;
  }
  const sites=new Map(),anchors=new Map();
  for(const shard of data.shards){
    const group=groupAt(shard.name,shard.x,shard.y);
    const shell=part(group,'金扣宝匣',stoneMat.clone(),b=>treasureChest(b,shard.id));
    const floated=new THREE.Group();group.add(floated);
    const icon=part(floated,'匣中宝物',enamel,b=>treasureIcon(b,shard.id));
    part(floated,'拾取星芒',enamel,glints);
    const light=new THREE.Mesh(lightPlane,shafts);
    light.position.set(0,1.93,-.19);group.add(light);
    sites.set(shard.id,{shell,floated,icon,light,ripple:ringInto(group)});
  }
  const barGeometry=new THREE.PlaneGeometry(1,1).rotateX(-.68);
  const barBack=new THREE.MeshBasicMaterial({color:'#322439',toneMapped:false});
  const barRed=new THREE.MeshBasicMaterial({color:'#fd786d',toneMapped:false});
  for(const seal of data.seals){
    const group=groupAt(seal.name,seal.x,seal.y);
    part(group,'镣环和封印座',stoneMat,sealBase);
    const coreMaterial=stoneMat.clone();
    const core=part(group,'赤眼暗晶',coreMaterial,boundSeal);
    const cracks=part(group,'断裂的封纹',enamel,sealCracks);cracks.visible=false;
    const rubble=part(group,'封印残片',stoneMat,sealRubble);rubble.visible=false;
    const health=new THREE.Group();health.position.set(0,2.74,-.08);group.add(health);
    const back=new THREE.Mesh(barGeometry,barBack);back.scale.set(1.36,.17,.17);health.add(back);
    const bar=new THREE.Mesh(barGeometry,barRed);bar.position.set(0,.023,.031);
    bar.scale.set(1.24,.072,.072);health.add(bar);
    anchors.set(seal.id,{core,coreMaterial,cracks,rubble,health,bar,ripple:ringInto(group)});
  }
  const plate=groupAt('潮镜祭台',data.altar.x,data.altar.y);
  part(plate,'三槽共鸣盘',stoneMat,altar);
  const inserts=data.seals.map((s,i)=>part(plate,'破封印记',enamel,b=>sector(b,i,true)));
  const beacon=part(plate,'祭台主晶',enamel,b=>jewel(b,'bell',0,0,0,.88));
  const wave=ringInto(plate);
  let filled=0,remaining=0,damaged=0;
  function update(data,time,player){
    root.visible=Boolean(data);
    if(!data)return;
    remaining=0;
    for(const [i,shard] of data.shards.entries()){
      const {shell,floated,icon,light,ripple}=sites.get(shard.id);
      const age=shard.collected?Math.max(0,time-shard.collectedAt):Infinity;
      const spent=shard.collected?Math.min(1,age/.5):0;
      shell.material.color.setRGB(1-.69*spent,1-.65*spent,1-.58*spent);
      if(!shard.collected)remaining++;
      floated.visible=!shard.collected||age<.50;
      light.visible=!shard.collected;
      if(floated.visible){
        const t=spent;
        floated.position.set((player.x-shard.x)*t,1.94+.09*Math.sin(time*2.7+i)+Math.sin(t*Math.PI)*.49,(player.y-shard.y)*t);
        icon.rotation.y=.28*Math.sin(time*2.2+i);
        floated.scale.setScalar(1.20*(1-t*t));
      }
      ripple.visible=age<.56;
      if(ripple.visible){ripple.position.y=.32;ripple.scale.setScalar(.52+age*2.3);}
    }
    filled=0;damaged=0;
    data.seals.forEach((seal,i)=>{
      const {core,coreMaterial,cracks,health,bar,rubble,ripple}=anchors.get(seal.id);
      const alive=!seal.destroyed, ratio=Math.max(0,Math.min(1,seal.hp/seal.maxHp));
      const sinceHit=seal.lastHitAt==null?Infinity:Math.max(0,time-seal.lastHitAt);
      const sinceBreak=alive?Infinity:Math.max(0,time-seal.destroyedAt);
      core.visible=health.visible=alive; rubble.visible=!alive;
      cracks.visible=alive&&ratio<=.60;inserts[i].visible=!alive;
      if(alive){
        if(ratio<1)damaged++;
        const flash=Math.max(0,1-sinceHit/.18);
        coreMaterial.emissive.setRGB(.75*flash,.27*flash,.12*flash);
        core.position.x=Math.sin(sinceHit<.18?sinceHit*78:0)*flash*.12;
        cracks.position.x=core.position.x;
        bar.scale.x=1.24*ratio;bar.position.x=-.62*(1-ratio);
      }else{
        filled++;
        const t=Math.min(1,sinceBreak/.38);
        rubble.scale.set(.6+.4*t,1,.6+.4*t);
        rubble.position.y=.39*Math.sin(t*Math.PI);
      }
      ripple.visible=sinceBreak<.45;
      if(ripple.visible){ripple.position.y=.335;ripple.scale.setScalar(.42+sinceBreak*3.55);}
    });
    beacon.visible=filled===data.required;wave.visible=false;
    if(beacon.visible){
      const t=time-data.summonedAt;
      beacon.position.y=.95+.08*Math.sin(time*3.1);beacon.rotation.y=time*1.3;
      if(!data.summoned||t<1.45){wave.visible=true;wave.position.y=.34;wave.scale.setScalar(data.summoned?1.03+t*2.95:1.15+.08*Math.sin(time*4.2));}
    }
  }
  function dispose(){
    root.removeFromParent();
    const materials=new Set(),geometries=new Set();
    root.traverse(obj=>{
      if(obj.isInstancedMesh)obj.dispose();
      if(obj.material)materials.add(obj.material);
      if(obj.geometry)geometries.add(obj.geometry);
    });
    materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());footprintTexture.dispose();rewardTexture.dispose();
  }
  return {update,dispose,snapshot:()=>root.visible?{sites:sites.size,remaining,anchors:anchors.size,damaged,filled,beacon:beacon.visible}:null};
}
