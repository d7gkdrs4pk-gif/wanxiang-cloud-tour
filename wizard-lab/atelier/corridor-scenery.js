import { channelX, crossings, bridgePiers } from './corridor-bridges.js?v=w11';
import * as THREE from 'three';
import { BATTLE_OBSTACLES, BATTLE_RULES } from './rules.js?v=w05';

const TURN = Math.PI * 2;
const paint = {
  ink: '#172f46', slate: '#354f66', stone: '#55737d', ceramic: '#75a5a6',
  bronze: '#96634b', copper: '#c78b63', brass: '#eabf82', lead: '#333b55',
  deep: '#27536e', teal: '#238d99', turquoise: '#50c2b8', jade: '#95debb',
  lapis: '#40629e', iris: '#8a68ab', rose: '#c56f98', coral: '#f7ac98',
  honey: '#f6ca73', pearl: '#e4efcc'
};

// Each bay is built directly on a solid footprint. Recessed glass raceways,
// gratings and bridge joints are flush with the walkable floor.
function lockHouse(b, glass, x, z, scale) {
  const point = (u,h,v) => [x+u*scale,h*scale,z+v*scale];
  const box = (w,h,d,u,y,v,color) => b.put(new THREE.BoxGeometry(w*scale,h*scale,d*scale),color,point(u,y,v));
  const rod = (a,end,r,color) => b.rod(point(...a),point(...end),r*scale,color,6);
  const pane = (corners,color) => glass.panel(corners.map(c=>point(...c)),color);
  const cone = (a,r,h,u,y,v,color,n=8) => b.put(new THREE.CylinderGeometry(a*scale,r*scale,h*scale,n),color,point(u,y,v));

  box(4.86,.19,1.65,0,.10,0,paint.ink);
  box(4.70,.17,1.53,0,.265,0,paint.stone);
  box(4.57,.06,1.44,0,.38,0,paint.copper);
  // Three sluice mouths give the building a visible base. The glowing fan is
  // seated above them, with its own leadwork, keystone and a dark inner reveal.
  box(3.10,.83,1.12,0,.80,.02,paint.slate);
  for(const u of [-.87,0,.87]){
    box(.70,.53,.055,u,.68,.605,paint.ink);
    box(.58,.15,.095,u,.48,.62,paint.teal);
    box(.71,.045,.10,u,.42,.66,paint.jade);
    for(const offset of [-.21,0,.21])rod([u+offset,.50,.673],[u+offset,.99,.64],.022,paint.copper);
  }
  box(3.28,.16,1.29,0,1.26,0,paint.bronze);
  box(3.36,.065,1.32,0,1.374,0,paint.brass);
  for(const s of [-1,1]) {
    const u=s*1.89;
    box(.63,.30,1.10,u,.53,0,paint.stone);
    box(.54,1.53,.90,u,1.42,-.025,paint.deep);
    box(.57,.12,.99,u,1.12,.0,paint.copper);
    box(.40,.90,.95,u,2.35,-.025,paint.teal);
    box(.48,.13,.96,u,2.84,-.025,paint.brass);
    cone(.10,.35,.65,u,3.20,0,paint.lapis,6);
    cone(.005,.078,.38,u,3.63,0,paint.brass,6);
    for(const off of [-.15,.15])box(.055,1.24,.07,u+off,1.88,.471,paint.ceramic);
    const feet=[u+.31*s,.59,.40],cap=[u+.11*s,1.72,.04];
    rod(feet,cap,.09,paint.copper);
  }

  // A scalloped shell of individually cut colored glass. The asymmetric color
  // bands and cobalt outer cusps remain legible at the ordinary play camera.
  const count=9, baseY=1.47, v=.55, glassRoot=[0,baseY,v];
  const outer=(a)=>1.58+.85*Math.sin(a);
  const polar=(angle,r,depth=v)=>[Math.cos(angle)*r,baseY+Math.sin(angle)*r,depth];
  const bars=[];
  for(let i=0;i<count;i++){
    const a=i*Math.PI/count, c=(i+1)*Math.PI/count, mid=(a+c)*.5;
    const tip=polar(mid,outer(mid)+.32), left=polar(a,outer(a)-.06), right=polar(c,outer(c)-.06);
    const il=polar(a,outer(a)*.45), ir=polar(c,outer(c)*.45);
    const jewel=polar(mid,outer(mid)*.75,v+.015);
    const color=[paint.teal,paint.lapis,paint.iris,paint.rose,paint.honey,paint.rose,paint.iris,paint.lapis,paint.teal][i];
    const shade=[paint.deep,paint.lapis,paint.rose,paint.iris,paint.coral,paint.iris,paint.rose,paint.lapis,paint.deep][i];
    const bright=[paint.turquoise,paint.turquoise,paint.rose,paint.coral,paint.honey,paint.coral,paint.rose,paint.turquoise,paint.turquoise][i];
    pane([glassRoot,il,ir],i%2?paint.turquoise:paint.jade);
    pane([il,left,jewel],color);
    pane([jewel,left,tip],shade);
    pane([tip,right,jewel],color);
    pane([jewel,right,ir],bright);
    pane([il,jewel,ir],color);
    const trim=[left,tip,right];
    for(let k=0;k<2;k++){
      const p=trim[k],end=trim[k+1];
      const back=p.map((value,idx)=>idx===2?-.33:value), backEnd=end.map((value,idx)=>idx===2?-.33:value);
      b.panel([back,p,end,backEnd].map(c=>point(...c)),i%2?paint.deep:paint.slate);
      rod(p,end,.071,paint.bronze);
      rod([p[0],p[1]+.04,p[2]+.047],[end[0],end[1]+.04,end[2]+.047],.026,paint.brass);
    }
    for(const [p,end] of [[il,jewel],[jewel,ir],[jewel,tip],[il,ir]])rod(p,end,.020,paint.lead);
    bars.push([glassRoot,left]);
    if(i===count-1)bars.push([glassRoot,right]);
  }
  for(const [p,end] of bars)rod(p,end,.040,paint.lead);
  b.put(new THREE.IcosahedronGeometry(1,0),paint.honey,point(0,1.50,.64),[0,.24,0],[.25*scale,.24*scale,.12*scale]);
}

