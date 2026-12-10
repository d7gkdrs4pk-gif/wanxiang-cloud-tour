import * as THREE from 'three';

const atlasURL = new URL('./assets/grimoire-wind.webp?v=g22', import.meta.url).href;
const columns = 6, rows = 5, fireFrames = 28;
const ringFrame = 28, wispFrame = 29;
const maxAreas = 8, maxQuads = maxAreas * 3;
const clamp = value => Math.min(1, Math.max(0, value));
const ivory = new THREE.Color('#effff2'), mint = new THREE.Color('#c5fff1');
const gold = new THREE.Color('#ffa557'), white = new THREE.Color('#ffffff');

function form(area) {
  if ((area.kind ?? area.areaKind) !== 'tornado') return null;
  if (area.windForm === 'fire-vortex') return 'fire-vortex';
  if (area.carrier === 'wind' && !area.windForm && area.chain?.every(id => id === 'wind')) return 'ground-wind';
  return null;
}

export function createGrimoireWindArt({scene,toWorld}) {
  const geometry = new THREE.BufferGeometry();
  function attribute(name, size) {
    const data = new THREE.Float32BufferAttribute(maxQuads * 4 * size, size);
    data.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, data);
    return data;
  }
  const positions = attribute('position',3), uv = attribute('uv',2), colors = attribute('color',4);
  const indices = new Uint16Array(maxQuads * 6);
  for (let i=0; i<maxQuads; i++) {
    const j=i*4;
    indices.set([j,j+1,j+2,j,j+2,j+3],i*6);
  }
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.setDrawRange(0,0);
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, depthTest:true,
    side:THREE.DoubleSide, toneMapped:false, fog:false
  });
  material.forceSinglePass=true;
  const mesh = new THREE.Mesh(geometry,material);
  mesh.name='grimoire-wind-shapes';
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=8;
  scene.add(mesh);

  const origin=toWorld(0,0,0);
  const right=toWorld(1,0,0).sub(origin).normalize(), down=toWorld(0,1,0).sub(origin).normalize();
  const up=new THREE.Vector3(0,1,0);
  const faceUp=up.clone().multiplyScalar(.780869).addScaledVector(down,-.624695);
  const at=new THREE.Vector3(), horizontal=new THREE.Vector3(), vertical=new THREE.Vector3();
  const visible=[];
  let loaded=false, disposed=false, quads=0, peak=0, overflow=0;
  let pure=0, coupled=0, pureFrames=0, coupledFrames=0, lastArea=null;

  const ready = new THREE.TextureLoader().loadAsync(atlasURL).then(texture=>{
    if (disposed) { texture.dispose(); return false; }
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;
    texture.minFilter=THREE.LinearFilter;
    material.map=texture;
    material.needsUpdate=true;
    loaded=true;
    return true;
  }).catch(()=>false);

  function quad(frame,alpha,tint,pivot) {
    if (quads>=maxQuads) { overflow++; return; }
    const col=frame%columns, row=Math.floor(frame/columns);
    for (let j=0;j<4;j++) {
      const x=+(j===1 || j===2), y=+(j>=2), n=4*quads+j;
      const dx=x-.5, dy=y-pivot;
      positions.setXYZ(n,at.x+horizontal.x*dx+vertical.x*dy,at.y+horizontal.y*dx+vertical.y*dy,
        at.z+horizontal.z*dx+vertical.z*dy);
      uv.setXY(n,(col+.007+x*.986)/columns,1-(row+.993-y*.986)/rows);
      colors.setXYZW(n,tint.r,tint.g,tint.b,alpha);
    }
    quads++;
  }

  function floor(frame,x,y,h,width,depth,direction,alpha,tint) {
    const c=Math.cos(direction),s=Math.sin(direction);
    toWorld(x,y,h,at);
    horizontal.copy(right).multiplyScalar(c*width).addScaledVector(down,s*width);
    vertical.copy(right).multiplyScalar(-s*depth).addScaledVector(down,c*depth);
    quad(frame,alpha,tint,.5);
  }

  function update(s) {
    quads=pure=coupled=0;
    visible.length=0;
    if (loaded && (s.phase==='play' || s.phase==='upgrade' || s.phase==='paused' || s.phase==='compose')) {
      for (const area of s.areas || []) {
        if (!form(area)) continue;
        if (visible.length===maxAreas) { overflow++; continue; }
        visible.push(area);
      }
      // The fixed camera looks toward negative game y. Far fields go first
      // when two translucent vortices overlap; the ground still depth-tests.
      visible.sort((a,b)=>a.y-b.y || a.id-b.id);
      for (const a of visible) {
        const kind=form(a), r=a.r, t=clamp(a.age/a.life), fade=clamp(a.age/.095)*clamp((a.life-a.age)/.18);
        const phase=a.age*2.85 + a.id*2.39996;
        let frame=ringFrame;
        if (kind==='ground-wind') {
          pure++;
          floor(ringFrame,a.x,a.y,.075,r*2.12,r*2.12,phase,fade*.98,ivory);
          // Two short sheets shear around the rim. The centre remains open.
          for (let side=0;side<2;side++) {
            const angle=phase+side*Math.PI;
            const x=a.x+Math.cos(angle)*r*.7,y=a.y+Math.sin(angle)*r*.7;
            floor(wispFrame,x,y,.17+side*.12,r*.81,r*.49,angle+1.38,fade*.91,mint);
          }
        } else {
          coupled++;
          floor(ringFrame,a.x,a.y,.067,r*2.08,r*2.08,phase,fade*.73,gold);
          // Every card uses the actual footprint as its pivot. Spread the crowns
          // of concurrent casts in animation time but preserve their birth and exit.
          const phaseShift=.027*Math.sin(a.id*2.4)*Math.sin(Math.PI*t);
          frame=Math.min(fireFrames-1,Math.floor(clamp(t+phaseShift)*fireFrames));
          toWorld(a.x,a.y,.06,at);
          const size=r*2.72;
          horizontal.copy(right).multiplyScalar(size);
          vertical.copy(faceUp).multiplyScalar(size).addScaledVector(right,r*.14*(a.dirX||0));
          const separation=clamp(Math.hypot(a.x-s.player.x,a.y-s.player.y)/(r*1.15));
          quad(frame,fade*(.48+.50*separation),white,.11);
        }
        if (!lastArea) lastArea={};
        Object.assign(lastArea,{id:a.id,x:a.x,y:a.y,r,kind,frame});
      }
    }
    if (pure) pureFrames++;
    if (coupled) coupledFrames++;
    mesh.visible=quads>0;
    geometry.setDrawRange(0,quads*6);
    peak=Math.max(peak,visible.length);
    if (quads) for (const data of [positions,uv,colors]) {
      data.clearUpdateRanges();
      data.addUpdateRange(0,quads*4*data.itemSize);
      data.needsUpdate=true;
    }
  }

  function reset() {
    visible.length=0;
    quads=peak=overflow=pure=coupled=pureFrames=coupledFrames=0;
    lastArea=null;
    geometry.setDrawRange(0,0);
    mesh.visible=false;
  }
  function dispose() {
    disposed=true;
    loaded=false;
    reset();
    mesh.removeFromParent();
    material.map?.dispose();
    material.dispose();
    geometry.dispose();
  }
  function snapshot() {
    return {loaded,pureWindAreas:pure,fireVortices:coupled,peakAreas:peak,pureFrames,fireFrames:coupledFrames,
      quads,capacity:maxAreas,overflow,drawCalls:quads?1:0,lastArea:lastArea&&{...lastArea}};
  }
  return {ready,handlesArea:a=>loaded && Boolean(form(a)),update,reset,dispose,snapshot};
}
