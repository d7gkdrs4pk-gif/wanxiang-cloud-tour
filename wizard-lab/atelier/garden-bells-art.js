import * as THREE from 'three';
import { treasureChest } from './tide-props.js?v=w13';

const leaf = '#287267', ink = '#214f52', brass = '#c99447', gold = '#ffde80';
const flowerColors = {
  sunbell: ['#2f7e8c', '#64d9ce', '#c6fff0', '#f8efb5'],
  rosebell: ['#984c80', '#e991b4', '#ffd0cf', '#fff1b0'],
};
function disc(b, top, bottom, height, y, color, sides=12) {
  b.put(new THREE.CylinderGeometry(top,bottom,height,sides),color,[0,y,0]);
}
function blade(b, base, tip, width, main, light) {
  const [x,y,z]=base, [u,v,w]=tip;
  const dx=u-x, dz=w-z, len=Math.hypot(dx,dz)||1;
  const mid=[x+.46*dx,y+.5*(v-y),z+.46*dz];
  const edge=(sign)=>[mid[0]+sign*width*dz/len,mid[1]-.08,mid[2]-sign*width*dx/len];
  b.panel([base,edge(-1),tip,mid],main); b.panel([base,mid,tip,edge(1)],light);
}
function plantBase(b, side) {
  disc(b,.76,.88,.13,.07,ink); disc(b,.75,.80,.08,.17,brass);
  disc(b,.67,.72,.07,.23,leaf);
  b.curve([[0,.24,0],[side*.27,.89,-.02],[side*.12,1.67,-.06],
    [-side*.27,2.12,-.04],[-side*.51,2.0,.05]],.083,'#367d60',12);
  b.curve([[side*.23,.91,-.06],[side*.62,1.23,-.19],[side*.77,1.13,-.15]],.045,leaf,7);
  b.put(new THREE.SphereGeometry(1,8,6),'#a0b77e',[side*.77,.98,-.14],[0,0,side*.2],[.13,.21,.14]);
  for(const [x,y,z,w] of [[.96,.54,.22,.21],[-.86,.75,-.33,.23],[.38,1.0,-.71,.17],[-.58,.44,.70,.24]]){
    blade(b,[0,.23,0],[side*x,y,z],w,leaf,'#65aa6c');
  }
  blade(b,[side*.19,1.08,-.05],[side*.83,1.64,-.28],.17,'#347858','#72ad68');
}

// Both meshes use the same topology. Opening flares the petal tips and exposes
// the suspended gold clapper, even when the game renders without bloom.
function corolla(geometryBatch, material, colors) {
  const make = open => {
    const b=geometryBatch(), petals=7;
    const profiles = open ? [[.11,0],[.35,-.29],[.49,-.61],[.73,-.79],[.86,-.74]] :
      [[.10,0],[.30,-.32],[.34,-.61],[.24,-.86],[.085,-.99]];
    for(let i=0;i<petals;i++){
      const angle=i*Math.PI*2/petals;
      const vertex=(row,lane)=>{
        const [radius,y]=profiles[row];
        const theta=angle+(lane*Math.PI/petals)*(row===4?.36:1);
        const fold=1-(Math.abs(lane)*.10);
        return [radius*fold*Math.cos(theta),y+(row>=3?.12:0)*Math.abs(lane),radius*fold*Math.sin(theta)];
      };
      for(let j=0;j<4;j++){
        for (let lane=-1;lane<1;lane++){
          const shade=j===3?colors[3]:(lane===-1?colors[j===2?2:1]:colors[j===0?0:1]);
          b.panel([vertex(j,lane),vertex(j+1,lane),vertex(j+1,lane+1),vertex(j,lane+1)],shade);
        }
      }
    }
    return b.finish('七瓣花铃',material).geometry;
  };
  const closed=make(false),opened=make(true);
  closed.morphAttributes.position=[opened.getAttribute('position')];
  closed.morphAttributes.normal=[opened.getAttribute('normal')];
  opened.dispose();
  closed.computeBoundingSphere();
  return new THREE.Mesh(closed,material);
}