// Reed-shaped water markers are planted only inside the original two collision discs.
function lantern(b,x,z,scale) {
  const cyl=(r,t,h,up,c) => b.put(new THREE.CylinderGeometry(t*scale,r*scale,h*scale,8),c,[x,up*scale,z]);
  cyl(.49,.44,.16,.08,paint.slate);
  cyl(.40,.29,.16,.235,paint.copper);
  cyl(.27,.13,.55,.575,paint.deep);
  cyl(.18,.25,.11,.90,paint.brass);
  cyl(.22,.13,.43,1.14,paint.teal);
  for(const side of [-1,1]){
    b.curve([[x,1.16*scale,z],[x+side*.25*scale,1.43*scale,z],[x+side*.30*scale,1.66*scale,z],[x+side*.09*scale,1.90*scale,z]],
      .033*scale,paint.copper,7);
  }
  b.put(new THREE.OctahedronGeometry(1),paint.jade,[x,1.55*scale,z],[0,.35,0],[.19*scale,.32*scale,.14*scale]);
  cyl(.073,.013,.19,1.96,paint.brass);
}

function turbine(b) {
  const r=1.15;
  for(const side of [-1,1]) {
    b.ring(0,0,side*.20,r,.066,paint.bronze,[0,0,0]);
    b.ring(0,0,side*.20,.51,.032,paint.teal,[0,0,0]);
  }
  for(let i=0;i<10;i++) {
    const a=i*TURN/10;
    const from=(dist,v)=>[Math.sin(a)*dist,Math.cos(a)*dist,v];
    b.rod(from(.13,.19),from(r,.19),.035,paint.copper,6);
    b.put(new THREE.BoxGeometry(.38,.29,.54),i%2?paint.lapis:paint.teal,from(r*.88,0),[0,0,-a-.26]);
  }
  b.put(new THREE.CylinderGeometry(.17,.17,.62,12),paint.brass,[0,0,0],[Math.PI/2,0,0]);
}

