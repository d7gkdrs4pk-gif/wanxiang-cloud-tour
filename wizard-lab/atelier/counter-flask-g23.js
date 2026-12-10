import * as THREE from 'three';
import {RIGHT, DOWN} from './world.js?v=w05';
import {createCounterFlaskArt as createLegacyArt} from './counter-flask-art.js?v=w17';

const atlasURL = new URL('./assets/counter-flask-g23.webp?v=g23b', import.meta.url).href;
const BOTTLE=0, SEAL=1, FRACTURE=2, SHARD=3, CANCEL=4, RECOIL=5;
const BURST_LIFE=.72, CATCH_LIFE=.45, MAX_SHOTS=8, MAX_RECOIL=12;
// 2 ground drops, one travelling pickup, the struck flask and real contacts.
const MAX_QUADS=2*3+4+2+11+MAX_SHOTS*2+MAX_RECOIL;
const TAU=Math.PI*2;
const saturate=t=>Math.min(1,Math.max(0,t));
const cameraUp=new THREE.Vector3(-DOWN.x*.624695,.780869,-DOWN.z*.624695);
const clear=new THREE.Color('#ffffff'), paleMint=new THREE.Color('#caffea');
const lavender=new THREE.Color('#d7c4ff');

export function createCounterFlaskArt(scene,toWorld) {
  const fallback=new THREE.Group();
  scene.add(fallback);
  const updateFallback=createLegacyArt(fallback,toWorld);
  const geometry=new THREE.BufferGeometry();
  function attribute(name,size) {
    const attr=new THREE.Float32BufferAttribute(MAX_QUADS*4*size,size);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name,attr);
    return attr;
  }
  const positions=attribute('position',3), uv=attribute('uv',2), colors=attribute('color',4);
  const indices=new Uint16Array(MAX_QUADS*6);
  for(let i=0;i<MAX_QUADS;i++){
    const j=i*4;
    indices.set([j,j+1,j+2,j,j+2,j+3],i*6);
  }
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.setDrawRange(0,0);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false,fog:false});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='反咒瓶 · 刻棱玻璃'; mesh.renderOrder=9; mesh.visible=false; mesh.frustumCulled=false;
  scene.add(mesh);
  let loaded=false,disposed=false;
  const ready=new THREE.TextureLoader().loadAsync(atlasURL).then(texture=>{
    if(disposed){texture.dispose();return false;}
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    material.map=texture; material.needsUpdate=true;
    loaded=true; fallback.visible=false;
    return true;
  }).catch(()=>false);

  const anchor=new THREE.Vector3();
  let previousRun, previousTime=0, lastEventId=0, pickup=null;
  let quads=0,peakQuads=0,drops=0,pickups=0,bursts=0,cleared=0,repelled=0;
  let lastBurst=null,burstAge=null,pickupAge=null;

  function stamp(frame,x,y,h,width,height,angle,opacity,floor=false,tint=clear) {
    if(opacity<=.012 || quads>=MAX_QUADS)return;
    toWorld(x,y,h,anchor);
    const up=floor?DOWN:cameraUp,cos=Math.cos(angle),sin=Math.sin(angle);
    const col=frame%3,row=Math.floor(frame/3),inset=.5/192;
    for(let i=0;i<4;i++){
      const u=Number(i===1 || i===2), v=Number(i>=2);
      const sx=(u-.5)*width,sy=(v-.5)*height;
      const dx=sx*cos-sy*sin,dy=sx*sin+sy*cos,j=quads*4+i;
      positions.setXYZ(j,anchor.x+RIGHT.x*dx+up.x*dy,anchor.y+up.y*dy,anchor.z+RIGHT.z*dx+up.z*dy);
      uv.setXY(j,(col+inset+u*(1-2*inset))/3,1-(row+1-inset-v*(1-2*inset))/2);
      colors.setXYZW(j,tint.r,tint.g,tint.b,opacity);
    }
    quads++;
  }

  function groundBottle(drop,time,now) {
    const phase=time*2.5+drop.id, life=drop.expires-now;
    const fade=life<3?.70+.28*Math.sin(phase*3.6):1;
    const bob=.06*Math.sin(phase);
    stamp(SEAL,drop.x,drop.y,.06,1.66,1.66,phase*.12,.65*fade,true);
    // Adjust the camera-facing card's centre for the lower transparent margin.
    // This keeps the base just above the medallion as the glass gently rolls.
    stamp(BOTTLE,drop.x,drop.y-.15,.92+bob,1.46,1.46,.065*Math.sin(phase*.7),fade);
    const glint=Math.max(0,Math.sin(phase*1.8))**9;
    stamp(SHARD,drop.x-.26,drop.y-.14,1.12+bob,.14,.25,-.38,fade*glint);
  }

  function catchBottle(s,age) {
    const t=saturate(age/CATCH_LIFE),travel=1-(1-t)**2;
    const x=pickup.x+(s.player.x-pickup.x)*travel,y=pickup.y+(s.player.y-pickup.y)*travel;
    const size=1.16*(1-.85*travel);
    stamp(BOTTLE,x,y,1.02+.65*Math.sin(Math.PI*t),size,size,-.30*travel,1-t*t);
    for(let i=0;i<3;i++){
      const a=i*TAU/3+.4+t*.85,offset=.57*(1-t);
      stamp(SHARD,x+Math.cos(a)*offset,y+Math.sin(a)*offset,1.11+.49*Math.sin(Math.PI*t),
        .19*(1-.4*t),.34*(1-.4*t),a+t*2,Math.sin(Math.PI*t));
    }
  }

  function fracture(pulse,age) {
    const impact=saturate(age/.14);
    const expansion=1-(1-impact)**2;
    // Combat resolves on tap. The rim reaches the measured cleanse boundary in
    // 140 ms, with a hollow centre so the player's feet remain visible.
    const diameter=2*pulse.radius/.94,span=diameter*(.43+.57*expansion);
    stamp(FRACTURE,pulse.x,pulse.y,.095,span,span,0,1-saturate((age-.25)/.46)**.92,true);
    if(age<.15){
      const inner=diameter*(.17+.47*impact);
      stamp(FRACTURE,pulse.x,pulse.y,.12,inner,inner,.20,.36*(1-impact),true,paleMint);
    }
    for(let i=0;i<11;i++){
      const fraction=((i*7)%11)/10, large=i%3===0;
      const progress=saturate(age/(.44+fraction*.23));
      const angle=i*2.399963+.42;
      const length=pulse.radius*(.63+.25*fraction)*(1-(1-progress)**2);
      const x=pulse.x+Math.cos(angle)*length,y=pulse.y+Math.sin(angle)*length;
      const h=.18+(large?1.02:.45+.37*fraction)*Math.sin(Math.PI*progress);
      const size=(large?1.13:.52+.18*fraction)*(1-.43*progress);
      const tilt=-.44-.80*Math.cos(angle)+progress*(i%2?.65:-.74);
      stamp(SHARD,x,y,h,size,size*(large?1.42:1.2),tilt,1-progress**1.8,
        false,i%4===0?lavender:clear);
    }
    const shots=pulse.clearedShots||[];
    for(let i=0;i<Math.min(shots.length,MAX_SHOTS);i++){
      const shot=shots[i];
      const life=saturate(age/.44),size=.72+.77*Math.sin(life*Math.PI*.75);
      stamp(CANCEL,shot.x,shot.y,.55,size,size,life*.18,1-life**1.4);
      stamp(SHARD,shot.x+.13+.31*life,shot.y,.68+.38*Math.sin(Math.PI*life),.24,.43,life*1.8,1-life);
    }
    if(age<.36){
      const progress=age/.36;
      const recoil=pulse.repelled||[];
      for(let i=0;i<Math.min(recoil.length,MAX_RECOIL);i++){
        const mob=recoil[i];
        const dx=mob.toX-mob.x,dy=mob.toY-mob.y,len=Math.hypot(dx,dy);
        if(len<.04)continue;
        const along=.20+.60*progress;
        stamp(RECOIL,mob.x+dx*along,mob.y+dy*along,.17,Math.min(1.12,len*1.08),.68,
          Math.atan2(dy,dx),.84*(1-progress),true);
      }
    }
  }

  function reset() {
    pickup=lastBurst=null; lastEventId=0;
    drops=pickups=bursts=cleared=repelled=peakQuads=quads=0;
    pickupAge=burstAge=null; mesh.visible=false; geometry.setDrawRange(0,0);
    for(const item of fallback.children)item.visible=false;
  }
  function update(s,time,events=[],runId) {
    if(disposed)return;
    if(previousRun!==runId || s.time<previousTime)reset();
    previousRun=runId;previousTime=s.time;
    for(const e of events) {
      if(e.id<=lastEventId)continue;
      lastEventId=e.id;
      if(e.type==='flaskCaught'){
        pickup={x:e.x,y:e.y,at:e.time};pickups++;
      }
    }
    const f=s.flask,pulse=f?.lastBurst;
    if(pulse && (!lastBurst || lastBurst.at!==pulse.at || lastBurst.used!==f.used)){
      lastBurst={at:pulse.at,x:pulse.x,y:pulse.y,radius:pulse.radius,used:f.used,
        cleared:(pulse.clearedShots||[]).length,repelled:(pulse.repelled||[]).length};
      bursts++;cleared+=lastBurst.cleared;repelled+=lastBurst.repelled;
    }
    drops=Math.min(2,f?.drops?.length||0); quads=0;
    const sinceBurst=pulse?s.time-pulse.at:Infinity,sincePickup=pickup?s.time-pickup.at:Infinity;
    burstAge=sinceBurst>=0 && sinceBurst<BURST_LIFE?sinceBurst:null;
    pickupAge=sincePickup>=0 && sincePickup<CATCH_LIFE?sincePickup:null;
    if(!loaded){updateFallback(s,time);return;}
    for(let i=0;i<drops;i++)groundBottle(f.drops[i],time,s.time);
    if(burstAge!==null)fracture(pulse,burstAge);
    if(pickupAge!==null)catchBottle(s,pickupAge);
    mesh.visible=quads>0; geometry.setDrawRange(0,quads*6);
    if(quads)for(const a of [positions,uv,colors]){
      a.clearUpdateRanges();a.addUpdateRange(0,quads*4*a.itemSize);a.needsUpdate=true;
    }
    peakQuads=Math.max(peakQuads,quads);
  }
  update.snapshot=()=>({loaded,fallback:!loaded,drops,pickups,bursts,cleared,repelled,lastBurst,
    burstAge,pickupAge,quads,peakQuads,maxQuads:MAX_QUADS,drawCalls:quads?1:0});
  update.ready=ready;
  update.reset=reset;
  update.dispose=()=>{
    disposed=true;reset();mesh.removeFromParent();fallback.removeFromParent();
    geometry.dispose();material.map?.dispose();material.dispose();
    const geometries=new Set(),materials=new Set();
    fallback.traverse(item=>{if(item.isMesh){geometries.add(item.geometry);materials.add(item.material);}});
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
  };
  return update;
}
