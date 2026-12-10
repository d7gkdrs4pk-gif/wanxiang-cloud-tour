import * as THREE from 'three';
import { createGardenSovereignArt } from './garden-sovereign-art.js?v=w19';
import { treasureChest, treasureIcon, sealBase, boundSeal, sealRubble } from './tide-props.js?v=w13';

const TAU=Math.PI*2;
const palettes={
  1:{stone:'#405850',foot:'#294e47',rim:'#c7925b',dark:'#612e53',gem:'#d96785',edge:'#ffc59a',light:'#ffb7aa'},
  2:{stone:'#43586a',foot:'#2e4655',rim:'#c58b60',dark:'#502e57',gem:'#ca578a',edge:'#ffc297',light:'#a3f5dd'},
  3:{stone:'#514e64',foot:'#34364a',rim:'#c48a55',dark:'#375877',gem:'#61bba9',edge:'#f9d786',light:'#b5fae7'}
};
function bevel(b,bottom,top,y,h,c,n=12) {
  b.put(new THREE.CylinderGeometry(top,bottom,h,n),c,[0,y,0]);
}
function point(a,r,y) {return [Math.sin(a)*r,y,Math.cos(a)*r];}
function leaf(b,root,mid,tip,width,angle,col,edge) {
  const dx=Math.cos(angle)*width,dz=-Math.sin(angle)*width;
  const spine=[mid[0]*1.09,mid[1]+.083,mid[2]*1.09];
  const corner=s=>[mid[0]+s*dx,mid[1],mid[2]+s*dz];
  b.panel([root,corner(-1),tip,spine],col);b.panel([root,spine,tip,corner(1)],edge);
}
function bud(b,p) {
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    leaf(b,point(a,.13,.38),point(a,.54,1.21),point(a,.13,1.97+i%2*.15),.30,a,i%2?p.gem:p.dark,i%2?p.edge:'#e98c99');
    const v=point(a,.59,.48), mid=point(a,.65,.97), end=point(a,.65,1.25);
    b.rod(v,mid,.078,.049,'#566e51',6);b.rod(mid,end,.05,.014,'#efcc7a',5);
  }
  b.put(new THREE.OctahedronGeometry(1),'#ffdf95',[0,1.92,0],[0,.33,0],[.18,.31,.19]);
}
function escapement(b,p) {
  const hubs=[[-.47,.56,-.04],[-.48,1.44,-.04],[-.32,1.72,0],[.13,1.90,0],[.47,1.61,0],[.47,.61,.03]];
  for(let i=1;i<hubs.length;i++)b.rod(hubs[i-1],hubs[i],i===1?.088:.067,p.rim,6);
  b.ring(0,1.23,0,.58,.083,p.dark,[.13,.22,0]);
  b.ring(0,1.23,.035,.59,.034,p.edge,[.13,.22,0]);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;b.put(new THREE.BoxGeometry(.13,.12,.14),p.rim,[.64*Math.sin(a),1.23+.64*Math.cos(a),0],[0,0,-a]);
  }
  b.rod([0,1.73,0],[.06,.91,.04],.031,p.edge,5);
  b.put(new THREE.OctahedronGeometry(1),p.gem,[.065,1.16,.04],[0,.30,-.17],[.21,.33,.12]);
}
function base(b,p){
  bevel(b,.80,.73,.09,.16,p.foot);bevel(b,.72,.65,.21,.10,p.rim);
  bevel(b,.65,.58,.31,.13,p.stone);
  for(let i=0;i<4;i++){const a=i*TAU/4+.16;
    b.put(new THREE.OctahedronGeometry(1),p.rim,point(a,.64,.27),[0,a,0],[.09,.16,.13]);
  }
}
function plate(b,p) {
  bevel(b,1.36,1.21,.085,.15,p.foot);bevel(b,1.20,1.15,.19,.07,p.rim);
  bevel(b,1.16,1.05,.265,.09,p.stone);
  b.ring(0,.32,0,1.01,.034,p.rim);
  bevel(b,.40,.32,.36,.11,p.foot,8);bevel(b,.32,.27,.44,.07,p.rim,8);
}
function quadrant(b,az,level,p) {
  const dia=(r,h)=>point(az,r,h);
  const right=[Math.cos(az),-Math.sin(az)];
  const y=level?.346:.323, left=[...dia(.69,y)],far=[...left];
  left[0]-=right[0]*.29;left[2]-=right[1]*.29;
  far[0]+=right[0]*.29;far[2]+=right[1]*.29;
  const tip=dia(.98,y),root=dia(.41,y),ridge=dia(.68,y+(level?.09:.022));
  b.panel([root,left,tip,ridge],level?p.gem:p.foot);b.panel([root,ridge,tip,far],level?p.light:p.dark);
}
function chestIcon(b){
  // A two-faced compass locket marks a choice. It is shared by all chapters.
  b.put(new THREE.OctahedronGeometry(1),'#865421',[0,0,-.02],[0,0,0],[.47,.60,.19]);
  b.put(new THREE.OctahedronGeometry(1),'#e5aa52',[0,0,.05],[0,0,0],[.39,.53,.16]);
  b.panel([[0,.39,.18],[-.255,-.035,.18],[0,-.075,.225]],'#287f78');
  b.panel([[0,-.39,.18],[.255,.035,.18],[0,.075,.225]],'#bd5c76');
  b.put(new THREE.SphereGeometry(.082,7,5),'#fff5ba',[0,0,.22]);
  for(const [x,y,h] of [[.53,.31,.13],[-.50,-.11,.085]]){
    b.panel([[x,y+h,0],[x+h*.6,y,0],[x,y-h,0],[x-h*.6,y,0]],'#fff3a5');
  }
}
function rushMark(material) {
  const vertices=[];
  const tri=(a,b,c)=>vertices.push(...a,...b,...c);
  for(const s of [-1,1]){
    const x=s*.96;tri([x,0,0],[x,0,1],[s*.87,0,1]);tri([x,0,0],[s*.87,0,1],[s*.87,0,0]);
    for(const v of [.18,.45,.72]){
      tri([s*.59,0,v],[0,0,v+.125],[0,0,v+.185]);tri([s*.59,0,v],[0,0,v+.185],[s*.59,0,v+.060]);
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  return new THREE.Mesh(geo,material);
}
// Arc in the floor's X/Z plane. Simulation angles are measured from +X toward
// +Z. The open spore notch is physically empty in both the wash and rim.
function arcBand(inner,outer,trimEnds,material){
  const steps=48,verts=new Float32Array((steps*6+12)*3);
  const g=new THREE.BufferGeometry(),attr=new THREE.BufferAttribute(verts,3);
  g.setAttribute('position',attr.setUsage(THREE.DynamicDrawUsage));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1.02);
  const mesh=new THREE.Mesh(g,material);let lastHalf=-1;
  function update(half) {
    if(Math.abs(half-lastHalf)<.0001)return;
    lastHalf=half;let count=0;
    const v=(a,r)=>{attr.setXYZ(count++,Math.cos(a)*r,0,Math.sin(a)*r);};
    for(let i=0;i<steps;i++){
      const a=-half+(2*half*i/steps),b=-half+2*half*(i+1)/steps;
      v(a,inner);v(a,outer);v(b,outer);v(a,inner);v(b,outer);v(b,inner);
    }
    if(trimEnds && half<Math.PI-.01){
      for(const sign of [-1,1]){
        const a=sign*half,b=sign*(half-.035);
        v(a,.085);v(a,1);v(b,1);v(a,.085);v(b,1);v(b,.085);
      }
    }
    attr.needsUpdate=true;g.setDrawRange(0,count);
  }
  return {mesh,update};
}
// The same marked place on the floor opens into pitched rose thorns on impact.
// Only the height changes, so the visible ring always keeps its damage radius.
function flowerThorns(makeBatch) {
  const batch=makeBatch();
  for(let i=0;i<7;i++){
    const a=.48+i*TAU/7;
    const base=point(a,.18,.014), broad=point(a,.42,.26);
    const tip=point(a+.16,.69+.10*(i%2),.60+.22*(i%3));
    leaf(batch,base,broad,tip,.095,a,'#933c5a',i%2?'#f9af78':'#ee835e');
  }
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  return batch.finish('破土的绯棘',stone);
}
function newWarning(makeBatch) {
  const root=new THREE.Group(), flat=g=>g.rotateX(-Math.PI/2);
  const material=(c,opacity)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const ink=material('#ffcd82',.94),wash=material('#a44251',.18);
  const lane=new THREE.Group();const ground=new THREE.Mesh(flat(new THREE.PlaneGeometry(2,1)),wash);
  ground.position.z=.5;lane.add(ground,rushMark(ink));
  const circle=new THREE.Group();
  const disk=arcBand(0,1,false,wash),rim=arcBand(.935,1,true,ink);
  circle.add(disk.mesh,rim.mesh);rim.mesh.position.y=.004;
  root.add(lane,circle);let thorns;root.visible=false;root.renderOrder=2;
  function update(e,now){
    const t=e.wardTell, rush=e.wardMove==='rush',strike=t.phase==='strike';
    root.visible=true;lane.visible=rush;circle.visible=!rush;
    root.position.set(t.fromX,.052,t.fromY);
    const dx=t.toX-t.fromX,dy=t.toY-t.fromY;
    if(rush)root.rotation.y=Math.atan2(dx,dy);
    else {
      const hasGap=Number.isFinite(t.gapAngle) && t.gapHalfAngle>0;
      const angle=hasGap?t.gapAngle+Math.PI:t.angle||0;
      const half=hasGap?Math.PI-t.gapHalfAngle:t.halfAngle||Math.PI;
      root.rotation.y=-angle;disk.update(half);rim.update(half);
    }
    root.scale.set(t.radius,1,rush?Math.max(.01,Math.hypot(dx,dy)):t.radius);
    const fraction=1-Math.min(1,t.remaining/Math.max(.001,t.duration));
    const bloom=t.pattern==='seed-burst';
    if(bloom && !thorns){thorns=flowerThorns(makeBatch);root.add(thorns);}
    if(thorns){
      thorns.visible=bloom;
      if(bloom){
        const spread=strike?.92+.08*Math.sin(Math.PI*fraction):.42+.29*fraction;
        const height=strike?.30+.84*Math.sin(Math.PI*(.13+fraction*.86)):.08+.15*fraction;
        thorns.scale.set(spread,height,spread);
      }
    }
    const bell=t.pattern==='bell-reply';
    ink.color.set(strike?'#fff3ae':bell?'#ffd07f':e.wardMove==='summon'?'#d8afff':'#ffa266');
    wash.color.set(bell?'#975a30':'#a44251');
    ink.opacity=strike?.98:.76+fraction*.21;
    wash.opacity=strike?.36:.12+fraction*.12+.027*Math.sin(now*9);
  }
  return {root,update};
}

export function createWardCourt(parent,batchFactory,data,chapter) {
  const root=new THREE.Group();root.name='四方结界与召唤祭台';parent.add(root);
  const p=palettes[chapter];
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const enamel=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:THREE.DoubleSide});
  function part(g,name,fn,mat=stone){const b=batchFactory();fn(b);const m=b.finish(name,mat);g.add(m);return m;}
  function place(site) {const g=new THREE.Group();g.position.set(site.x,0,site.y);root.add(g);return g;}
  const rippleGeo=new THREE.RingGeometry(.94,1,32).rotateX(-Math.PI/2);
  const rippleMaterial=new THREE.MeshBasicMaterial({color:p.light,transparent:true,opacity:.8,depthWrite:false});
  function ripple(g){const m=new THREE.Mesh(rippleGeo,rippleMaterial);m.position.y=.05;m.visible=false;g.add(m);return m;}
  const altar=place(data.altar);part(altar,'四隅召唤祭台',b=>plate(b,p));
  const sites=data.seals.map((seal,i)=>{
    const g=place(seal);
    // The work's widest support is its bottom flange. Keep the whole sculpture
    // inside the radius used to place and steer its wardens.
    const sculptedRadius=chapter===2?1.14:.80;
    g.scale.setScalar((seal.baseRadius??sculptedRadius)/sculptedRadius);
    part(g,'结界基座',b=>chapter===2?sealBase(b):base(b,p));
    const gem=part(g,'封闭的结界',b=>chapter===2?boundSeal(b):chapter===1?bud(b,p):escapement(b,p));
    const rocks=part(g,'破界遗迹',b=>chapter===2?sealRubble(b):[
      [.34,-.02,.22,.32,-.42],[-.24,-.11,.29,.39,.61],[.05,.26,.19,.23,.18]
    ].forEach(([x,z,y,h,a])=>b.put(new THREE.OctahedronGeometry(1),p.gem,[x,y+.23,z],[a,.24,-a],[.18,h,.14])));
    rocks.visible=false;
    const az=i*TAU/4+Math.PI/4;
    part(altar,'暗纹',b=>quadrant(b,az,false,p));
    const lamp=part(altar,'四隅灯芯',b=>quadrant(b,az,true,p),enamel);
    return {gem,rocks,lamp,pulse:ripple(g)};
  });
  const beacon=part(altar,'召唤信标',b=>{
    b.put(new THREE.OctahedronGeometry(1),p.light,[0,.12,0],[0,.21,0],[.22,.35,.22]);
    for(let n=0;n<4;n++)leaf(b,point(n*TAU/4,.08,0),point(n*TAU/4,.27,.19),point(n*TAU/4,.36,.53),.098,n*TAU/4,p.rim,p.edge);
  },enamel);
  const call=ripple(altar);
  const caches=new Map();
  function makeCache(shard){
    const g=place(shard), choice=shard.id==='field-coffer';
    const shell=part(g,shard.name,b=>treasureChest(b,choice?'bell':shard.id),stone.clone());
    const item=part(g,'宝匣信物',b=>choice?chestIcon(b):treasureIcon(b,shard.id),enamel);
    const view={group:g,shell,item,pulse:ripple(g)};
    caches.set(shard.id,view);
    return view;
  }
  data.shards.forEach(makeCache);
  let siteCount=data.shards.length;
  let sovereignArt;
  const warnings=[];let filled=0,remaining=0,engaged=0,activeWarnings=0;
  function update(s) {
    const d=s.chapterInfo?.exploration;
    root.visible=Boolean(d?.seals?.[0]?.guardTotal);
    if(!root.visible)return;
    const now=s.time;filled=0;remaining=0;engaged=0;activeWarnings=0;
    d.seals.forEach((w,i)=>{
      const a=sites[i], since=w.destroyed?Math.max(0,now-(w.destroyedAt??now)):Infinity;
      a.gem.visible=!w.destroyed;a.rocks.visible=a.lamp.visible=w.destroyed;
      if(w.destroyed)filled++;else if(w.engaged)engaged++;
      if(chapter===1)a.gem.rotation.y=i*.96+.044*Math.sin(now*1.7+i);
      if(chapter===3)a.gem.rotation.z=.08*Math.sin(now*(w.engaged?3.6:1.7)+i);
      a.pulse.visible=since<.72;
      if(a.pulse.visible){a.pulse.scale.setScalar(.60+since*2.2);a.rocks.position.y=Math.max(0,.24*Math.sin(Math.PI*Math.min(1,since/.45)));}
    });
    // Treasure sites may unlock between frames. Reuse their meshes across resets.
    for(const cache of caches.values())cache.group.visible=false;
    siteCount=d.shards.length;
    d.shards.forEach((v,i)=>{
      const a=caches.get(v.id)??makeCache(v), age=v.collected?Math.max(0,now-(v.collectedAt??now)):Infinity;
      a.group.visible=true;a.group.position.set(v.x,0,v.y);
      const fade=v.collected?Math.min(1,age/.4):0;
      if(!v.collected)remaining++;
      a.item.visible=fade<1;a.shell.material.color.setScalar(1-.57*fade);
      if(a.item.visible){a.item.position.set(0,1.96+.075*Math.sin(now*2.9+i)+.3*Math.sin(fade*Math.PI),0);a.item.scale.setScalar(1.09*(1-fade));a.item.rotation.y=.22*Math.sin(now*2+i);}
      a.pulse.visible=age<.46;if(a.pulse.visible)a.pulse.scale.setScalar(.76+age*2.1);
    });
    beacon.visible=filled===d.required;beacon.position.y=.70+.078*Math.sin(now*2.8);beacon.rotation.y=now*.64;
    const sinceCall=d.summoned?Math.max(0,now-d.summonedAt):Infinity;
    call.visible=beacon.visible&&(!d.summoned||sinceCall<1);
    if(call.visible)call.scale.setScalar(d.summoned?1.1+sinceCall*1.9:1.2+.08*Math.sin(now*3.4));
    let sovereign;
    if(!['won','lost','retired'].includes(s.phase)){
      for(const e of s.enemies){
        if(!e.dead && chapter===1 && e.chapterRole==='garden-sovereign')sovereign=e;
        if(e.dead||!e.wardTell||e.wardMove==='chime')continue;
        if(activeWarnings===warnings.length){const w=newWarning(batchFactory);warnings.push(w);root.add(w.root);}
        warnings[activeWarnings++].update(e,now);
      }
    }
    if(sovereign?.wardTell && !sovereignArt)sovereignArt=createGardenSovereignArt(root);
    sovereignArt?.update(sovereign,now);
    for(let i=activeWarnings;i<warnings.length;i++)warnings[i].root.visible=false;
  }
  function dispose(){
    sovereignArt?.dispose();
    const geos=new Set(),mats=new Set();
    root.traverse(o=>{if(o.isMesh){geos.add(o.geometry);mats.add(o.material);}});
    geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());root.removeFromParent();
  }
  return {root,update,dispose,snapshot:()=>root.visible?{anchors:sites.length,sites:siteCount,remaining,filled,engaged,beacon:beacon.visible,wardWarnings:activeWarnings,sovereignSpell:sovereignArt?.snapshot()??null}:null};
}