// A quiet tile field surrounds two glass-covered races. Large-value shapes,
// transverse bronze bridges and shadows do the work at phone size.
function floorTexture() {
  const field=BATTLE_RULES.bounds, w=field.maxX-field.minX+8, d=field.maxY-field.minY+10;
  const cn=document.createElement('canvas');cn.width=864;cn.height=1120;
  const ctx=cn.getContext('2d');
  ctx.setTransform(cn.width/w,0,0,cn.height/d,cn.width/2,cn.height/2);
  const gradient=ctx.createLinearGradient(-18,-20,23,18);
  gradient.addColorStop(0,'#344f61');gradient.addColorStop(.48,'#506e79');gradient.addColorStop(1,'#425b72');
  ctx.fillStyle=gradient;ctx.fillRect(-w/2,-d/2,w,d);
  function line(points,color,width){
    ctx.beginPath();ctx.moveTo(...points[0]);for(const pt of points.slice(1))ctx.lineTo(...pt);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function poly(points,fill){
    ctx.beginPath();ctx.moveTo(...points[0]);for(const pt of points.slice(1))ctx.lineTo(...pt);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  function tile(x,z,a,b,fill,grout,bevel) {
    const s=.16;
    const shape=[[x+s,z],[x+a-s,z],[x+a,z+s],[x+a,z+b-s],[x+a-s,z+b],[x+s,z+b],[x,z+b-s],[x,z+s]];
    poly(shape,fill);line(shape.slice(0,3),bevel,.057);line(shape.slice(4,8),grout,.042);
  }
  for(let j=-17;j<=17;j++)for(let i=-11;i<=11;i++){
    const x=(i+(j%2)*.5)*2.1,z=j*1.82;
    const a=(Math.cos(i*3.26+j*8.74)+1)/2;
    tile(x+.027,z+.03,2.05,1.77,'rgba('+(a>.52?'172,173,186':'50,67,96')+','+(.05+a*.065)+')','#415b6b','#607983');
  }
  // Secondary aqueducts have masonry joins and inspection hatches. They
  // cross different parts of the outer galleries, giving a runner landmarks
  // even when the central fan window has scrolled away.
  function inspectionHatch(x,z,angle) {
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);
    tile(-.91,-.68,1.82,1.36,'#847d77','#475a66','#b39a80');
    tile(-.76,-.56,1.52,1.12,'#546772','#4f606e','#878c88');
    for(let i=0;i<5;i++) {
      const sx=-.52+i*.25;
      line([[sx-.11,-.35],[sx+.11,-.31],[sx+.15,.35]],'#394e61',.069);
      line([[sx+.19,-.26],[sx+.23,.26]],'#859290',.036);
    }
    for(const sx of [-.79,.79])for(const sz of [-.52,.52]) {
      ctx.fillStyle='#c4a68a';ctx.fillRect(sx-.043,sz-.034,.085,.068);
    }
    ctx.restore();
  }
  const spurs=[
    [[-3.35,-1],[-6,-1],[-8.7,-3.7],[-11,-3.7],[-13.2,-5.9],[-13.2,-17.9],[-16,-20.7],[-20.6,-20.7]],
    [[-3.2,19.3],[-7.2,15.3],[-10.8,15.3],[-13.0,13.1],[-13.0,7.1],[-15.5,4.6],[-20.4,4.6]],
    [[3.42,-8.7],[6.5,-8.7],[10.1,-5.1],[12.0,-3.2],[12.0,3.7],[15.0,6.7],[20,6.7]],
    [[3.65,14.5],[7.2,14.5],[10.2,17.5],[12.4,17.5],[15.3,20.4],[15.3,26.8]],
    [[4.1,-19.5],[6.65,-22.05],[11.7,-22.05],[15.4,-18.35],[19.8,-18.35]]
  ];
  ctx.lineJoin='bevel';
  for(const pts of spurs) {
    line(pts,'#415361',.71);line(pts,'#9a9485',.57);
    line(pts,'#284a5e',.46);line(pts,'#446a79',.28);line(pts,'#63818a',.058);
    for(let i=2;i<pts.length-1;i+=2)inspectionHatch(pts[i][0],pts[i][1],i%4?0:Math.PI/4);
  }
  function glaze(x,z,angle,length) {
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);
    const reflection=ctx.createLinearGradient(-length*.55,0,length*.70,0);
    reflection.addColorStop(0,'#8bbbb900');reflection.addColorStop(.50,'#9fc6bd23');reflection.addColorStop(1,'#8bbbb902');
    poly([[-length*.61,-.46],[length*.46,-.10],[length*.66,.16],[-length*.46,.08]],reflection);
    poly([[-length*.44,.36],[length*.31,.58],[length*.38,.74],[-length*.36,.57]],reflection);
    ctx.restore();
  }
  for(const [x,z,a,length] of [[-11,-13,-.35,8],[-10,9,-.25,5],[11,12,-.28,9],[10,-15,-.30,6],[16,-3,-.25,6],[-16,20,-.24,7]])glaze(x,z,a,length);
  function strip(side,offset,from,to,step=.3){
    const pts=[];
    for(let z=from;z<to;z+=step)pts.push([channelX(z,side)+offset,z]);
    pts.push([channelX(to,side)+offset,to]);return pts;
  }
  function wallLine(side,offset,col,width){line(strip(side,offset,-30,30),col,width);}
  // Paving in the central nave. Re-painting the tile joints inside a shaped
  // clipping region keeps the contrast of the outer deck lower than the path.
  const nave=strip(-1,.60,-30,30).concat(strip(1,-.60,-30,30).reverse());
  ctx.save();poly(nave,'#78979b');ctx.clip();
  for(let j=-18;j<=18;j++)for(let i=-4;i<=4;i++) {
    const x=(i+(j%2)*.5)*2.10,z=j*1.82,a=(Math.sin(i*4.96+j*.87)+1)*.5;
    tile(x+.024,z+.03,2.052,1.77,'rgba(203,215,202,'+(.08+a*.12)+')','#728e92','#9cadaa');
    if((i+2*j)%5===0) {
      line([[x+.24,z+1.51],[x+.47,z+1.52],[x+.68,z+1.55]],'#8ca5a2',.027);
    }
  }
  ctx.restore();
  for(const side of [-1,1]) {
    wallLine(side,0,'#3d5162',1.91);wallLine(side,0,'#a28773',1.77);
    wallLine(side,0,'#273e56',1.60);wallLine(side,0,'#30556c',1.32);
    wallLine(side,-.10,'#34687c',.83);
    for(let k=0;k<19;k++) {
      const z=-30+k*3.3,ofs=(Math.sin(k*17.85+side)*.44);
      line(strip(side,ofs,z,z+1.9,.30),k%3?'#498195':'#588999',.035);
    }
    wallLine(side,-.84,'#b39e82',.065);
    // Glazed lids cross the turquoise cut. Their lead joins show it can be crossed.
    for(let i=-16;i<=16;i++){
      const z=i*1.87,x=channelX(z,side);
      line([[x-.72,z],[x-.55,z-.22],[x+.53,z-.12],[x+.75,z-.34]],'#527587',.050);
      line([[x-.66,z+.16],[x-.52,z+.03],[x-.22,z+.07]],'#6f9fa0',.060);
    }
    // Brass expansion grilles at the bridges span both sides of the covered channel.
    for(const {x:bridgeX,y,side:bank} of crossings){
      if(bank!==side)continue;
      ctx.save();ctx.translate(bridgeX,y);ctx.rotate(-.08*side);
      tile(-1.42,-.91,2.84,1.82,'#908977','#4d636b','#c1ab84');
      for(const sign of [-1,1]){
        line([[-1.38,sign*.76],[-.98,sign*.86],[1.06,sign*.86],[1.36,sign*.72]],'#c2a67d',.092);
        for(const end of [-1,1]){ctx.fillStyle='#374f58';ctx.fillRect(end*1.19-.07,sign*.69-.07,.14,.14);}
      }
      tile(-1.07,-.64,2.14,1.28,'#797f7c','#4d5e6b','#bba887');
      ctx.fillStyle='#364e60';ctx.fillRect(-.69,-.46,1.38,.92);
      for(let k=-3;k<=3;k++)line([[k*.19-.12,-.46],[k*.19+.12,.46]],'#9f8e7d',.071);
      for(const end of [-1,1])line([[end*.86,-.52],[end*.86,.53]],'#b39a7f',.065);
      ctx.restore();
    }
  }
  // An eight-petal inlaid rosette echoes the main window without reading as a target decal.
  function rosette(x,z,r) {
    ctx.save();ctx.translate(x,z);
    const oct=(rad)=>Array.from({length:8},(_,i)=>[Math.cos((i+.5)*TURN/8)*rad,Math.sin((i+.5)*TURN/8)*rad]);
    poly(oct(r),'#aa9c87');poly(oct(r-.095),'#566e7a');poly(oct(r-.18),'#698790');
    for(let i=0;i<8;i++){
      ctx.save();ctx.rotate(i*TURN/8);
      poly([[0,-r*.14],[-r*.11,-r*.49],[0,-r*.81],[r*.11,-r*.49]],i%2?'#9caeaa':'#91a8a6');
      poly([[0,-r*.14],[0,-r*.81],[r*.11,-r*.49]],'#759396');
      ctx.restore();
    }
    poly(oct(r*.12),'#c1b99a');ctx.restore();
  }
  for(const [x,z,r] of [[-.59,2.30,1.69],[-.10,13.2,1.3],[.5,-16.8,1.65],
        [-11,14.1,2.4],[10.7,-4.45,1.87],[12,-17.4,2.22],[-13,-12.4,2.17],[12.4,15.3,1.99]])rosette(x,z,r);
  function shade(x,z,rx,rz,power){
    ctx.save();ctx.translate(x,z);ctx.scale(rx,rz);const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(23,41,65,'+power+')');g.addColorStop(.42,'rgba(23,41,65,'+power*.7+')');g.addColorStop(1,'rgba(23,41,65,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const o of BATTLE_OBSTACLES) {
    shade(o.x+.24,o.y+.22,o.r*1.45,o.r*1.16,.69);
    shade(o.x+.47*o.r,o.y+.83*o.r,o.r*1.70,o.r*1.55,.39);
  }
  // Color caustics under the shell windows offset with the warm sun.
  for(const [x,z,s] of [[0,-6.5,1],[12,-16,.61],[-12,15,.61]]){
    shade(x+.22*s,z+.57*s,2.44*s,1.44*s,.48);
    ctx.save();ctx.translate(x+.40*s,z+1.90*s);ctx.scale(s,s*.52);ctx.rotate(.12);
    for(let i=0;i<7;i++){
      const a=(i+.5)*Math.PI/7;
      poly([[0,.01],[Math.cos(a-.18)*1.5,Math.sin(a-.18)*2.15],[Math.cos(a)*1.64,Math.sin(a)*2.35],
        [Math.cos(a+.18)*1.50,Math.sin(a+.18)*2.15]],['#44b1ac45','#5889c44b','#9c81b951','#c487a85a','#b69b7a65','#68a49e50','#3facaa50'][i]);
    }
    ctx.restore();
  }
  const tex=new THREE.CanvasTexture(cn);tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;
  return tex;
}

// The low corner of the orthographic portrait can lie behind the near plane.
// Keep horizontal scenery projected through that limit without moving the camera
// or the character. The water paints first, under the depth-tested play area.
function projectGround(material) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.z=max(gl_Position.z,-.9999*gl_Position.w);');
  };
}