function boot(b) {
  const silhouette=new THREE.Shape();
  silhouette.moveTo(-.45,.47);silhouette.lineTo(-.07,.47);silhouette.lineTo(-.04,.11);
  silhouette.quadraticCurveTo(.02,-.07,.29,-.10);
  silhouette.quadraticCurveTo(.53,-.12,.56,.03);
  silhouette.quadraticCurveTo(.64,-.29,.37,-.35);
  silhouette.lineTo(-.43,-.35);silhouette.quadraticCurveTo(-.54,-.26,-.44,-.03);
  silhouette.lineTo(-.45,.47);
  const shell=new THREE.ExtrudeGeometry(silhouette,{depth:.26,bevelEnabled:true,bevelSize:.033,bevelThickness:.035,bevelSegments:1,curveSegments:5});
  b.put(shell,'#398892',[0,0,-.14]);
  b.put(new THREE.BoxGeometry(.51,.13,.41),gold,[-.27,.47,-.01],[0,0,-.055]);
  b.put(new THREE.BoxGeometry(.80,.08,.35),'#603b43',[-.08,-.35,-.013]);
  for(const [x,y] of [[-.27,.23],[-.24,.10],[-.18,-.02]])
    b.rod([x-.07,y-.03,.155],[x+.11,y+.015,.18],.027,'#ffdaa2',5);
  b.panel([[-.44,.13,.16],[-.72,.31,.16],[-.68,.09,.16],[-.43,-.01,.16]],'#fff0ad');
  b.panel([[-.44,.02,.16],[-.74,.085,.16],[-.61,-.07,.16],[-.43,-.12,.16]],brass);
}
function tempoGear(b) {
  const outline=new THREE.Shape(), teeth=7;
  for(let i=0;i<teeth;i++){
    for(const [step,radius] of [[0,.39],[.18,.39],[.26,.58],[.64,.58],[.72,.39]]){
      const angle=2*Math.PI*(i+step)/teeth;
      const x=radius*Math.cos(angle),y=radius*Math.sin(angle);
      if(i===0 && step===0)outline.moveTo(x,y);else outline.lineTo(x,y);
    }
  }
  outline.closePath();
  const hole=new THREE.Path();hole.absarc(0,0,.225,0,2*Math.PI,true);outline.holes.push(hole);
  const cog=new THREE.ExtrudeGeometry(outline,{depth:.19,bevelEnabled:true,bevelSize:.023,bevelThickness:.025,bevelSegments:1,curveSegments:8});
  b.put(cog,'#f7c15c',[0,0,-.10]);
  b.put(new THREE.TorusGeometry(.264,.043,5,20),'#b16749',[0,0,.10]);
  b.put(new THREE.SphereGeometry(.089,8,6),'#fffaac',[0,0,.11]);
}
function dais(b) {
  disc(b,1.16,1.29,.16,.09,ink);disc(b,1.12,1.21,.08,.21,brass);
  disc(b,1.04,1.12,.11,.30,'#deca9e');disc(b,.90,.97,.04,.38,'#406f69');
  b.ring(0,.395,0,.90,.035,brass);
  for(const s of [-1,1])blade(b,[s*.08,.49,0],[s*.84,.49,.10],.24,ink,'#335750');
  disc(b,.165,.25,.19,.48,brass,8);
}
function crown(b) {
  disc(b,.30,.23,.17,.06,brass,8);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4, x=.28*Math.cos(a), z=.28*Math.sin(a);
    blade(b,[x*.74,.12,z*.74],[x*1.35,.60,z*1.35],.11,brass,gold);
  }
  b.put(new THREE.OctahedronGeometry(.22),'#fff4b1',[0,.34,0]);
}
export function createGardenBellsArt(parent, batchFactory, data) {
  const root=new THREE.Group();root.name='温室 · 铃花、宝匣与花冠祭台';parent.add(root);
  const ceramic=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const enamel=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const ringGeometry=new THREE.RingGeometry(.92,1,32).rotateX(-Math.PI/2);
  const signal=new THREE.MeshBasicMaterial({color:'#ffebaa',transparent:true,opacity:.74,depthWrite:false});
  function place(site) {const g=new THREE.Group();g.position.set(site.x,0,site.y);root.add(g);return g;}
  function part(g,name,fn,material=ceramic) {const b=batchFactory();fn(b);const mesh=b.finish(name,material);g.add(mesh);return mesh;}
  function ripple(g) {const m=new THREE.Mesh(ringGeometry,signal);m.visible=false;m.position.y=.055;g.add(m);return m;}
  const plants=new Map(), caches=new Map();
  for(const bell of data.bells){
    const flower=place(bell),side=bell.id==='sunbell'?1:-1;
    const colors=flowerColors[bell.id];
    part(flower,bell.name,b=>plantBase(b,side));
    const head=new THREE.Group();flower.add(head);head.position.set(-side*.51,2.02,.04);
    const rim=corolla(batchFactory,ceramic.clone(),colors);head.add(rim);
    part(head,'花萼与铃舌',b=>{
      b.put(new THREE.SphereGeometry(.16,8,5),'#599465',[0,-.025,0]);
      b.rod([0,0,0],[0,-.80,0],.039,brass,6);
      b.put(new THREE.SphereGeometry(.16,10,6),gold,[0,-.91,0],[0,0,0],[.88,1.10,.88]);
    });
    plants.set(bell.id,{rim,head,pulse:ripple(flower),side});
  }
  for(const shard of data.shards){
    const cache=place(shard),isBoot=shard.id==='stride';
    const shell=part(cache,shard.name,b=>treasureChest(b,isBoot?'wheel':'bell'),ceramic.clone());
    const item=part(cache,isBoot?'弹簧鞋跟':'节奏齿轮',b=>{
      if(isBoot)boot(b);else tempoGear(b);
      for (const [x,y,h] of [[.73,.23,.13],[-.65,.36,.095]]){
        b.panel([[x-h*.60,y,0],[x,y+h,0],[x+h*.60,y,0],[x,y-h,0]],'#fff3a4');
      }
    },enamel);
    caches.set(shard.id,{shell,item,pulse:ripple(cache)});
  }
  const altar=place(data.altar);part(altar,'花冠祭台',dais);
  const leaves=data.bells.map((bell,i)=>{
    const side=i===0?1:-1,colors=flowerColors[bell.id];
    return part(altar,'花铃印记',b=>blade(b,[side*.08,.50,0],[side*.84,.54,.10],.245,colors[1],colors[2]),enamel);
  });
  const coronet=part(altar,'花园守卫的花冠',crown,enamel),summonRing=ripple(altar);
  let filled=0,remaining=0;
  function update(data,time,player){
    root.visible=Boolean(data);
    if(!data)return;
    filled=0;remaining=0;
    data.bells.forEach((bell,i)=>{
      const {rim,head,side,pulse}=plants.get(bell.id);
      const age=bell.activated?Math.max(0,time-bell.activatedAt):Infinity;
      const open=bell.activated?Math.min(age/.52,1):0;
      if(bell.activated)filled++;
      rim.morphTargetInfluences[0]=open;
      rim.material.color.setRGB(.63+.37*open,.75+.25*open,.76+.24*open);
      rim.material.emissive.setRGB(.06*open,.10*open,.065*open);
      head.rotation.x=-.49-open*.55;
      const shake=age<1.35?Math.exp(-age*3)*Math.sin(age*18)*.36:0;
      head.rotation.z=side*(.12+.036*Math.sin(time*1.8+i)+shake);
      pulse.visible=age<.92;
      if(pulse.visible)pulse.scale.setScalar(.55+age*1.34);
      leaves[i].visible=bell.activated;
    });
    data.shards.forEach((shard,i)=>{
      const {item,shell,pulse}=caches.get(shard.id);
      const age=shard.collected?Math.max(0,time-shard.collectedAt):Infinity;
      const gone=shard.collected?Math.min(1,age/.44):0;
      if(!shard.collected)remaining++;
      shell.material.color.setRGB(1-gone*.68,1-gone*.64,1-gone*.59);
      item.visible=gone<1;
      if(item.visible){
        item.position.set((player.x-shard.x)*gone,2.48+.095*Math.sin(time*2.6+i)+Math.sin(gone*Math.PI)*.46,(player.y-shard.y)*gone);
        item.rotation.y=.20*Math.sin(time*2+i);item.scale.setScalar(1.22*(1-gone*gone));
      }
      pulse.visible=age<.48;
      if(pulse.visible)pulse.scale.setScalar(.64+age*2.10);
    });
    coronet.visible=filled===data.required;
    if(coronet.visible){
      coronet.position.y=.64+.07*Math.sin(time*2.5);coronet.rotation.y=time*.6;
    }
    const summonAge=data.summoned?Math.max(0,time-data.summonedAt):Infinity;
    summonRing.visible=coronet.visible&&(!data.summoned||summonAge<1.15);
    if(summonRing.visible)summonRing.scale.setScalar(data.summoned?1.18+summonAge*2:1.29+Math.sin(time*3)*.09);
  }
  function dispose(){
    const geometries=new Set(),materials=new Set([ceramic,enamel,signal]);
    root.traverse(mesh=>{if(mesh.geometry)geometries.add(mesh.geometry);if(mesh.material)materials.add(mesh.material);});
    root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  }
  return {update,dispose,snapshot:()=>root.visible?{kind:'garden',sites:caches.size,remaining,bells:plants.size,filled,beacon:coronet.visible}:null};
}
