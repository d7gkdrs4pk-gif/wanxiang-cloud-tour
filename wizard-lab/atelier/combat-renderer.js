import * as THREE from 'three';

// W05 atelier only: fixed shared geometry pools. Gameplay owns every hit and target; this
// module only visualises the supplied snapshot and already-occurred events.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => 1 - (1 - clamp(x)) ** 3;
const smooth = x => { const k = clamp(x); return k * k * (3 - 2 * k); };
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const C = {
  ink: '#76536f', inkLight: '#a27f9d', dark: '#302d48', cream: '#fff0c9',
  stem: '#c7b697', cap: '#718777', spots: '#e6dcb6', elite: '#af6f88',
  ice: '#a8e3f0', iceWhite: '#e8fbfb', plum: '#a17ebc',
  lightning: '#c9f5fa', coral: '#ef927e', warm: '#ffdcab', mist: '#d8eef5'
};
const SPELL_COLORS=Object.freeze({ice:'#45caff',fire:'#ff6c24',lightning:'#7f43ff',wind:'#3bd5a5',mirror:'#f16fb8'});
const VISUAL_BUDGET=Object.freeze({version:'W.05.2',maxPools:18,instancedPools:16,electricRibbonBatches:1,fireRibbonBatches:1,fxToneMapped:false,bloom:false,
  chainTrailSeconds:.78,chainOuterWorldWidth:.48,chainCoreWorldWidth:.055,
  projectileTrailSeconds:.3,hitFlowerSeconds:.45,steamSeconds:.95,
  referenceViewHeight:31,referenceCSSHeight:844,
  referenceCSSPixels:{chainGlow:13.07,chainCore:1.5,swordFullLength:39.2},
  electricity:{vertices:36864,maxTriangles:12288,requests:256,nodeCount:'12–16 uneven points',jitterSeconds:.05,glow:'procedural ribbon edge gradient; no bloom'},
  fire:{vertices:32768,maxTriangles:10922,requests:256,noiseTexture:[128,128],burstVisualSeconds:.85,groundFlow:'cosmetic only; original event radius',shape:'curled hot-core tongues, ragged spiral groundflow, embers and short smoke',bloom:false},
  sword:{fullLength:1.44,geometry:'closed diamond cross-section, ridge, pointed blade, gold guard, purple grip and pommel',pools:2},
  tornado:{worldHeight:3.75,iceSwordFullLength:1.13,damageRadius:'snapshot area.r unchanged'},
  shapes:['sword','fireball','chain','tornado','mirror-bolts'],physicalCopies:'snapshot IDs only',
  steamDamageRadius:'event.r, fixed circle',steamCosmeticRadiusMultiplier:1.25});
const COVERAGE_KEYS=['autoGather','manualGather','muzzle','projectileHeads','projectileTrailSegments',
  'iceFlowers','chainLinks','chainBranches','steamBursts','steamRings','steamPuffs','spawnRings','haloInstances',
  'swordProjectiles','swordOrbitBlades','tornadoSwords','windupSwords','swordFittings','fireballProjectiles','fireOrbitBodies','tornadoAreas','windRibbons','mirrorProjectiles','mirrorOrbitBodies','lightningOrbitBodies','mirrorEchoes','orbitAreas','areaPulses','fireBursts','electricMainArcs','electricAmbientArcs','electricBranches','electricSecondaryBranches','electricGroundCrawls','electricImpactNodes','fireTongues','fireGroundFlows','fireEmbers','fireSmoke'];

// One bounded, non-instanced ribbon draw contains every electrical filament.
// Alpha is interpolated across the strip, providing soft optical glow without
// a post-processing pass or additive washing-out of the bright garden floor.
function createElectricRibbonBatch(group,cameraNormal,right,front){
  const capacity=36864,requestCapacity=256,positions=new Float32Array(capacity*3),colors=new Float32Array(capacity*3),alphas=new Float32Array(capacity),edges=new Float32Array(capacity);
  const geometry=new THREE.BufferGeometry();
  for(const[name,array,size]of[['position',positions,3],['color',colors,3],['electricAlpha',alphas,1],['electricEdge',edges,1]])geometry.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float electricAlpha; attribute float electricEdge; varying float vElectricAlpha; varying float vElectricEdge;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvElectricAlpha=electricAlpha;vElectricEdge=electricEdge;');
    shader.fragmentShader='varying float vElectricAlpha; varying float vElectricEdge;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vElectricAlpha*(1.0-smoothstep(0.42,1.0,abs(vElectricEdge)));');
  };
  material.customProgramCacheKey=()=> 'w051-electric-ribbon-soft-edges';
  const mesh=new THREE.Mesh(geometry,material);mesh.name='W051-electric-fractal-ribbon';mesh.frustumCulled=false;mesh.renderOrder=10;mesh.visible=false;geometry.setDrawRange(0,0);group.add(mesh);
  const requests=Array.from({length:requestCapacity},()=>({ax:0,ay:0,az:0,bx:0,by:0,bz:0,gx:0,gy:0,gz:0,seed:0,age:0,alpha:0,fire:false,ambient:false}));
  const nodes=new Float64Array(51),sideVectors=new Float64Array(51),widths=new Float64Array(17),savedNodes=new Float64Array(51);
  const A=new THREE.Vector3(),B=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3(),perp=new THREE.Vector3(),tint=new THREE.Color();
  const blue={glow:new THREE.Color('#0865f5'),mid:new THREE.Color('#2abfff'),core:new THREE.Color('#efffff')};
  const gold={glow:new THREE.Color('#f97b1c'),mid:new THREE.Color('#ffcc4d'),core:new THREE.Color('#ffffe9')};
  let count=0,n=0,frameDrops=0,totalDrops=0,peakVertices=0;
  let counters={main:0,ambient:0,branches:0,secondary:0,ground:0};
  const noise=(seed,i,tick=0)=>{let v=Math.imul((seed|0)^Math.imul(i+11,374761393)^Math.imul(tick+1,668265263),1274126177);v^=v>>>13;v=Math.imul(v,2246822519);return((v^(v>>>16))>>>0)/4294967295;};
  function queue(a,b,{seed=0,age=0,alpha=1,fire=false,ambient=false,ground=null}={}){
    if(count>=requestCapacity){frameDrops++;return;}
    const r=requests[count++];r.ax=a.x;r.ay=a.y;r.az=a.z;r.bx=b.x;r.by=b.y;r.bz=b.z;r.seed=seed;r.age=age;r.alpha=alpha;r.fire=fire;r.ambient=ambient;
    r.gx=ground?.x??b.x;r.gy=ground?.y??.045;r.gz=ground?.z??b.z;
  }
  function vertex(x,y,z,c,alpha,edge){const i=n++;positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z;colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;alphas[i]=alpha;edges[i]=edge;}
  function strip(points,N,width,c,alpha){
    const needed=(N-1)*6;if(n+needed>capacity){frameDrops++;return false;}
    for(let i=0;i<N;i++){
      const lo=Math.max(0,i-1)*3,hi=Math.min(N-1,i+1)*3;
      tangent.set(points[hi]-points[lo],points[hi+1]-points[lo+1],points[hi+2]-points[lo+2]);
      side.crossVectors(cameraNormal,tangent);if(side.lengthSq()<1e-8)side.copy(right);else side.normalize();
      side.multiplyScalar(width*widths[i]*.5);sideVectors[i*3]=side.x;sideVectors[i*3+1]=side.y;sideVectors[i*3+2]=side.z;
    }
    for(let i=0;i<N-1;i++){
      const a=i*3,b=(i+1)*3;
      for(let j=0;j<6;j++){const index=j===0||j===1||j===3?a:b,edge=j===0||j===3||j===5?-1:1;vertex(points[index]+sideVectors[index]*edge,points[index+1]+sideVectors[index+1]*edge,points[index+2]+sideVectors[index+2]*edge,c,alpha,edge);}
    }
    return true;
  }
  function path(r,N,seed,ax=r.ax,ay=r.ay,az=r.az,bx=r.bx,by=r.by,bz=r.bz,spread=1,arch=.35){
    const tick=Math.floor(r.age/.05),dx=bx-ax,dy=by-ay,dz=bz-az,length=Math.hypot(dx,dy,dz);
    tangent.set(dx,dy,dz);perp.crossVectors(cameraNormal,tangent);if(perp.lengthSq()<1e-8)perp.copy(right);else perp.normalize();
    for(let i=0;i<N;i++){
      const u=i===0?0:i===N-1?1:(i+(noise(seed,i,0)-.5)*.65)/(N-1),envelope=Math.sin(u*Math.PI);
      const jitter=(noise(seed,i,tick)*2-1)*Math.min(.3,length*.15)*spread*envelope;
      const micro=(noise(seed+731,i,tick)*2-1)*.14*spread*envelope;
      const yJitter=(noise(seed+193,i,tick)*2-1)*.13*spread*envelope;
      nodes[i*3]=ax+dx*u+perp.x*jitter+front.x*micro;
      nodes[i*3+1]=ay+dy*u+perp.y*jitter+envelope*arch+yJitter;
      nodes[i*3+2]=az+dz*u+perp.z*jitter+front.z*micro;
      widths[i]=(i===0||i===N-1)?.6:.64+noise(seed+51,i,tick)*.74;
    }
  }
  function main(r){
    const N=r.ambient?9:12+Math.floor(noise(r.seed,71)*5),palette=r.fire?gold:blue;
    const pulse=.72+.28*Math.exp(-((r.age/.045)**2))+.28*Math.exp(-(((r.age-.19)/.045)**2))+.12*Math.exp(-(((r.age-.37)/.05)**2));
    const alpha=r.alpha*(r.ambient?1:1-smooth((r.age-.49)/.29));if(alpha<.01)return;
    path(r,N,r.seed,undefined,undefined,undefined,undefined,undefined,undefined,r.ambient?.72:1,r.ambient?.08:.36);
    const width=r.ambient?.63:1;
    // Reserve the entire three-layer trunk together. Decorations cannot leave
    // a white core or a valid hit's main filament partially missing.
    if(n+(N-1)*18>capacity){frameDrops++;return;}
    strip(nodes,N,.48*width,palette.glow,alpha*.3);
    strip(nodes,N,.17*width,palette.mid,alpha*.91);
    strip(nodes,N,.055*width,palette.core,alpha*Math.min(1,pulse));
    if(r.ambient)counters.ambient++;else counters.main++;
  }
  function decorations(r){
    if(r.ambient||r.age>.52)return;
    const palette=r.fire?gold:blue,alpha=r.alpha*(1-smooth((r.age-.2)/.32));
    const N=12+Math.floor(noise(r.seed,71)*5);path(r,N,r.seed);savedNodes.set(nodes);
    for(let j=0;j<3;j++){
      const idx=Math.min(N-2,2+j*Math.floor((N-4)/3)),i=idx*3,sign=j%2?-1:1;
      const length=.38+noise(r.seed,j+91)*.5;
      const ax=savedNodes[i],ay=savedNodes[i+1],az=savedNodes[i+2];
      const bx=ax+right.x*sign*length+front.x*.17,by=ay+.16+noise(r.seed,j+122)*.27,bz=az+right.z*sign*length+front.z*.17;
      path(r,6,r.seed+j*283,ax,ay,az,bx,by,bz,.72,.04);
      if(n+60>capacity){frameDrops++;break;}strip(nodes,6,.13,palette.mid,alpha*.9);strip(nodes,6,.052,palette.core,alpha*.98);counters.branches++;
      const sx=nodes[9],sy=nodes[10],sz=nodes[11];
      path(r,4,r.seed+j*651+42,sx,sy,sz,sx+right.x*sign*.28,sy-.24,sz+right.z*sign*.28,.65,.02);
      if(n+36<=capacity){strip(nodes,4,.054,palette.mid,alpha*.9);strip(nodes,4,.034,palette.core,alpha*.94);counters.secondary++;}else frameDrops++;
    }
    if(r.age>.38)return;
    const groundAlpha=r.alpha*(1-smooth((r.age-.12)/.26));
    for(let j=0;j<4;j++){
      const angle=noise(r.seed,j+313)*TAU,reach=.45+noise(r.seed,j+417)*.48;
      const bx=r.gx+(right.x*Math.cos(angle)+front.x*Math.sin(angle))*reach,bz=r.gz+(right.z*Math.cos(angle)+front.z*Math.sin(angle))*reach;
      path(r,6,r.seed+j*151+974,r.gx,r.gy,r.gz,bx,r.gy+.012,bz,.5,0);
      // Keep all ground crawls just above the ground, never underground.
      for(let i=0;i<6;i++)nodes[i*3+1]=r.gy+.005+(i%2)*.012;
      if(n+60>capacity){frameDrops++;break;}strip(nodes,6,.085,palette.mid,groundAlpha*.9);strip(nodes,6,.04,palette.core,groundAlpha*.98);counters.ground++;
    }
  }
  function clear(){count=n=frameDrops=0;counters={main:0,ambient:0,branches:0,secondary:0,ground:0};geometry.setDrawRange(0,0);mesh.visible=false;}
  function flush(){
    for(let i=0;i<count;i++)if(!requests[i].ambient)main(requests[i]);
    for(let i=0;i<count;i++)if(requests[i].ambient)main(requests[i]);
    for(let i=0;i<count;i++)decorations(requests[i]);
    geometry.setDrawRange(0,n);mesh.visible=n>0;if(n)for(const name of['position','color','electricAlpha','electricEdge']){const a=geometry.attributes[name];a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;}
    peakVertices=Math.max(peakVertices,n);totalDrops+=frameDrops;
  }
  function snapshot(){return{vertices:n,capacity,triangles:n/3,drawCalls:n?1:0,requests:count,requestCapacity,peakVertices,optionalBudgetDrops:frameDrops,totalOptionalBudgetDrops:totalDrops,overflow:0,...counters};}
  function reset(){clear();totalDrops=peakVertices=0;}
  return{queue,flush,clear,snapshot,reset,dispose(){geometry.dispose();material.dispose();mesh.removeFromParent();}};
}