function reservoir(rim,batch) {
  const size=144, canvas=document.createElement('canvas');canvas.width=canvas.height=960;
  const c=canvas.getContext('2d');
  c.setTransform(960/size,0,0,960/size,480,480);
  const depth=c.createLinearGradient(-39,-49,44,43);
  depth.addColorStop(0,'#285568');depth.addColorStop(.57,'#386b77');depth.addColorStop(1,'#254c61');
  c.fillStyle=depth;c.fillRect(-size/2,-size/2,size,size);
  const random=(a)=>{const t=Math.sin(a*19.781+1.721)*12572.65;return t-Math.floor(t);};
  c.lineCap='round';
  for(let j=-35;j<=35;j++){
    const z=j*2.18;
    // Translucent long bands are softer than the small interrupted surface glints.
    c.beginPath();c.moveTo(-72,z);
    for(let x=-64;x<=72;x+=8)c.lineTo(x,z+.66*Math.sin(x*.11+j*.44)+.16*Math.cos(x*.46+j*.21));
    c.lineWidth=.74+random(j+91)*1.2;c.strokeStyle=j%2?'#91c5ba0d':'#153c5614';c.stroke();
    for(let k=-9;k<=9;k++){
      const n=j*191+k*17, x=k*8+random(n)*4.2,y=z+random(n+2)*1.4,l=.65+random(n+3)*2.9;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+l*.35,y-.19,x+l,y-.06);
      c.strokeStyle=k%3?'#a1cfc020':'#8ccacc36';c.lineWidth=.073+random(n+4)*.085;c.stroke();
    }
  }
  // Paint the breakwater against the actual garden slab contour so its edge
  // meets the built floor at every bend, even near the four outer corners.
  c.beginPath();c.moveTo(rim[0].x,-rim[0].y);
  for(const pt of rim.slice(1))c.lineTo(pt.x,-pt.y);
  c.closePath();c.lineJoin='round';
  for(const [width,col] of [[3.6,'#163e5723'],[1.7,'#345a6a'],[1.05,'#658b8c'],[.76,'#729899'],[.56,'#345969']]) {
    c.lineWidth=width;c.strokeStyle=col;c.stroke();
  }
  for(let i=0;i<rim.length;i++) {
    const a=rim[i],e=rim[(i+1)%rim.length];
    if(a.equals(e))continue;
    batch.panel([[a.x,-.015,-a.y],[e.x,-.015,-e.y],[e.x,-.54,-e.y],[a.x,-.54,-a.y]],i%5===0?'#345568':'#3b5968');
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false,depthTest:false,depthWrite:false});
  projectGround(material);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(size,size).rotateX(-Math.PI/2),material);
  surface.name='场外蓄水池与石砌暗岸';surface.position.y=-.52;surface.renderOrder=-20;
  return surface;
}

