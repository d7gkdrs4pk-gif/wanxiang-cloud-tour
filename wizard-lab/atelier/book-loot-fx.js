import * as THREE from 'three';
import {RIGHT, DOWN} from './world.js?v=w05';

const ATLAS = new URL('./assets/book-loot-g22.webp?v=g22', import.meta.url).href;
const SEAL = 0, STAR = 1, FIRST_SPARK = 2;
const PAGE_LIMIT = 3, PICKUP_LIMIT = 5;
const QUAD_LIMIT = 1 + PAGE_LIMIT * 2 + PICKUP_LIMIT * 3;
const PICKUP_LIFE = .76, GATHER_TIME = .18;
const TAU = Math.PI * 2;
const faceUp = new THREE.Vector3(-DOWN.x * .624695, .780869, -DOWN.z * .624695);
const gold = new THREE.Color('#fffaf0'), teal = new THREE.Color('#aff4dc');

export function createBookLootFX({scene,toWorld}) {
  const geometry = new THREE.BufferGeometry();
  function attribute(name,size) {
    const array = new THREE.Float32BufferAttribute(QUAD_LIMIT * 4 * size, size);
    array.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name,array);
    return array;
  }
  const position = attribute('position',3), uv = attribute('uv',2), color = attribute('color',4);
  const index = new Uint16Array(QUAD_LIMIT*6);
  for (let i=0; i<QUAD_LIMIT; i++) {
    const v=i*4;
    index.set([v,v+1,v+2,v,v+2,v+3],i*6);
  }
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.setDrawRange(0,0);
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide,
    forceSinglePass:true, toneMapped:false, fog:false
  });
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name='温室书页 · 金印与收录星光';
  mesh.frustumCulled=false;
  mesh.renderOrder=10;
  mesh.visible=false;
  scene.add(mesh);

  const center = new THREE.Vector3();
  const pickups = Array.from({length:PICKUP_LIMIT},()=>({active:false}));
  let disposed=false, loaded=false, cursor=0, lastEventId=0, previousTime=0;
  let quads=0, peakQuads=0, pages=0, chestHint=false, activePickups=0, rulePickups=0, spellPickups=0;
  const ready=new THREE.TextureLoader().loadAsync(ATLAS).then(texture=>{
    if(disposed){texture.dispose();return false;}
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    material.map=texture;
    material.needsUpdate=true;
    loaded=true;
    return true;
  }).catch(()=>false);

  // Positions are in the same camera-relative garden coordinates as the pickup radius.
  function stamp(frame,x,y,height,size,angle,opacity,tint,floor=false) {
    if(opacity<=.015 || quads===QUAD_LIMIT)return;
    toWorld(x,y,height,center);
    const vertical=floor?DOWN:faceUp, cos=Math.cos(angle), sin=Math.sin(angle);
    const col=frame%4, row=Math.floor(frame/4);
    for(let j=0;j<4;j++){
      const u=Number(j===1 || j===2), v=Number(j>=2);
      const dx=((u-.5)*cos-(v-.5)*sin)*size, dy=((u-.5)*sin+(v-.5)*cos)*size;
      const idx=quads*4+j;
      position.setXYZ(idx,center.x+RIGHT.x*dx+vertical.x*dy,center.y+vertical.y*dy,center.z+RIGHT.z*dx+vertical.z*dy);
      uv.setXY(idx,(col+u)/4,1-(row+1-v)/3);
      color.setXYZW(idx,tint.r,tint.g,tint.b,opacity);
    }
    quads++;
  }

  function accept(events,now) {
    for(const e of events) {
      if(e.id<=lastEventId)continue;
      lastEventId=e.id;
      if(e.type!=='bookRuleCollected' && e.type!=='bookSpellCollected')continue;
      if(!Number.isFinite(e.x) || !Number.isFinite(e.y))continue;
      if(e.type==='bookRuleCollected')rulePickups++;
      else spellPickups++;
      const at=e.time??now;
      if(now-at>=PICKUP_LIFE)continue;
      const burst=pickups[cursor];
      cursor=(cursor+1)%PICKUP_LIMIT;
      Object.assign(burst,{active:true,at,x:e.x,y:e.y,rule:e.type==='bookRuleCollected',
        tint:e.spellId==='wind'?teal:gold});
    }
  }

  function collect(burst,now) {
    const age=Math.max(0,now-burst.at);
    if(age>=PICKUP_LIFE){burst.active=false;return;}
    activePickups++;
    const height=burst.rule?1.14:1.3;
    if(age<GATHER_TIME) {
      const remaining=1-age/GATHER_TIME;
      for(let i=0;i<3;i++) {
        const a=i*TAU/3+remaining*.46+.3, radius=.63*remaining;
        stamp(STAR,burst.x+Math.cos(a)*radius,burst.y,height+Math.sin(a)*radius,
          .33+.13*(1-remaining),a*.3,.9,burst.tint);
      }
      return;
    }
    const release=age-GATHER_TIME;
    const frame=Math.min(7,Math.floor(release*15));
    stamp(FIRST_SPARK+frame,burst.x,burst.y,height+release*.64,2.17,0,
      Math.min(1,(PICKUP_LIFE-age)*9),burst.tint);
  }

  function reset() {
    for(const item of pickups)item.active=false;
    cursor=lastEventId=previousTime=quads=peakQuads=pages=activePickups=rulePickups=spellPickups=0;
    chestHint=false;
    mesh.visible=false;
    geometry.setDrawRange(0,0);
  }

  function update(s,events=[]) {
    if(disposed)return;
    const book=s.grimoire;
    if(!book){reset();return;}
    if(s.time<previousTime)reset();
    previousTime=s.time;
    accept(events,s.time);
    quads=pages=activePickups=0;
    chestHint=false;
    if(loaded) {
      const chest=book.chest;
      if(chest && !chest.opened && !chest.skipped) {
        // One quiet bookmark glint. Only a loose technique page has the ground seal.
        const phase=(s.time%1.85)/1.85;
        const light=.33+.60*Math.max(0,1-Math.abs(phase-.36)*4);
        stamp(STAR,chest.x+.55,chest.y+.18,1.12,.50+.16*light,.19,light,teal);
        chestHint=true;
      }
      for(const page of book.loot) {
        if(pages>=PAGE_LIMIT)break;
        const t=s.time-page.droppedAt;
        const pulse=.5+.5*Math.sin(t*3);
        stamp(SEAL,page.x,page.y,.09,2.06+.09*pulse,t*.23,.86+.13*pulse,gold,true);
        const sway=.44*Math.cos(t*2.3+.4);
        stamp(STAR,page.x+sway,page.y-.04,1.88+.09*Math.sin(t*2),.60+.13*pulse,t*.22,.88,gold);
        pages++;
      }
      for(const burst of pickups)if(burst.active)collect(burst,s.time);
    }
    mesh.visible=quads>0;
    geometry.setDrawRange(0,quads*6);
    if(quads)for(const attr of [position,uv,color]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,quads*4*attr.itemSize);
      attr.needsUpdate=true;
    }
    peakQuads=Math.max(peakQuads,quads);
  }

  function snapshot() {
    return {loaded,pages,chestHint,activePickups,rulePickups,spellPickups,quads,peakQuads,
      drawCalls:quads?1:0,maxQuads:QUAD_LIMIT};
  }
  function dispose() {
    disposed=true;
    reset();
    loaded=false;
    mesh.removeFromParent();
    material.map?.dispose();
    material.dispose();
    geometry.dispose();
  }
  return {ready,update,reset,dispose,snapshot};
}