// W05.2 original fire art: one bounded transparent mesh, no bloom or image asset.
// Curved strips carry a hot centre, orange body and red edge; a tiny repeating
// value-noise texture tears the tips and advects upward through every tongue.
function createFireRibbonBatch(group,cameraNormal,right,front){
  const capacity=32768,requestCapacity=256,positions=new Float32Array(capacity*3),colors=new Float32Array(capacity*3),alphas=new Float32Array(capacity),uvs=new Float32Array(capacity*2),seeds=new Float32Array(capacity),modes=new Float32Array(capacity);
  const geometry=new THREE.BufferGeometry();
  for(const[name,array,size]of[['position',positions,3],['color',colors,3],['fireAlpha',alphas,1],['fireUV',uvs,2],['fireSeed',seeds,1],['fireMode',modes,1]])geometry.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));
  const size=128,noiseBytes=new Uint8Array(size*size*4);
  const hash=(x,y)=>{let k=Math.imul(x+31,374761393)^Math.imul(y+73,668265263);k=Math.imul(k^(k>>>13),1274126177);return((k^(k>>>16))>>>0)/4294967295;};
  const value=(x,y,scale)=>{x/=scale;y/=scale;const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy),a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);return(a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const n=.56*value(x,y,18)+.29*value(x,y,7)+.15*value(x,y,3),i=(y*size+x)*4;noiseBytes[i]=noiseBytes[i+1]=noiseBytes[i+2]=Math.round(n*255);noiseBytes[i+3]=255;}
  const noiseMap=new THREE.DataTexture(noiseBytes,size,size,THREE.RGBAFormat);noiseMap.wrapS=noiseMap.wrapT=THREE.RepeatWrapping;noiseMap.magFilter=noiseMap.minFilter=THREE.LinearFilter;noiseMap.needsUpdate=true;
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});
  const timeUniform={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.fireNoise={value:noiseMap};shader.uniforms.fireTime=timeUniform;
    shader.vertexShader='attribute float fireAlpha; attribute vec2 fireUV; attribute float fireSeed; attribute float fireMode; varying float vFireAlpha; varying vec2 vFireUV; varying float vFireSeed; varying float vFireMode;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFireAlpha=fireAlpha;vFireUV=fireUV;vFireSeed=fireSeed;vFireMode=fireMode;');
    shader.fragmentShader='uniform sampler2D fireNoise; uniform float fireTime; varying float vFireAlpha; varying vec2 vFireUV; varying float vFireSeed; varying float vFireMode;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // Both existing noise reads advect upward. Their warped heat field,
      // rather than a fixed white centre stripe, makes yellow fire wisps.
      vec2 fireP=vec2(vFireUV.x*.75+vFireSeed,vFireUV.y*.36-fireTime*.5+vFireSeed*.37);
      float fireN=texture2D(fireNoise,fireP).r;
      float fireFine=texture2D(fireNoise,fireP*vec2(2.3,1.65)+vec2(fireN*.27+fireTime*.07,0.)).r;
      float fireField=fireN*.7+fireFine*.3;
      float fireEdge=1.-smoothstep(.64+fireN*.13,1.,abs(vFireUV.x)+fireFine*.035);
      float fireTear=mix(1.,smoothstep(.29,.55,fireField+.15*(1.-vFireUV.y)),smoothstep(.48,.96,vFireUV.y));
      float fireEmber=step(1.5,vFireMode)*step(vFireMode,2.5);
      float fireMask=mix(fireEdge*fireTear,fireEdge,fireEmber);
      float fireHeat=smoothstep(.36,.64,fireField+.045*(1.-vFireUV.y));
      fireHeat*=1.-smoothstep(.68,.99,abs(vFireUV.x));
      vec3 fireCool=mix(vec3(.47,.009,.001),vec3(1.,.13,.002),smoothstep(.22,.61,fireField));
      vec3 fireHot=mix(vec3(1.,.55,.025),vec3(1.,.83,.16),smoothstep(.58,.76,fireField));
      vec3 fireColor=mix(fireCool,fireHot,fireHeat);
      diffuseColor.rgb=mix(fireColor,vec3(1.,.82,.18),fireEmber);
      diffuseColor.a*=vFireAlpha*fireMask;

    `);
  };
  material.customProgramCacheKey=()=> 'w052-advected-fire-heat-v3';
  const mesh=new THREE.Mesh(geometry,material);mesh.name='W052-curled-flame-flow-batch';mesh.frustumCulled=false;mesh.renderOrder=9;mesh.visible=false;geometry.setDrawRange(0,0);group.add(mesh);
  const requests=Array.from({length:requestCapacity},()=>({x:0,y:0,z:0,dx:0,dy:1,dz:0,length:1,width:1,seed:0,phase:0,alpha:1,mode:0}));
  const points=new Float64Array(45),sideVectors=new Float64Array(45),widths=new Float64Array(15),cross=[-1,-.55,0,.55,1];
  const edge=new THREE.Color('#b62808'),body=new THREE.Color('#f85a08'),hot=new THREE.Color('#ffd24b'),tint=new THREE.Color();
  const tangent=new THREE.Vector3(),side=new THREE.Vector3();
  let n=0,count=0,frameDrops=0,totalDrops=0,peakVertices=0,tongues=0,groundFlows=0,embers=0;
  function queue(x,y,z,dx,dy,dz,length,width,seed,phase,alpha=1,mode=0){
    if(alpha<=.005||length<=.001||width<=.001)return;
    if(count>=requestCapacity){frameDrops++;return;}
    const r=requests[count++];r.x=x;r.y=y;r.z=z;r.dx=dx;r.dy=dy;r.dz=dz;r.length=length;r.width=width;r.seed=seed;r.phase=phase;r.alpha=clamp(alpha);r.mode=mode;
  }
  function vertex(index,j,r,N){
    const u=index/(N-1),c=cross[j],i=n++,p=index*3,s=sideVectors[p]*c,sy=sideVectors[p+1]*c,sz=sideVectors[p+2]*c;
    positions[i*3]=points[p]+s;positions[i*3+1]=points[p+1]+sy;positions[i*3+2]=points[p+2]+sz;
    const heat=Math.max(0,1-Math.abs(c)*2.8)*(1-u*.71);
    tint.copy(edge).lerp(body,clamp(1-Math.abs(c)*.8));tint.lerp(hot,smooth((heat-.42)/.54));
    if(r.mode===2)tint.copy(hot);
    colors[i*3]=tint.r;colors[i*3+1]=tint.g;colors[i*3+2]=tint.b;
    alphas[i]=r.alpha*(r.mode===2?1:1-smooth((u-.9)/.1));uvs[i*2]=c;uvs[i*2+1]=u;seeds[i]=r.seed*.173;modes[i]=r.mode;
  }
  function draw(r){
    const N=r.mode===1?15:r.mode===2?4:9,needed=(N-1)*24;
    if(n+needed>capacity){frameDrops++;return;}
    const norm=Math.hypot(r.dx,r.dy,r.dz)||1,ax=r.dx/norm,ay=r.dy/norm,az=r.dz/norm;
    for(let i=0;i<N;i++){
      const u=i/(N-1),p=i*3;
      if(r.mode===1){
        const angle=r.phase+u*1.16,radius=r.length*(.43+.54*u),wave=Math.sin(u*17+r.seed+r.phase*2)*r.width*.23;
        points[p]=r.x+(right.x*Math.cos(angle)+front.x*Math.sin(angle))*(radius+wave);
        points[p+1]=r.y+.012+Math.sin(u*12+r.phase)*.014;
        points[p+2]=r.z+(right.z*Math.cos(angle)+front.z*Math.sin(angle))*(radius+wave);
        widths[i]=r.width*(.18+.82*Math.sin(u*Math.PI)**.55);
      }else{
        const tipCurl=smooth((u-.5)/.5),wiggle=(Math.sin(u*5.4-r.phase*6+r.seed)*tipCurl*.37+Math.sin(r.phase*3+r.seed)*u*.045)*r.width;
        const depth=Math.sin(u*5-r.phase*5+r.seed)*tipCurl*r.width*.12;
        points[p]=r.x+ax*r.length*u+right.x*wiggle+front.x*depth;
        points[p+1]=r.y+ay*r.length*u+Math.sin(u*Math.PI)*r.width*.12;
        points[p+2]=r.z+az*r.length*u+right.z*wiggle+front.z*depth;
        const shape=r.mode===3?Math.sin(Math.PI*u)**.48*(1-u*.42):(.74+.26*Math.sin(Math.PI*u))*(1-u)**.45;
        widths[i]=r.width*(r.mode===2?.6:Math.max(.008,shape));
      }
    }
    for(let i=0;i<N;i++){
      const lo=Math.max(0,i-1)*3,hi=Math.min(N-1,i+1)*3;tangent.set(points[hi]-points[lo],points[hi+1]-points[lo+1],points[hi+2]-points[lo+2]);
      if(r.mode===1)side.set(-tangent.z,0,tangent.x);else side.crossVectors(cameraNormal,tangent);
      if(side.lengthSq()<1e-8)side.copy(right);else side.normalize();side.multiplyScalar(widths[i]*.5);sideVectors[i*3]=side.x;sideVectors[i*3+1]=side.y;sideVectors[i*3+2]=side.z;
    }
    for(let i=0;i<N-1;i++)for(let j=0;j<4;j++){vertex(i,j,r,N);vertex(i,j+1,r,N);vertex(i+1,j+1,r,N);vertex(i,j,r,N);vertex(i+1,j+1,r,N);vertex(i+1,j,r,N);}
    if(r.mode===1)groundFlows++;else if(r.mode===2)embers++;else tongues++;
  }
  function clear(){count=n=frameDrops=tongues=groundFlows=embers=0;geometry.setDrawRange(0,0);mesh.visible=false;}
  function flush(time){timeUniform.value=time;for(let i=0;i<count;i++)draw(requests[i]);geometry.setDrawRange(0,n);mesh.visible=n>0;
    if(n)for(const name of['position','color','fireAlpha','fireUV','fireSeed','fireMode']){const a=geometry.attributes[name];a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;}
    peakVertices=Math.max(peakVertices,n);totalDrops+=frameDrops;
  }
  function snapshot(){return{vertices:n,capacity,triangles:n/3,drawCalls:n?1:0,requests:count,requestCapacity,peakVertices,optionalBudgetDrops:frameDrops,totalOptionalBudgetDrops:totalDrops,overflow:0,tongues,groundFlows,embers,noiseTexture:[size,size],noiseBytes:noiseBytes.byteLength};}
  function reset(){clear();peakVertices=totalDrops=0;}
  return{queue,clear,flush,snapshot,reset,dispose(){geometry.dispose();material.dispose();noiseMap.dispose();mesh.removeFromParent();}};
}

function swordBladeGeometry(){
  const p=[],c=[],cross=[[-.105,0],[0,.043],[.105,0],[0,-.043]];
  const shades=['#3a95dc','#e4fcff','#84e6ff','#287fc5'].map(x=>new THREE.Color(x));
  const tri=(a,b,d,shade)=>{for(const v of[a,b,d]){p.push(...v);const k=v[1]>.8?new THREE.Color('#effeff'):shade;c.push(k.r,k.g,k.b);}};
  const base=cross.map(([x,z])=>[x,0,z]),shoulder=cross.map(([x,z])=>[x*.64,.79,z*.62]),tip=[0,1,0];
  for(let i=0;i<4;i++){const j=(i+1)%4;tri(base[i],base[j],shoulder[j],shades[i]);tri(base[i],shoulder[j],shoulder[i],shades[i]);tri(shoulder[i],shoulder[j],tip,shades[i]);}
  tri(base[0],base[2],base[1],shades[0]);tri(base[0],base[3],base[2],shades[3]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}
function swordFittingsGeometry(){
  const p=[],n=[],c=[],m=new THREE.Matrix4(),normal=new THREE.Matrix3(),q=new THREE.Quaternion(),v=new THREE.Vector3(),nn=new THREE.Vector3();
  const append=(geometry,tint,x,y,z,rz=0)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry,co=new THREE.Color(tint);
    m.compose(new THREE.Vector3(x,y,z),q.setFromAxisAngle(Z,rz),new THREE.Vector3(1,1,1));normal.getNormalMatrix(m);
    for(let i=0;i<g.attributes.position.count;i++){v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);nn.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(normal).normalize();p.push(v.x,v.y,v.z);n.push(nn.x,nn.y,nn.z);c.push(co.r,co.g,co.b);}
    g.dispose();if(g!==geometry)geometry.dispose();
  };
  append(new THREE.BoxGeometry(.44,.065,.11),'#eec96d',0,-.025,0);
  append(new THREE.BoxGeometry(.115,.055,.105),'#ffd98d',-.215,.005,0,.35);
  append(new THREE.BoxGeometry(.115,.055,.105),'#ffd98d',.215,.005,0,-.35);
  append(new THREE.CylinderGeometry(.038,.044,.225,6),'#7139a6',0,-.17,0);
  append(new THREE.OctahedronGeometry(.063,0),'#dcb555',0,-.315,0);
  append(new THREE.OctahedronGeometry(.036,0),'#9beaff',0,-.315,.04);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g;
}
function windRibbonGeometry(){
  const p=[],c=[],shade=new THREE.Color(),N=40;
  const point=(u,side)=>{const a=u*TAU*2.25,r=.17+.83*u+side*(.055+.065*u);return[Math.cos(a)*r,u*1.5+side*.018,Math.sin(a)*r];};
  for(let i=0;i<N;i++){const u=i/N,v=(i+1)/N,quad=[point(u,-1),point(u,1),point(v,1),point(v,-1)];
    for(const j of[0,1,2,0,2,3]){p.push(...quad[j]);shade.setRGB(.58+.42*v,.75+.25*v,.66+.34*v);c.push(shade.r,shade.g,shade.b);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}

function alphaMaterial(material) {
  material.transparent = true; material.depthWrite = false;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float visualAlpha; varying float vVisualAlpha;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvVisualAlpha=visualAlpha;');
    shader.fragmentShader = 'varying float vVisualAlpha;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= vVisualAlpha;');
  };
  material.customProgramCacheKey = () => 'w05-instanced-alpha-1';
  return material;
}
function softTexture(cloud = false) {
  const c = document.createElement('canvas'); c.width = c.height = cloud ? 128 : 64;
  const g = c.getContext('2d'), s = c.width;
  if (cloud) {
    for (const [x, y, r, a] of [[.32,.5,.29,.66],[.57,.43,.32,.7],[.76,.55,.22,.57],[.49,.64,.29,.6]]) {
      const grad = g.createRadialGradient(x*s,y*s,0,x*s,y*s,r*s);
      grad.addColorStop(0,'rgba(255,255,255,'+a+')'); grad.addColorStop(.55,'rgba(255,255,255,'+a*.6+')');
      grad.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=grad;g.fillRect(0,0,s,s);
    }
  } else {
    const grad=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s*.49);
    grad.addColorStop(0,'rgba(255,255,255,.8)');grad.addColorStop(.45,'rgba(255,255,255,.48)');
    grad.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=grad;g.fillRect(0,0,s,s);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function spellTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,63);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.17,'rgba(255,255,255,.97)');
  r.addColorStop(.37,'rgba(255,255,255,.55)');r.addColorStop(.7,'rgba(255,255,255,.16)');
  r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);
  g.fillStyle='rgba(255,255,255,.9)';g.beginPath();
  for(let i=0;i<16;i++){const a=i*Math.PI/8-Math.PI/2,rr=i%2?11:i%4?40:61;
    const x=64+Math.cos(a)*rr,y=64+Math.sin(a)*rr;i?g.lineTo(x,y):g.moveTo(x,y);}
  g.closePath();g.fill();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}

export function createCombatRenderer({ scene, toWorld, softwareRendering = false }) {
  const group=new THREE.Group();group.name='W05-atelier-fixed-pools';scene.add(group);
  const origin=toWorld(0,0,0), right=toWorld(1,0,0).sub(origin).normalize();
  const front=toWorld(0,1,0).sub(origin).normalize(), up=new THREE.Vector3(0,1,0);
  const yaw=Math.atan2(front.x,front.z), elevation=38.7*Math.PI/180;
  const cameraNormal=front.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(up,Math.sin(elevation));
  const cameraUp=up.clone().multiplyScalar(Math.cos(elevation)).addScaledVector(front,-Math.sin(elevation));
  const billboard=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,cameraUp,cameraNormal));
  const floorQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,yaw,0,'YXZ'));
  const dummy=new THREE.Object3D(), color=new THREE.Color(), baseColor=new THREE.Color();
  const frozenColor=new THREE.Color('#79bfdf'), flashColor=new THREE.Color(C.cream);
  const position=new THREE.Vector3(), aWorld=new THREE.Vector3(), bWorld=new THREE.Vector3(),electricGround=new THREE.Vector3();
  const liveStaffTip=new THREE.Vector3();let hasStaffTip=false;
  const v1=new THREE.Vector3(), v2=new THREE.Vector3(), q1=new THREE.Quaternion(), q2=new THREE.Quaternion();
  const weaponX=new THREE.Vector3(),weaponY=new THREE.Vector3(),weaponZ=new THREE.Vector3(),weaponMatrix=new THREE.Matrix4();
  const euler=new THREE.Euler(0,0,0,'YXZ'), cloudMap=softTexture(true), shadowMap=softTexture(false),spellMap=spellTexture();
  const pools=[], effects=[], history=new Map(), hurts=new Map(), launches=new Map(), seen=new Set();
  const electricity=createElectricRibbonBatch(group,cameraNormal,right,front);
  const flames=createFireRibbonBatch(group,cameraNormal,right,front);
  let visualNow=0, runId=null, disposed=false, aliveMap=new Map(),lastMuzzle=-99,latestSpell=null,latestConfigVersion=null;
  const coverage=Object.fromEntries(COVERAGE_KEYS.map(k=>[k,0])),peakCoverage={...coverage};
  const stats={version:'W.05.2',softwareRendering,frames:0,eventCount:0,visibleEnemies:0,visibleModels:0,frozenEnemies:0,
    activeEffects:0,drawCalls:0,triangles:0,peakDrawCalls:0,peakTriangles:0,poolOverflows:0,
    cosmeticBudgetDrops:0,cosmeticEventEvictions:0,lastActualHit:null,lastChainHit:null,lastSteam:null,lastEliteImpact:null,lastSpellHit:null,lastFireBurst:null};

  function world(x,y,h=0,out=position) {
    return out.copy(origin).addScaledVector(right,x).addScaledVector(front,y).addScaledVector(up,h);
  }
  function pool(name, geometry, material, capacity, faded=false, order=0) {
    if(faded){geometry.setAttribute('visualAlpha',new THREE.InstancedBufferAttribute(new Float32Array(capacity),1));alphaMaterial(material);}
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.name='combat-'+name;
    mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=order;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.setColorAt(0,new THREE.Color('#ffffff'));group.add(mesh);
    const p={name,mesh,geometry,material,capacity,n:0,faded,triangles:(geometry.index?geometry.index.count:geometry.attributes.position.count)/3};
    pools.push(p);return p;
  }
  const lambert=()=>new THREE.MeshLambertMaterial({color:'#ffffff'});
  const basic=()=>new THREE.MeshBasicMaterial({color:'#ffffff'});
  const fxBasic=()=>new THREE.MeshBasicMaterial({color:'#ffffff',toneMapped:false});
  const body=pool('bodies',new THREE.IcosahedronGeometry(1,0),lambert(),200);
  const profile=[[0,-.12],[.65,-.12],[.98,-.02],[1.03,.13],[.84,.43],[.45,.7],[0,.77]].map(p=>new THREE.Vector2(...p));
  const capGeometry=new THREE.LatheGeometry(profile,10),capVertexColors=[];
  for(let i=0;i<capGeometry.attributes.position.count;i++){
    const y=capGeometry.attributes.position.getY(i),f=smooth((y+.03)/.3);
    capVertexColors.push(.57+.43*f,.49+.51*f,.64+.36*f);
  }
  capGeometry.setAttribute('color',new THREE.Float32BufferAttribute(capVertexColors,3));
  const capMaterial=lambert();capMaterial.vertexColors=true;
  const cap=pool('bevel-caps',capGeometry,capMaterial,30);
  const eyes=pool('eyes',new THREE.SphereGeometry(1,6,3),basic(),64);
  const ink=pool('brows-pupils-mouths',new THREE.BoxGeometry(1,1,1),basic(),180);
  const ice=pool('crystal-coats',new THREE.OctahedronGeometry(1,0),lambert(),120,true,6);
  const shards=pool('needles-teeth-chips',new THREE.ConeGeometry(1,1,5),fxBasic(),512,true,9);
  const lines=pool('spell-lines',new THREE.BoxGeometry(1,1,1),fxBasic(),768,true,10);
  const orbs=pool('warm-cores',new THREE.SphereGeometry(1,8,4),fxBasic(),320,true,7);
  const mist=pool('cold-steam',new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffffff',map:cloudMap,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false}),64,true,12);
  const halos=pool('saturated-spell-halos',new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffffff',map:spellMap,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false}),160,true,11);
  const rings=pool('ground-telegraphs',new THREE.RingGeometry(.91,1,32),new THREE.MeshBasicMaterial({color:'#ffffff',side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false}),64,true,30);
  const shadows=pool('contact-shadows',new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffffff',map:shadowMap}),30,true,1);
  const blades=pool('faceted-sword-blades',swordBladeGeometry(),new THREE.MeshPhongMaterial({color:'#ffffff',vertexColors:true,shininess:65,specular:'#e8fbff',toneMapped:false}),224,true,8);
  const fittings=pool('gold-guards-purple-grips',swordFittingsGeometry(),new THREE.MeshPhongMaterial({color:'#ffffff',vertexColors:true,shininess:45,specular:'#fff0b0',toneMapped:false}),112,true,8);
  const wind=pool('three-dimensional-wind-ribbons',windRibbonGeometry(),new THREE.MeshBasicMaterial({color:'#ffffff',vertexColors:true,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false}),48,true,8);
  const mirrorShape=new THREE.Shape();mirrorShape.moveTo(0,.49);mirrorShape.lineTo(.23,.13);mirrorShape.lineTo(.19,-.27);mirrorShape.lineTo(0,-.49);mirrorShape.lineTo(-.19,-.27);mirrorShape.lineTo(-.23,.13);mirrorShape.closePath();
  const mirrorGeometry=new THREE.ExtrudeGeometry(mirrorShape,{depth:.065,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.028,bevelThickness:.024});mirrorGeometry.translate(0,0,-.0325);
  const mirrors=pool('rose-mirror-prisms',mirrorGeometry,new THREE.MeshPhongMaterial({color:'#ffffff',shininess:95,specular:'#fff2ff',toneMapped:false}),320,true,8);

  function put(p,x,y,z,sx,sy,sz,tint,alpha=1,rotation=null) {
    if(alpha<=.005||sx<=.0001||sy<=.0001||sz<=.0001)return;
    if(p.n>=p.capacity){stats.poolOverflows++;return;}
    const i=p.n++;dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);
    dummy.quaternion.copy(rotation||floorQ);dummy.updateMatrix();p.mesh.setMatrixAt(i,dummy.matrix);
    color.set(tint);p.mesh.setColorAt(i,color);
    if(p.faded)p.geometry.attributes.visualAlpha.setX(i,clamp(alpha));
  }
  function part(p,e,x,h,z,sx,sy,sz,tint,rx=0,ry=0,rz=0,alpha=1) {
    world(e.x+x,e.y+z,h);q1.setFromEuler(euler.set(rx,yaw+ry,rz,'YXZ'));
    put(p,position.x,position.y,position.z,sx,sy,sz,tint,alpha,q1);
  }
  function floor(p,x,y,h,sx,sz,tint,alpha=1){world(x,y,h);put(p,position.x,position.y,position.z,sx,sz,1,tint,alpha,floorQ);}
  function segment(a,b,width,tint,alpha=1,p=lines) {
    v1.subVectors(b,a);const length=v1.length();if(length<.001)return;
    q1.setFromUnitVectors(Y,v1.multiplyScalar(1/length));v2.addVectors(a,b).multiplyScalar(.5);
    put(p,v2.x,v2.y,v2.z,width,length,width,tint,alpha,q1);
  }
  function needle(at,direction,length,width,tint,alpha=1) {
    v1.copy(direction).normalize();q1.setFromUnitVectors(Y,v1);
    put(shards,at.x,at.y,at.z,width,length,width,tint,alpha,q1);
  }
  function puff(x,y,h,w,hh,tint,alpha,roll=0) {
    world(x,y,h);q1.copy(billboard);q2.setFromAxisAngle(Z,roll);q1.multiply(q2);
    put(mist,position.x,position.y,position.z,w,hh,1,tint,alpha,q1);
  }
  function haloWorld(at,w,h,tint,alpha,roll=0){
    q1.copy(billboard);q2.setFromAxisAngle(Z,roll);q1.multiply(q2);
    const before=halos.n;put(halos,at.x,at.y,at.z,w,h,1,tint,alpha,q1);
    if(halos.n>before)coverage.haloInstances++;
  }
  function halo(x,y,h,size,tint,alpha,roll=0){
    world(x,y,h,aWorld);haloWorld(aWorld,size,size,tint,alpha,roll);
  }
  function carrierOf(e){return e?.carrier||latestSpell?.carrier||'ice';}
  function modsOf(e){return e?.mods||latestSpell?.mods||{};}
  function hasIce(e){return carrierOf(e)==='ice'||(modsOf(e).ice||0)>0;}
  function primary(e){return SPELL_COLORS[carrierOf(e)]||SPELL_COLORS.ice;}
  function accent(e){return carrierOf(e)==='fire'?'#fff3a5':carrierOf(e)==='lightning'?'#fff172':carrierOf(e)==='wind'?'#d9fff2':carrierOf(e)==='mirror'?'#ffe5fc':'#effeff';}
  function sword(at,direction,length=1.06,alpha=1,icy=true){
    weaponY.copy(direction).normalize();weaponX.copy(right).addScaledVector(weaponY,-right.dot(weaponY));
    if(weaponX.lengthSq()<.01)weaponX.copy(cameraUp).addScaledVector(weaponY,-cameraUp.dot(weaponY));
    weaponX.normalize();weaponZ.crossVectors(weaponX,weaponY).normalize();
    q2.setFromRotationMatrix(weaponMatrix.makeBasis(weaponX,weaponY,weaponZ));
    put(blades,at.x,at.y,at.z,length,length,length,icy?'#ffffff':'#e7c4ff',alpha,q2);
    // A narrower raised crystal rib catches a separate facet highlight without a flat sprite.
    put(blades,at.x+weaponZ.x*.025,at.y+weaponZ.y*.025,at.z+weaponZ.z*.025,length*.39,length*.98,length*.48,'#e9fdff',alpha*.94,q2);
    const before=fittings.n;put(fittings,at.x,at.y,at.z,length,length,length,'#ffffff',alpha,q2);
    coverage.swordFittings+=fittings.n-before;
  }
  function fireball(at,direction,size=.29,alpha=1,seed=0){
    const scale=size/.29,dx=-direction.x,dy=-direction.y+.13,dz=-direction.z,phase=visualNow+seed*.13;
    // The pointed front is registered to the actual projectile; every flame
    // behind it is decoration, not a second projectile or collision body.
    flames.queue(at.x,at.y,at.z,dx,dy,dz,1.8*scale,1.08*scale,seed,phase,alpha,3);
    for(let j=0;j<2;j++){
      const back=(.2+j*.23)*scale,side=(j-.5)*.26*scale;
      flames.queue(at.x+dx*back+right.x*side,at.y+.06,at.z+dz*back+right.z*side,dx*.34,.82,dz*.34,(.82+j*.22)*scale,(.58-j*.065)*scale,seed+j*2.7,phase+j*.31,alpha*.93);
    }
    for(let j=0;j<3;j++){
      const u=(phase*(.8+j*.17)+j*.37)%1,back=(.35+u*1.6)*scale;
      flames.queue(at.x+dx*back+right.x*Math.sin(seed+j*7)*u*.23,at.y+u*.35,at.z+dz*back+right.z*Math.sin(seed+j*7)*u*.23,0,1,0,.08*scale,.045*scale,seed+j,phase,alpha*(1-u),2);
    }
  }
  function mirrorBolt(at,direction,size=.78,alpha=1){
    q1.copy(billboard);q2.setFromAxisAngle(Z,-Math.atan2(direction.dot(right),direction.dot(cameraUp)));q1.multiply(q2);
    put(mirrors,at.x,at.y,at.z,size,size,size,'#bc2b95',alpha,q1);
    bWorld.copy(at).addScaledVector(cameraNormal,.055);
    put(mirrors,bWorld.x,bWorld.y,bWorld.z,size*.64,size*.83,size*.55,'#ffd2f5',alpha*.94,q1);
  }
  function ribbon(x,y,h,r,height,tint,alpha,rotation=0){
    world(x,y,h);q1.setFromAxisAngle(Y,yaw+rotation);
    const before=wind.n;put(wind,position.x,position.y,position.z,r,height,r,tint,alpha,q1);
    coverage.windRibbons+=wind.n-before;
  }
  function flower(e,age,duration,size=1){
    const k=clamp(age/duration),alpha=1-smooth(k),h=e.chipHeight??impactHeight(e.enemyId);
    const before=halos.n+orbs.n;
    const carrier=carrierOf(e),outer=carrier==='ice'?'#3432bf':carrier==='fire'?'#d83e24':carrier==='wind'?'#177d69':carrier==='mirror'?'#8a216f':'#3c208f';
    halo(e.x,e.y,h,size*1.16,outer,alpha*.92,.2);
    halo(e.x,e.y,h+.015,size*.72,primary(e),alpha*.86,-.18);
    if(age<.16){
      const a=1-smooth(age/.16),r=.13+ease(age/.12)*.07;
      part(orbs,e,0,h,0,r,r,r,accent(e),0,0,0,a*.98);
    }
    if(halos.n+orbs.n>before)coverage.iceFlowers++;
  }
  function sampleTrail(launch,x,y,z,at=visualNow){
    if(!launch.points){launch.points=new Float32Array(24);launch.times=new Float64Array(8);launch.count=0;launch.head=0;launch.last=-99;}
    const previous=(launch.head+7)%8,pi=previous*3;
    if(launch.count&&Math.hypot(x-launch.points[pi],y-launch.points[pi+1],z-launch.points[pi+2])<.015)return;
    if(launch.count&&at-launch.last<.022)return;
    const i=launch.head;launch.points[i*3]=x;launch.points[i*3+1]=y;launch.points[i*3+2]=z;launch.times[i]=at;
    launch.head=(i+1)%8;launch.count=Math.min(8,launch.count+1);launch.last=at;
  }
  function drawTrails(){
    for(const l of launches.values()){
      if(!l.points||l.count<2)continue;
      for(let i=1;i<l.count;i++){
        const from=(l.head-l.count+i-1+16)%8,to=(from+1)%8;
        const age=visualNow-l.times[to],alpha=(1-clamp(age/.3))*.85;if(alpha<=.02)continue;
        aWorld.fromArray(l.points,from*3);bWorld.fromArray(l.points,to*3);
        const theme=l.carrier||'ice';
        if(theme==='fire'){
          v2.subVectors(aWorld,bWorld);const length=v2.length();
          flames.queue(bWorld.x,bWorld.y,bWorld.z,v2.x,v2.y+.07,v2.z,length+.14,.2,(i+l.born)*3,visualNow,alpha*.76,3);
        }else{
          segment(aWorld,bWorld,.1,theme==='ice'?'#6034db':SPELL_COLORS[theme],alpha);
          segment(aWorld,bWorld,.038,theme==='mirror'?'#fff0fa':theme==='wind'?'#e1fff6':'#8eeaff',alpha*.88);
        }coverage.projectileTrailSegments++;
      }
    }
  }
  function highlighted(tint,flash,frozenMix=0) {
    baseColor.set(tint);if(frozenMix)baseColor.lerp(frozenColor,frozenMix);
    baseColor.lerp(flashColor,clamp(flash));return baseColor;
  }
  function monster(e,scale=1,death=0,deathFlash=0) {
    const elite=!!e.elite||e.type==='elite', mushroom=elite||e.type==='sprout';
    const birth=(e.spawnT||0)>0?.18+.82*smooth(1-clamp(e.spawnT/.32)):1;
    const unit=(elite?2.14:1)*scale*birth, frozen=(e.frozenT||0)>0;
    const frozenMix=frozen?(elite?.24:.58):0;
    const identity=Number(e.id)||0, hit=hurts.get(e.id), hurtAge=hit?visualNow-hit.born:99;
    const flash=Math.max(deathFlash,hurtAge<.085?(1-hurtAge/.085)*.78:0);
    const chase=e.mode!=='windup'&&e.mode!=='recover';
    const walk=frozen||!chase?0:Math.sin(visualNow*7+identity*1.73);
    const wind=e.mode==='windup'?clamp((e.attackT||0)/(e.phaseDuration||.75)):0;
    const recover=e.mode==='recover'?Math.sin(clamp((e.attackT||0)/.16)*Math.PI):0;
    const squash=1-wind*.12-recover*.1-death*.55, lean=(hit?hit.dx:0)*Math.sin(clamp(hurtAge/.18)*Math.PI)*.09;
    const lift=(mushroom?.012:.035)*Math.abs(walk)*(1-death), stemColor=mushroom?C.stem:C.ink;
    floor(shadows,e.x,e.y,.009,.55*unit*(1+wind*.15),.35*unit,C.dark,.22*(1-death));
    const sy=unit*squash, hz=v=>v*sy+lift;
    // Rounded bodies and planted toes use one shared toy geometry.
    part(body,e,lean,hz(mushroom?.28:.34),0,(mushroom?.17:.27)*unit,(mushroom?.27:.32)*sy,.22*unit,highlighted(stemColor,flash,frozenMix),0,0,-lean);
    for(const side of[-1,1]){
      part(body,e,side*.14*unit,hz(.065)+Math.max(0,walk*side)*.035*unit,.055*unit,.105*unit,.065*unit,.14*unit,highlighted(mushroom?'#89788a':'#66516e',flash,frozenMix*.7));
      part(body,e,side*(mushroom?.205:.28)*unit+lean,hz(.29),.045*unit,.07*unit,.11*unit,.075*unit,highlighted(stemColor,flash,frozenMix),0,0,side*.3+walk*.08);
    }
    if(mushroom){
      part(cap,e,lean,hz(.51),-.005*unit,.4*unit,.43*sy,.37*unit,highlighted(elite?C.elite:C.cap,flash,frozenMix),.04+wind*.14,0,-.09-walk*.045-lean);
      for(const [x,z,h,s]of[[-.14,.08,.78,.07],[.13,.12,.76,.085],[.015,-.085,.84,.065]])
        part(body,e,x*unit+lean,hz(h),z*unit,s*unit,.023*unit,s*.8*unit,highlighted(elite?'#e8c1aa':C.spots,flash,frozenMix*.6));
    }else{
      for(const side of[-1,1])part(shards,e,side*.16*unit,hz(.69),-.01*unit,.065*unit,.17*unit,.065*unit,'#bba4cd',0,0,-side*.3);
    }
    // Keep the mushroom's face below and in front of its cap's projected rim.
    // At the fixed 38.7-degree camera the old .195 registration was hidden.
    // The fixed high camera must see the eyes below the cap, including squash.
    const eyeY=mushroom?.31:.435, faceZ=(mushroom?.34:.215)*unit;
    const player=latestPlayer, look=clamp(((player?.x||0)-e.x)*.01,-.013,.013)*unit;
    for(const side of[-1,1]){
      part(eyes,e,side*.083*unit+lean,hz(eyeY),faceZ,.064*unit,.077*unit,.035*unit,C.cream);
      part(ink,e,side*.083*unit+look+lean,hz(eyeY-.002),faceZ+.035*unit,.025*unit,.043*unit,.025*unit,C.dark);
      part(ink,e,side*.083*unit+lean,hz(eyeY+(mushroom?.065:.075)),faceZ+(mushroom?.066:.018)*unit,.095*unit,.025*unit,.034*unit,C.dark,0,0,side*(elite?.37:.24));
    }
    part(ink,e,lean,hz(eyeY-.115),faceZ+.006*unit,.13*unit,.035*unit,.028*unit,C.dark);
    for(const side of[-1,1])part(shards,e,side*.032*unit+lean,hz(eyeY-.13),faceZ+.025*unit,.018*unit,.04*unit,.018*unit,C.cream,Math.PI);
    if(frozen&&death<.3){
      part(ice,e,lean,hz(.35),0,.275*unit,.38*sy,.26*unit,'#75c5e4',0,.12,0,elite?.2:.44);
      for(const side of[-1,1]){
        part(ice,e,side*.16*unit,.065*unit,.07*unit,.15*unit,.09*unit,.12*unit,C.iceWhite,0,side*.2,side*.15,.85);
        if(!elite)part(shards,e,side*.235*unit,hz(.49),.07*unit,.065*unit,.31*unit,.065*unit,C.ice,0,0,-side*.42,.87);
      }
      if(!elite)part(shards,e,.025*unit,hz(mushroom?.79:.7),-.02*unit,.055*unit,.29*unit,.055*unit,C.iceWhite,0,.17,-.13,.9);
    }
    stats.visibleModels++;if(frozen&&!e.visualDeath)stats.frozenEnemies++;
  }
  let latestPlayer=null;
  function addFX(type,event,duration) {
    if(effects.length>=64){effects.shift();stats.cosmeticEventEvictions++;}
    const age=Number.isFinite(event.age)?Math.max(0,event.age):Math.max(0,(latestSnapshotTime||0)-(event.time||0));
    effects.push({type,born:visualNow-age,duration,event});
  }
  function impactHeight(enemyId) {
    const e=aliveMap.get(enemyId)||history.get(enemyId);
    return e?.elite||e?.type==='elite'?1.94:(e?.frozenT||0)>0?.99:.95;
  }
  let latestSnapshotTime=0;
  function accept(events,staffTip) {
    for(const e of events||[]){
      if(e.id!==undefined&&seen.has(e.id))continue;
      if(e.id!==undefined){seen.add(e.id);if(seen.size>512)seen.delete(seen.values().next().value);}
      stats.eventCount++;
      if(e.type==='spellWindup'||e.type==='autoWindup'){
        addFX('autoGather',e,Math.max(.18,e.duration||e.releaseAt-e.time||.31));
      }else if(e.type==='enemySpawn'&&e.entry==='growth'){
        addFX('spawn',e,.5);
      }else if(e.type==='spellShot'&&e.projectileId!==undefined){
        const launch={born:visualNow,carrier:carrierOf(e),configVersion:e.configVersion,tip:staffTip?[staffTip.x,staffTip.y,staffTip.z]:null};
        launches.set(e.projectileId,launch);
        if(staffTip)sampleTrail(launch,staffTip.x,staffTip.y,staffTip.z,visualNow-(e.age||0));
        if(visualNow-lastMuzzle>.045){addFX('muzzle',e,.2);lastMuzzle=visualNow;}
      }else if(e.type==='spellCast'){
        if(visualNow-lastMuzzle>.045){addFX('muzzle',e,.2);lastMuzzle=visualNow;}
      }else if(e.type==='spellHit'||e.type==='freeze'){
        const launch=launches.get(e.projectileId);
        if(launch){world(e.x,e.y,impactHeight(e.enemyId),aWorld);sampleTrail(launch,aWorld.x,aWorld.y,aWorld.z,visualNow-(e.age||0));}
        addFX(e.type,e,e.type==='freeze'?.5:.4);
        if(e.type==='spellHit')stats.lastSpellHit={id:e.id,enemyId:e.enemyId,projectileId:e.projectileId,areaId:e.areaId,bladeIndex:e.bladeIndex,carrier:carrierOf(e),time:e.time,hp:e.hp};
      }else if(e.type==='chainHit'){
        if(e.configVersion!==undefined&&latestConfigVersion!==null&&e.configVersion!==latestConfigVersion)continue;
        let previous=null;
        for(let i=effects.length-1;i>=0;i--){
          const p=effects[i];
          if(p.type==='chain'&&(p.event.sourceId??p.event.castId)===(e.sourceId??e.castId)&&p.event.index===(e.index||0)-1){previous=p.event;break;}
        }
        const targetHeight=impactHeight(e.enemyId);
        const fromCaster=carrierOf(e)==='lightning'&&!modsOf(e).wind&&Math.hypot((e.fromX??99)-(latestPlayer?.x||0),(e.fromY??99)-(latestPlayer?.y||0))<.45;
        addFX('chain',{...e,staffTip:(e.index||0)===0&&fromCaster&&staffTip?[staffTip.x,staffTip.y,staffTip.z]:null,
          fromHeight:previous?.targetHeight||.98,targetHeight,chipHeight:targetHeight},.78);
        stats.lastActualHit={kind:'chain',id:e.id,enemyId:e.enemyId,index:e.index,time:e.time};
        stats.lastChainHit={id:e.id,enemyId:e.enemyId,index:e.index,time:e.time,fromX:e.fromX,fromY:e.fromY,x:e.x,y:e.y};
      }else if(e.type==='fireBurst'){
        if(e.configVersion!==undefined&&latestConfigVersion!==null&&e.configVersion!==latestConfigVersion)continue;
        addFX('burst',e,.85);stats.lastFireBurst={id:e.id,x:e.x,y:e.y,r:e.r,time:e.time,hitIds:[...(e.hitIds||[])]};
      }else if(e.type==='areaPulse'){
        if((e.hitIds||e.targetIds||[]).length)addFX('areaPulse',e,.22);
      }else if(e.type==='spellArea'){
        addFX('areaBorn',e,.32);
      }else if(e.type==='steamBulge'){
        addFX('bulge',e,.16);stats.lastSteam={phase:'bulge',x:e.x,y:e.y,time:e.time};
      }else if(e.type==='steamBurst'){
        if(e.configVersion!==undefined&&latestConfigVersion!==null&&e.configVersion!==latestConfigVersion)continue;
        addFX('steam',e,.95);stats.lastSteam={phase:'burst',x:e.x,y:e.y,r:e.r||2,time:e.time,hitIds:[...(e.hitIds||[])]};
      }else if(e.type==='enemyHurt'){
        const dx=e.dirX??(e.x-(latestPlayer?.x||0)),dy=e.dirY??(e.y-(latestPlayer?.y||0)),n=Math.hypot(dx,dy)||1;
        hurts.set(e.enemyId,{born:visualNow-(e.age||0),dx:dx/n,dy:dy/n,source:e.source});
        stats.lastActualHit={kind:e.source||'hurt',id:e.id,enemyId:e.enemyId,time:e.time,hp:e.hp};
      }else if(e.type==='enemyDead'){
        const h=history.get(e.enemyId)||{};
        addFX('death',{...e,model:{...h,id:e.enemyId,type:e.enemyType||h.type||'mote',elite:e.enemyType==='elite'||h.elite,x:e.x,y:e.y,visualDeath:true}},.37);
      }else if(e.type==='eliteImpact'){
        addFX('stomp',e,.29);stats.lastEliteImpact={x:e.x,y:e.y,r:e.r||1.3,time:e.time};
      }else if(e.type==='comboWindup'){
        addFX('gather',e,.31);
      }
    }
  }
  function chipBurst(e,age,duration,count=5,tint=C.ice,boost=1) {
    const k=clamp(age/duration),alpha=(1-k)**1.6;
    const baseHeight=e.chipHeight??(e.enemyId!==undefined&&e.type!=='enemyDead'?impactHeight(e.enemyId)-.07:.35);
    const icy=tint===C.ice||tint===C.iceWhite;
    const desired=count;count=Math.min(count,Math.floor((shards.capacity-shards.n)/(icy?2:1)));
    stats.cosmeticBudgetDrops+=desired-count;
    for(let i=0;i<count;i++){
      const a=i*2.399963+(e.id||0)*.39,r=(.08+ease(k)*(.5+(i%3)*.17))*boost,h=baseHeight+Math.sin(k*Math.PI)*(.24+(i%2)*.2)*boost;
      world(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,h,aWorld);
      v2.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(front,Math.sin(a)).addScaledVector(up,.7-k).normalize();
      const length=(.28+(i%3)*.1)*(1-k*.35)*boost;
      needle(aWorld,v2,length,.075*boost,icy?'#2585ef':tint,alpha);
      if(icy){bWorld.copy(aWorld).addScaledVector(v2,length*.35);needle(bWorld,v2,length*.35,.043*boost,C.iceWhite,alpha);}
    }
  }
  function drawFX(f,age) {
    const e=f.event,k=clamp(age/f.duration);
    if(f.type==='chain'){
      world(e.fromX??latestPlayer?.x??e.x,e.fromY??latestPlayer?.y??e.y,e.fromHeight||.98,aWorld);
      if((e.index||0)===0&&e.staffTip)aWorld.fromArray(e.staffTip);
      world(e.x,e.y,e.targetHeight||.98,bWorld);
      const fire=carrierOf(e)==='fire'||!!modsOf(e).fire;
      world(e.x,e.y,.045,electricGround);
      electricity.queue(aWorld,bWorld,{seed:e.id??e.sourceId??0,age,alpha:.96,fire,ground:electricGround});
      if(age<.18){
        const a=1-smooth(age/.18),glow=fire?'#ffaf35':'#2abfff',core=fire?'#fff8c7':'#efffff';
        haloWorld(aWorld,.58,.58,glow,a*.72,.2);
        haloWorld(bWorld,.9,.9,glow,a*.9,-.25);
        haloWorld(bWorld,.37,.37,core,a*.98,.4);coverage.electricImpactNodes+=2;
      }
      if(age<.36&&hasIce(e))chipBurst(e,age,.36,4,C.iceWhite,.9);
    }else if(f.type==='spellHit'){
      flower(e,age,f.duration,carrierOf(e)==='fire'?1.12:.98);
      chipBurst(e,age,f.duration,hasIce(e)?5:3,hasIce(e)?C.ice:primary(e),1);
    }else if(f.type==='freeze'){
      chipBurst(e,age,f.duration,4,C.iceWhite,.9);
      if(age<.2)halo(e.x,e.y,impactHeight(e.enemyId),.95,'#2262e8',(1-age/.2)*.55,.4);
    }else if(f.type==='bulge'){
      const r=.64-.34*smooth(k),h=.43;
      part(orbs,e,0,h,0,r,r*.84,r,'#154dd9',0,0,0,.9);
      part(orbs,e,0,h,.018,r*.52,r*.53,r*.52,'#40dcff',0,0,0,.92);
      if(k>.35){const warm=.08+.18*smooth((k-.35)/.65);part(orbs,e,0,h,.04,warm,warm,warm,'#ffce72',0,0,0,.98);}
      halo(e.x,e.y,h,1.25-k*.35,'#3025c8',.7,-k*.6);
    }else if(f.type==='burst'){
      const r=e.r||1,seed=e.id||0,fade=1-smooth((age-.32)/.53),grow=.22+.78*ease(age/.12);
      const before=flames.snapshot().requests;
      // This is the one real, instantaneous fireBurst event. The torn spiral
      // and rising tongues last .85s as decoration, never a persistent hazard.
      for(let j=0;j<3;j++){
        world(e.x,e.y,.04,aWorld);
        flames.queue(aWorld.x,aWorld.y,aWorld.z,0,1,0,r*(.92+(j%2)*.08),r*(.33+(j%2)*.045),seed+j*3.1,seed*.13+j*TAU/3+age*.65,fade*.97,1);
      }
      world(e.x,e.y,.055,aWorld);flames.queue(aWorld.x,aWorld.y,aWorld.z,0,1,0,r*1.98*grow*(1-age*.27),r*1.5,seed+17,age,fade*.99);
      for(let j=0;j<4;j++){
        const angle=j*TAU/4+seed*.37,rr=r*(.17+(j%2)*.18)*grow;
        world(e.x+Math.cos(angle)*rr,e.y+Math.sin(angle)*rr,.055,aWorld);
        const length=r*(1.16+(j%3)*.23)*grow*(1-age*.35);
        flames.queue(aWorld.x,aWorld.y,aWorld.z,(right.x*Math.cos(angle)+front.x*Math.sin(angle))*.24,1,(right.z*Math.cos(angle)+front.z*Math.sin(angle))*.24,length,r*(.87+(j%2)*.14),seed+j*1.9,age+j*.17,fade*.97);
      }
      for(let j=0;j<12;j++){
        const u=clamp((age-.025*(j%3))/.75),angle=j*2.399+seed*.21,rr=(.12+u*(.8+(j%3)*.3))*r;
        world(e.x+Math.cos(angle)*rr,e.y+Math.sin(angle)*rr,.2+(u*2.9-u*u*1.6)*r,aWorld);
        flames.queue(aWorld.x,aWorld.y,aWorld.z,(right.x*Math.cos(angle)+front.x*Math.sin(angle))*.4,1,(right.z*Math.cos(angle)+front.z*Math.sin(angle))*.4,.11+(j%3)*.025,.035+(j%2)*.012,seed+j,age,(1-u)**1.4,2);
      }
      const smoke=smooth(age/.12)*(1-smooth((age-.45)/.4));
      for(let j=0;j<3;j++){
        const angle=j*TAU/3+seed*.3,rr=r*(.23+age*.25),size=r*(.58+age*.7);
        const beforeSmoke=mist.n;puff(e.x+Math.cos(angle)*rr,e.y+Math.sin(angle)*rr,.5+age*1.7,size,size*1.13,j%2?'#67564b':'#4b4141',smoke*.3,Math.sin(age*3+j)*.25);coverage.fireSmoke+=mist.n-beforeSmoke;
      }
      if(age<.16)halo(e.x,e.y,.08,r*1.25,'#ff7d16',(1-smooth(age/.16))*.72,.2);
      if(flames.snapshot().requests>before)coverage.fireBursts++;
    }else if(f.type==='areaBorn'||f.type==='areaPulse'){
      // Orbit collision happens only at its real blade roots, so no filled
      // disk suggests that the empty middle is dealing damage.
      const r=e.r||.55,alpha=(1-smooth(k))*.6;
      if(f.type==='areaBorn')floor(rings,e.x,e.y,.024,r,r,primary(e),alpha);
      else {coverage.areaPulses++;if(carrierOf(e)==='wind')ribbon(e.x,e.y,.07,r*.92,.6,'#93ffe1',alpha,(e.id||0)+age*9);}
    }else if(f.type==='steam'){
      const r=e.r||2,shock=1-smooth(age/.48);
      const effectBefore=rings.n+orbs.n+mist.n+halos.n+shards.n;
      const ringBefore=rings.n;
      // Actual R=2 is visible on the damage event. The larger second ring is only its aftershock.
      floor(halos,e.x,e.y,.018,r*2.25,r*2.25,'#2451ca',shock*.58);
      floor(rings,e.x,e.y,.032,r,r,'#ff8a27',shock);
      floor(rings,e.x,e.y,.034,r*.86,r*.86,'#19c9ff',shock*.98);
      const wave=r*(1+.25*ease(age/.28));
      floor(rings,e.x,e.y,.03,wave,wave,'#7655f1',(1-smooth(age/.48))*.76);
      coverage.steamRings+=rings.n-ringBefore;
      if(age<.22){
        const a=1-smooth(age/.22),size=.43+ease(age/.17)*.45;
        part(orbs,e,0,.45,0,size,size*.72,size,'#ffbd4b',0,0,0,a*.98);
        part(orbs,e,0,.49,.04,size*.56,size*.55,size*.56,'#f8feff',0,0,0,a);
        halo(e.x,e.y,.55,2.0,'#2e49de',a*.8,.13);
      }
      const steamLife=smooth(age/.07)*(1-smooth((age-.58)/.37));
      for(let i=0;i<8;i++){
        const angle=i*TAU/8+.2,rr=.24+ease(age/.32)*r*(.72+(i%3)*.08);
        const x=e.x+Math.cos(angle)*rr,y=e.y+Math.sin(angle)*rr;
        const h=.28+Math.sin(k*Math.PI)*(.43+(i%3)*.14),size=.8+ease(age/.35)*.8;
        const roll=Math.sin(i+age*2)*.32;
        const before=mist.n;puff(x,y,h,size,size*.78,i%2?'#3d9ed5':'#5eafe0',steamLife*.82,roll);
        puff(x-.05,y,h+.07,size*.57,size*.48,'#effbff',steamLife*.84,roll+.12);
        coverage.steamPuffs+=mist.n-before;
      }
      if(age<.5)chipBurst(e,age,.5,10,C.ice,1.4);
      if(rings.n+orbs.n+mist.n+halos.n+shards.n>effectBefore)coverage.steamBursts++;
    }else if(f.type==='stomp'){
      const r=e.r||1.3,wave=r*(1+.13*ease(k));
      floor(rings,e.x,e.y,.027,wave,wave,'#f18576',(1-k)*.95);
      floor(rings,e.x,e.y,.029,wave*.86,wave*.86,C.cream,(1-k)*.5);
    }else if(f.type==='death'){
      const model=e.model,pop=smooth(age/.22);
      if(age<.22&&stats.visibleModels<27&&body.n+8<=body.capacity)
        monster(model,Math.max(.02,1-pop),pop,1-clamp(age/.08));
      if(age>.055)chipBurst(e,age-.055,.31,5,model.type==='sprout'?C.spots:C.inkLight,.65);
    }else if(f.type==='gather'||f.type==='autoGather'||f.type==='muzzle'){
      const before=halos.n;
      const manual=f.type==='gather',muzzle=f.type==='muzzle';
      const a=muzzle?1-smooth(k):.45+.5*smooth(k),size=muzzle?.92:(manual?.65:.45)+(manual?.4:.25)*k;
      if(hasStaffTip){
        haloWorld(liveStaffTip,size,size,primary(e),a,-k*.5);
        haloWorld(liveStaffTip,size*.55,size*.55,accent(e),a*.96,k*.7);
        put(orbs,liveStaffTip.x,liveStaffTip.y,liveStaffTip.z,.065,.065,.065,accent(e),a,floorQ);
        if(!muzzle&&carrierOf(e)==='ice'){
          // This is a non-damaging preparation pose tied to a real windup.
          // The gold guard and full blade stay visible before the fast launch.
          const count=1+Math.min(1,modsOf(e).mirror||0);
          for(let i=0;i<count;i++){
            bWorld.copy(liveStaffTip).addScaledVector(right,.2+i*.48).addScaledVector(up,.04+Math.sin(visualNow*5+i)*.045);
            v2.copy(up).multiplyScalar(.88).addScaledVector(right,.47+i*.15).normalize();
            sword(bWorld,v2,1.06,.56+.44*smooth(k));coverage.windupSwords++;
          }
        }
      }
      if(halos.n>before)coverage[muzzle?'muzzle':manual?'manualGather':'autoGather']++;
    }else if(f.type==='spawn'){
      const r=.22+.4*ease(k),a=(1-smooth(k))*.72;
      const before=rings.n;floor(rings,e.x,e.y,.025,r,r,'#8051ca',a);
      floor(halos,e.x,e.y,.021,r*2.3,r*2.3,'#7349ce',a*.5);if(rings.n>before)coverage.spawnRings++;
    }
  }
  function projectiles(snapshot,staffTip) {
    let echoSlots=32;
    for(const p of snapshot.projectiles||[]){
      const target=aliveMap.get(p.targetId),tx=target?.x??p.x+(p.dirX??0),ty=target?.y??p.y+(p.dirY??1);
      const travelled=Math.hypot(p.x-(p.fromX??p.x),p.y-(p.fromY??p.y));
      const u=clamp(travelled/Math.max(.05,travelled+Math.hypot(tx-p.x,ty-p.y)));
      let launch=launches.get(p.id);
      if(!launch){launch={born:visualNow,carrier:carrierOf(p),tip:staffTip?[staffTip.x,staffTip.y,staffTip.z]:null};launches.set(p.id,launch);}
      const tip=launch.tip,targetH=impactHeight(p.targetId);
      const startH=tip?tip[1]-origin.y:1.35,h=startH*(1-u)+targetH*u;
      world(p.x,p.y,h,aWorld);
      if(tip){world(p.fromX??latestPlayer?.x??0,p.fromY??latestPlayer?.y??0,0,bWorld);aWorld.x+=(tip[0]-bWorld.x)*(1-u);aWorld.z+=(tip[2]-bWorld.z)*(1-u);}
      sampleTrail(launch,aWorld.x,aWorld.y,aWorld.z);
      world(tx,ty,targetH,bWorld);v2.subVectors(bWorld,aWorld).normalize();
      if(carrierOf(p)==='mirror'&&(p.age||0)<.12)v2.copy(right).multiplyScalar(p.dirX||0).addScaledVector(front,p.dirY||1).normalize();
      const theme=carrierOf(p),birth=.35+.65*smooth((p.age||0)/.09);
      if(p.kind==='sword'||theme==='ice'){
        // The pointed tip, not the hilt, is registered to the moving collider.
        const length=1.06*birth;v1.copy(aWorld).addScaledVector(v2,-length+.17);
        sword(v1,v2,length,1,true);coverage.swordProjectiles++;
      }else if(p.kind==='fireball'||theme==='fire'){
        fireball(aWorld,v2,.29*birth,1,p.id||0);coverage.fireballProjectiles++;
      }else{
        mirrorBolt(aWorld,v2,.83*birth);coverage.mirrorProjectiles++;
        // Cosmetic afterimages follow one actual ID. They have no targets/hits.
        const dx=p.dirX||0,dy=p.dirY||1;
        for(let j=1;j<=2&&echoSlots>0;j++,echoSlots--){
          world(p.x-dx*j*.3,p.y-dy*j*.3,h,bWorld);mirrorBolt(bWorld,v2,.7*birth,.28/j);coverage.mirrorEchoes++;
        }
      }
      coverage.projectileHeads++;
      bodyModifiers(p,p.x,p.y,h,p.age||0);
    }
  }
  function bodyModifiers(p,x,y,h,age){
    const mods=modsOf(p),carrier=carrierOf(p);
    if(mods.fire&&carrier!=='fire'){
      world(x,y,h,aWorld);flames.queue(aWorld.x,aWorld.y,aWorld.z,0,1,0,.6,.34,p.id||0,age,.86);
    }
    if(mods.ice&&carrier!=='ice')for(let j=0;j<2;j++){
      const a=age*4+j*Math.PI;world(x+Math.cos(a)*.2,y+Math.sin(a)*.2,h+.07,aWorld);
      v2.copy(up).addScaledVector(right,Math.cos(a)*.5).normalize();needle(aWorld,v2,.38,.065,j?'#effeff':'#27b7ef',.92);
    }
    if(mods.lightning&&carrier!=='lightning'){
      world(x-.22,y,h-.12,aWorld);world(x+.22,y,h+.21,bWorld);
      electricity.queue(aWorld,bWorld,{seed:(p.id||0)*37+5,age,alpha:.9,fire:carrier==='fire'||!!mods.fire,ambient:true});
    }
  }
  function areas(snapshot){
    for(const a of snapshot.areas||[]){
      const carrier=carrierOf(a),mods=modsOf(a),fade=smooth((a.age||0)/.12)*(1-smooth(((a.age||0)-(a.life-.22))/.22));
      const rot=a.rotation||0;
      if(a.kind==='orbit'){
        coverage.orbitAreas++;
        // A waist-low green sweep communicates the orbit without filling the
        // safe centre. Each solid body below is a real simulation blade.
        ribbon(a.x,a.y,.14,a.r,.31,'#32cf9b',fade*.4,rot);
        for(const b of a.blades||[]){
          const angle=b.angle||0,dx=-Math.sin(angle),dy=Math.cos(angle),h=.93+Math.sin(angle*2+rot)*.055;
          world(b.x,b.y,h,aWorld);v2.copy(right).multiplyScalar(dx).addScaledVector(front,dy).normalize();
          if(carrier==='ice'){
            v1.copy(aWorld).addScaledVector(v2,-.4);sword(v1,v2,1.02,fade);coverage.swordOrbitBlades++;
          }else if(carrier==='fire'){
            fireball(aWorld,v2,.27,fade,(a.id||0)+(b.index||0)*11);coverage.fireOrbitBodies++;
          }else if(carrier==='mirror'){
            mirrorBolt(aWorld,v2,.86,fade);coverage.mirrorOrbitBodies++;
          }else{
            // A real lightning collider is an angular conductor, not an ice sword.
            put(orbs,aWorld.x,aWorld.y,aWorld.z,.15,.21,.15,'#6d27de',fade);
            world(b.x,b.y,h+.26,bWorld);needle(bWorld,up,.38,.1,'#ffe96f',fade);
            world(b.x-dx*.28,b.y-dy*.28,h-.12,bWorld);
            electricity.queue(bWorld,aWorld,{seed:(a.id||0)*31+(b.index||0),age:a.age||0,alpha:fade,fire:!!mods.fire,ambient:true});
            coverage.lightningOrbitBodies++;
          }
          // Swept tail stays behind the actual blade, along its known orbit.
          const back=angle-.25,bx=a.x+Math.cos(back)*a.r,by=a.y+Math.sin(back)*a.r;
          world(b.x,b.y,h,aWorld);world(bx,by,h,bWorld);
          segment(bWorld,aWorld,.095,primary(a),fade*.8);coverage.projectileTrailSegments++;
          bodyModifiers(a,b.x,b.y,h,a.age||0);
        }
      }else if(a.kind==='tornado'){
        coverage.tornadoAreas++;
        // The shared helix is 1.5m tall before scaling: keep its visible world
        // height explicit, while the real ground collision radius remains a.r.
        const r=a.r||1,worldHeight=3.75+Math.sin((a.age||0)*8)*.07,height=worldHeight/1.5;
        const burning=carrier==='fire'||!!mods.fire;
        if(!burning){ribbon(a.x,a.y,.07,r,height,'#159b79',fade*.84,rot);ribbon(a.x,a.y,.12,r*.82,height*.97,'#83ffe0',fade*.9,rot+2.1);ribbon(a.x,a.y,.06,r*.68,height*.94,'#ddfff1',fade*.72,rot+4.2);}
        floor(shadows,a.x,a.y,.012,r*.8,r*.54,'#245f56',fade*.16);
        if(carrier==='fire'||mods.fire){
          world(a.x,a.y,.06,aWorld);flames.queue(aWorld.x,aWorld.y,aWorld.z,0,1,0,worldHeight*.9,r*1.65,(a.id||0)+29,a.age||0,fade*.99);
          for(let j=0;j<4;j++){
            const angle=rot+j*TAU/4,rr=r*(.2+(j%2)*.2),h=.08+(j%2)*.2;
            world(a.x+Math.cos(angle)*rr,a.y+Math.sin(angle)*rr,h,aWorld);
            const dx=-Math.sin(angle)*right.x+Math.cos(angle)*front.x,dz=-Math.sin(angle)*right.z+Math.cos(angle)*front.z;
            flames.queue(aWorld.x,aWorld.y,aWorld.z,dx*.18,1,dz*.18,worldHeight*(.5+(j%3)*.105),r*(.9+(j%2)*.17),(a.id||0)+j*3.7,a.age||0,fade*.95);
          }
          world(a.x,a.y,.05,aWorld);for(let j=0;j<3;j++)flames.queue(aWorld.x,aWorld.y,aWorld.z,0,1,0,r*.98,r*.34,(a.id||0)+j,rot+j*2.1,fade*.9,1);
          for(let j=0;j<5;j++){const u=((a.age||0)*.7+j*.21)%1,angle=rot+j*2.399;world(a.x+Math.cos(angle)*r*(.35+u*.7),a.y+Math.sin(angle)*r*(.35+u*.7),.4+u*worldHeight,aWorld);flames.queue(aWorld.x,aWorld.y,aWorld.z,0,1,0,.13,.045,j,rot,fade*(1-u),2);}

        }
        if(carrier==='ice'||mods.ice)for(let j=0;j<5;j++){
          const angle=rot+j*TAU/5,rr=r*(.48+(j%2)*.2),h=worldHeight*(.2+j*.16);
          world(a.x+Math.cos(angle)*rr,a.y+Math.sin(angle)*rr,h,aWorld);
          v2.copy(right).multiplyScalar(-Math.sin(angle)).addScaledVector(front,Math.cos(angle)).addScaledVector(up,.32).normalize();
          v1.copy(aWorld).addScaledVector(v2,-.25);sword(v1,v2,.84,fade);coverage.tornadoSwords++;
        }
        if(carrier==='lightning'||mods.lightning)for(let j=0;j<3;j++){
          const angle=rot+j*TAU/3;
          world(a.x+Math.cos(angle)*r*.6,a.y+Math.sin(angle)*r*.6,worldHeight*(.1+j*.14),aWorld);
          world(a.x+Math.cos(angle+.4)*r*.85,a.y+Math.sin(angle+.4)*r*.85,worldHeight*(.48+j*.16),bWorld);
          electricity.queue(aWorld,bWorld,{seed:(a.id||0)*41+j,age:a.age||0,alpha:fade*.9,fire:carrier==='fire'||!!mods.fire,ambient:true});
        }
        if(carrier==='mirror'||mods.mirror)for(let j=0;j<3;j++){
          const angle=-rot+j*TAU/3;world(a.x+Math.cos(angle)*r*.85,a.y+Math.sin(angle)*r*.85,worldHeight*(.22+j*.27),aWorld);
          v2.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(front,Math.sin(angle));mirrorBolt(aWorld,v2,.52,fade*.7);coverage.mirrorEchoes++;
        }
      }
    }
  }
  function reset(nextRunId=null) {
    effects.length=0;history.clear();hurts.clear();launches.clear();seen.clear();runId=nextRunId;
    hasStaffTip=false;lastMuzzle=-99;latestSpell=null;latestConfigVersion=null;electricity.reset();flames.reset();
    for(const p of pools){p.n=0;p.mesh.count=0;}
    stats.frames=stats.eventCount=stats.visibleEnemies=stats.visibleModels=stats.frozenEnemies=stats.activeEffects=0;
    stats.drawCalls=stats.triangles=stats.peakDrawCalls=stats.peakTriangles=stats.poolOverflows=0;
    stats.cosmeticBudgetDrops=stats.cosmeticEventEvictions=0;for(const k of COVERAGE_KEYS){coverage[k]=0;peakCoverage[k]=0;}
    stats.lastActualHit=stats.lastChainHit=stats.lastSteam=stats.lastEliteImpact=stats.lastSpellHit=stats.lastFireBurst=null;
  }
  function update(snapshot,dt,time,events=[],options={}) {
    if(disposed)return;
    if(options.runId!==undefined&&options.runId!==runId)reset(options.runId);
    latestSnapshotTime=snapshot.time??time??0;visualNow=snapshot.elapsedVisualTime??latestSnapshotTime;
    if(snapshot.configVersion!==undefined&&snapshot.configVersion!==latestConfigVersion){
      latestConfigVersion=snapshot.configVersion;
      for(let i=effects.length-1;i>=0;i--)if((effects[i].type==='chain'||effects[i].type==='burst'||effects[i].type==='steam'||effects[i].type==='bulge')&&effects[i].event.configVersion!==undefined&&effects[i].event.configVersion!==latestConfigVersion)effects.splice(i,1);
      for(const[id,l]of launches)if(l.carrier==='fire'&&l.configVersion!==undefined&&l.configVersion!==latestConfigVersion)launches.delete(id);
    }
    electricity.clear();flames.clear();
    hasStaffTip=!!options.staffTip;if(hasStaffTip)liveStaffTip.copy(options.staffTip);
    latestPlayer=snapshot.player;latestSpell=snapshot.spell||latestSpell;aliveMap.clear();for(const e of snapshot.enemies||[])aliveMap.set(e.id,e);
    for(const p of pools)p.n=0;stats.visibleEnemies=stats.visibleModels=stats.frozenEnemies=0;
    for(const k of COVERAGE_KEYS)coverage[k]=0;
    accept(events,options.staffTip);
    for(const e of snapshot.enemies||[]){
      if(e.dead||e.hp<=0)continue;monster(e);stats.visibleEnemies++;
      if((e.elite||e.type==='elite')&&e.mode==='windup'){
        const x=e.warnX??e.x,y=e.warnY??e.y,r=e.attackRadius||1.3,k=clamp((e.attackT||0)/(e.phaseDuration||.75));
        floor(rings,x,y,.026,r,r,C.coral,.8);
        floor(rings,x,y,.027,Math.max(.03,r*k),Math.max(.03,r*k),C.warm,.66);
      }
    }
    projectiles(snapshot,options.staffTip);
    areas(snapshot);
    drawTrails();
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i],age=Math.max(0,visualNow-f.born);
      if(age>=f.duration){effects.splice(i,1);continue;}drawFX(f,age);
    }
    electricity.flush();flames.flush(visualNow);
    for(const e of snapshot.enemies||[]){
      const old=history.get(e.id)||{};Object.assign(old,e);history.set(e.id,old);
    }
    for(const [id,h]of hurts)if(visualNow-h.born>.4)hurts.delete(id);
    for(const [id,l]of launches)if(visualNow-l.born>3)launches.delete(id);
    if(history.size>96)for(const id of history.keys()){if(!aliveMap.has(id))history.delete(id);if(history.size<=64)break;}
    stats.drawCalls=stats.triangles=0;
    for(const p of pools){p.mesh.count=p.n;if(p.n){p.mesh.instanceMatrix.needsUpdate=true;p.mesh.instanceColor.needsUpdate=true;if(p.faded)p.geometry.attributes.visualAlpha.needsUpdate=true;stats.drawCalls++;stats.triangles+=p.n*p.triangles;}}
    const electric=electricity.snapshot(),fire=flames.snapshot();stats.drawCalls+=electric.drawCalls+fire.drawCalls;stats.triangles+=electric.triangles+fire.triangles;
    coverage.fireTongues=fire.tongues;coverage.fireGroundFlows=fire.groundFlows;coverage.fireEmbers=fire.embers;
    coverage.chainLinks=coverage.electricMainArcs=electric.main;coverage.chainBranches=coverage.electricBranches=electric.branches;
    coverage.electricAmbientArcs=electric.ambient;coverage.electricSecondaryBranches=electric.secondary;coverage.electricGroundCrawls=electric.ground;
    coverage.haloInstances=halos.n;for(const k of COVERAGE_KEYS)peakCoverage[k]=Math.max(peakCoverage[k],coverage[k]);
    stats.frames++;stats.activeEffects=effects.length;stats.peakDrawCalls=Math.max(stats.peakDrawCalls,stats.drawCalls);stats.peakTriangles=Math.max(stats.peakTriangles,stats.triangles);
  }
  function snapshot() {
    return {...stats,drawCalls:stats.drawCalls,triangles:Math.round(stats.triangles),
      visualBudget:{...VISUAL_BUDGET,referenceCSSPixels:{...VISUAL_BUDGET.referenceCSSPixels}},
      visualCoverage:{...coverage},peakVisualCoverage:{...peakCoverage},electricity:electricity.snapshot(),fire:flames.snapshot(),
      visualOpacity:Object.fromEntries(pools.filter(p=>p.faded).map(p=>{
        const a=p.geometry.attributes.visualAlpha.array;let min=1,max=0,sum=0;
        for(let i=0;i<p.n;i++){min=Math.min(min,a[i]);max=Math.max(max,a[i]);sum+=a[i];}
        return[p.name,{count:p.n,min:p.n?min:0,max,mean:p.n?sum/p.n:0}];
      })),
      pools:Object.fromEntries(pools.map(p=>[p.name,{count:p.n,capacity:p.capacity}])),
      lastActualHit:stats.lastActualHit?{...stats.lastActualHit}:null,
      lastChainHit:stats.lastChainHit?{...stats.lastChainHit}:null,
      lastSpellHit:stats.lastSpellHit?{...stats.lastSpellHit}:null,
      lastFireBurst:stats.lastFireBurst?{...stats.lastFireBurst,hitIds:[...stats.lastFireBurst.hitIds]}:null,
      lastSteam:stats.lastSteam?{...stats.lastSteam,hitIds:stats.lastSteam.hitIds?[...stats.lastSteam.hitIds]:undefined}:null,
      lastEliteImpact:stats.lastEliteImpact?{...stats.lastEliteImpact}:null};
  }
  function dispose() {
    if(disposed)return;disposed=true;group.removeFromParent();
    for(const p of pools){p.geometry.dispose();p.material.dispose();}
    electricity.dispose();flames.dispose();cloudMap.dispose();shadowMap.dispose();spellMap.dispose();reset();
  }
  return {update,snapshot,reset,dispose};
}