// At this oblique angle a legal path behind a glass fan can put the entire
// wizard behind its crown. Open a small sightline through foreground pixels
// in the hero's image plane. The gate's footprint and collision stay solid.
function revealWalker(material, heroWorld) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.corridorWalker={value:heroWorld};
    shader.vertexShader='uniform vec3 corridorWalker; varying vec3 walkerDelta;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nwalkerDelta=mvPosition.xyz-(viewMatrix*vec4(corridorWalker,1.0)).xyz;');
    shader.fragmentShader='varying vec3 walkerDelta;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec2 windowXY=walkerDelta.xy/vec2(.86,.88);
      float cut=(1.0-smoothstep(.68,1.14,length(windowXY)))*smoothstep(.02,.30,walkerDelta.z);
      if(cut>.0){
        vec2 pixel=floor(gl_FragCoord.xy);
        float low=mod(dot(vec2(2.0,3.0),mod(pixel,2.0)),4.0);
        float high=mod(dot(vec2(2.0,3.0),mod(floor(pixel*.5),2.0)),4.0);
        if((low*4.0+high+.5)/16.0<cut)discard;
      }
    `);
  };
  material.customProgramCacheKey=()=> 'w17-glass-walker-window';
}

export function createCorridorScenery(batchFactory, oldFloor, softwareRendering) {
  const root=new THREE.Group();root.name='琉璃回廊 · 彩窗水闸';
  const texture=floorTexture();
  const floorMaterial=new THREE.MeshLambertMaterial({map:texture});
  projectGround(floorMaterial);
  const floor=new THREE.Mesh(oldFloor.geometry,floorMaterial);
  floor.position.y=oldFloor.position.y;floor.name='铜桥、釉砖与双水渠';floor.receiveShadow=!softwareRendering;
  root.add(floor);
  const structure=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const b=batchFactory(), glassBatch=batchFactory();
  const slab=oldFloor.geometry.parameters;
  const pool=reservoir(slab.shapes.getPoints(slab.curveSegments),b);root.add(pool);
  const glassMaterial=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const heroWorld=new THREE.Vector3(0,-1000,0);
  revealWalker(structure,heroWorld);
  revealWalker(glassMaterial,heroWorld);
  for(const [x,z,scale] of [[0,-6.5,1],[12,-16,.61],[-12,15,.61]])lockHouse(b,glassBatch,x,z,scale);
  const glass=glassBatch.finish('九瓣彩窗 · 透光玻璃',glassMaterial);
  root.add(glass);
  // A low cutwater and a copper cleat bracket the opening. Their footprint
  // and the neutral paving between them use the same coordinates as combat.
  for (const {x,y:z,r} of bridgePiers) {
    b.put(new THREE.CylinderGeometry(r,r,.17,8),paint.ink,[x,.105,z]);
    b.put(new THREE.CylinderGeometry(.31,r-.035,.30,8),paint.stone,[x,.32,z]);
    b.put(new THREE.CylinderGeometry(.34,.34,.065,8),paint.copper,[x,.49,z]);
    b.put(new THREE.CylinderGeometry(.20,.24,.105,8),paint.bronze,[x,.565,z]);
    b.rod([x-.25,.65,z],[x+.25,.65,z],.083,paint.brass,6);
  }
  lantern(b,-2.4,-.8,.79);lantern(b,2.4,1,.79);
  const x=11.5,z=-3.8;
  b.put(new THREE.CylinderGeometry(1.28,1.47,.23,10),paint.slate,[x,.13,z]);
  b.put(new THREE.CylinderGeometry(1.18,1.31,.15,10),paint.stone,[x,.32,z]);
  for(const side of [-1,1]){
    b.rod([x+side*.68,.43,z-.25],[x,1.77,z-.25],.115,paint.deep,7);
    b.rod([x+side*.63,.43,z+.36],[x,1.77,z+.35],.079,paint.copper,6);
  }
  const fixed=b.finish('彩窗、分水闸与航标灯',structure);
  fixed.castShadow=!softwareRendering;fixed.receiveShadow=!softwareRendering;
  const moving=batchFactory();turbine(moving);
  const wheel=moving.finish('水轮叶片',structure);wheel.position.set(x,1.77,z);
  wheel.castShadow=!softwareRendering;
  root.add(fixed,wheel);
  return {
    root,triangles:(fixed.geometry.attributes.position.count+glass.geometry.attributes.position.count+wheel.geometry.attributes.position.count)/3,
    update(time,player){
      wheel.rotation.z=time*.46;
      if(player)root.localToWorld(heroWorld.set(player.x,.73,player.y));
    },
    dispose(){
      root.removeFromParent();fixed.geometry.dispose();wheel.geometry.dispose();
      pool.geometry.dispose();pool.material.map.dispose();pool.material.dispose();
      structure.dispose();glass.geometry.dispose();glassMaterial.dispose();texture.dispose();floorMaterial.dispose();
    }
  };
}
