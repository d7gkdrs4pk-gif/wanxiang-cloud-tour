// A clock face names the spell while the moving, bright lip matches the damaging band.
import * as THREE from 'three';

const vertex = `
varying vec2 face;
void main() {
  face = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
}`;
const fragment = `
varying vec2 face;
uniform vec3 shade, brass, shine;
uniform float reach, launch, front, breadth, progress, released, beat;
float stroke(float dist,float halfWidth) {
  float aa=max(fwidth(dist)*.72,.0015);
  return 1.0-smoothstep(halfWidth-aa,halfWidth+aa,abs(dist));
}
float segment(vec2 p,vec2 a,vec2 b) {
  vec2 v=b-a; return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
vec2 turn(vec2 p,float a) {
  float c=cos(a),s=sin(a); return vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
}
void main() {
  vec2 p=face*1.09;
  float r=length(p), ang=atan(p.y,p.x+.000001);
  float timing=clamp(progress,0.,1.);
  float glow=0., enamel=0., metal=0., light=0.;
  if (released<.5) {
    float reveal=smoothstep(0.,.13,timing);
    float w=ang*1.90986; // twelve hour marks, each with an engraved diamond
    float spoke=abs(fract(w+.5)-.5);
    float minute=abs(fract(w*4.+.5)-.5);
    float rim=stroke(r-.967,.022);
    float ticks=stroke(minute,.078)*step(.893,r)*step(r,.944);
    float diamonds=abs(r-.866)*16.+spoke*6.9;
    float hour=1.-smoothstep(.74,1.,diamonds);
    float cut=1.-smoothstep(.19,.40,diamonds);
    float arc=stroke(r-1.,.009)+stroke(r-.822,.008)*smoothstep(.09,.22,spoke);
    // Wide dead space between the dial and its hands keeps creatures legible.
    vec2 hand=turn(p,1.5708-(beat-.8)*.524-6.283185*timing);
    vec2 second=turn(p,-.49-timing*1.57-beat*.52);
    float handBody=1.-smoothstep(.83,1.,abs(hand.x-.25)/.48+abs(hand.y)/.046);
    float stub=1.-smoothstep(.80,1.,abs(second.x-.19)/.30+abs(second.y)/.06);
    float handEdge=stroke(segment(hand,vec2(.04,0.),vec2(.69,0.)),.010);
    float hub=stroke(r-.086,.012);
    float target=stroke(r-launch/reach,.011)*(.65+.35*cos(ang*6.));
    enamel=max(rim, max(hour,handBody))*.87;
    metal=max(max(ticks,arc),max(stub,max(hub,target)));
    light=max(handEdge,max(hour-cut,stroke(r-.975,.006)));
    glow=(.15*exp(-abs(r-.968)*29.)+.12*exp(-abs(r-launch/reach)*30.))*reveal;
    enamel*=reveal;metal*=reveal;light*=reveal;
  } else {
    float d=(r*reach-front), trail=-d;
    float tip=stroke(d,breadth), lip=stroke(d-breadth*.6,.042);
    float ripple=stroke(trail-(.37+.035*cos(ang*12.)),.05);
    float flare=exp(-abs(d)*6.3);
    float spokes=pow(max(0.,cos(ang*12.+beat*.46)),6.);
    float wakes=(1.-smoothstep(0.,.66,abs(trail-.31)))*spokes;
    enamel=tip; metal=max(ripple*.74,max(wakes*.63,tip*.82));
    light=lip; glow=(.37*flare+.12*wakes)*(1.-smoothstep(.88,1.,timing));
  }
  float op=max(glow,max(enamel,max(metal,light)));
  if(op<.014) discard;
  vec3 color=mix(shade,brass,clamp((metal+glow*.6)/op,0.,1.));
  color=mix(color,shine,clamp(light/op,0.,1.));
  gl_FragColor=vec4(color,clamp(op,0.,1.));
  #include <colorspace_fragment>
}`;

const palettes = [
  ['#713c42','#e79735','#fff2b4','#ffdc96'],
  ['#4c315f','#bf78ec','#ffe6fc','#d9b5ff'],
  ['#593356','#ffae4b','#fffadb','#fff0bd']
];

function makeBell(batch) {
  const b=batch(), gold='#ffc468', ivory='#ffedbc', violet='#6a466c';
  const profile=[[.20,.12],[.69,.03],[.83,.07],[.84,.15],[.71,.22],[.57,.44],[.46,.87],[.37,1.08],[.15,1.18],[.05,1.18]];
  b.put(new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),24),'#d99957');
  b.ring(0,.13,0,.81,.037,ivory);
  b.ring(0,.34,0,.625,.025,violet);
  b.ring(0,.91,0,.44,.031,gold);
  b.ring(0,1.36,0,.17,.052,gold,[0,0,0]);
  b.rod([0,.32,0],[0,-.095,0],.055,violet);
  b.put(new THREE.OctahedronGeometry(.155),ivory,[0,-.12,0],[0,0,0],[1,1.3,1]);
  // Eight cloisonné lancets follow the flared bronze silhouette.
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4, at=(r,y,t=0)=>[Math.cos(a+t)*r,y,Math.sin(a+t)*r];
    b.panel([at(.465,.89),at(.546,.57,.15),at(.66,.305),at(.546,.57,-.15)],violet);
    b.panel([at(.48,.81),at(.55,.56,.069),at(.626,.39),at(.55,.56,-.069)],gold);
  }
  return b.finish('三叠鸣钟',new THREE.MeshLambertMaterial({
    vertexColors:true, transparent:true, depthWrite:false, emissive:'#34203a', emissiveIntensity:.46
  }));
}

// The first row bends into an open scallop. Its ivory crest and navy enamel
// side catch the light as each sound wave rises from the floor and falls away.
function makeWaveCrown() {
  const pos=[],tone=[];
  function tri(a,b,c) {
    for(const [angle,h,offset,light] of [a,b,c]) {
      pos.push(angle,h,offset);tone.push(light);
    }
  }
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, h=i%3===0?1.17:i%2===0?.80:.59;
    const heel=[a-.17,0,-.10,.08],ridge=[a+.01,h*.45,-.03,.45];
    const peak=[a+.11,h,.045,1],end=[a+.115,0,.045,.25];
    tri(heel,ridge,end);tri(ridge,peak,end);
    const glint=[a+.087,h*.52,.062,.98];
    tri(peak,glint,end);
    const lozenge=[a+.155,h+.23,.05,.95];
    tri([a+.125,h+.09,.05,.44],lozenge,[a+.153,h+.035,.065,.78]);
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geom.setAttribute('tone',new THREE.Float32BufferAttribute(tone,1));
  return geom;
}
function crownMaterial() {
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{front:{value:1},lift:{value:1},opacity:{value:1},shade:{value:new THREE.Color()},
      brass:{value:new THREE.Color()},shine:{value:new THREE.Color()}},
    vertexShader:`attribute float tone;varying float value;uniform float front,lift;
      void main(){value=tone;float r=front+position.z;
      vec3 p=vec3(cos(position.x)*r,position.y*lift,sin(position.x)*r);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform vec3 shade,brass,shine;uniform float opacity;varying float value;
      void main(){gl_FragColor=vec4(mix(mix(shade,brass,smoothstep(.07,.45,value)),shine,smoothstep(.48,.98,value)),opacity*mix(.46,.97,value));
      #include <colorspace_fragment>
      }`
  });
}

function createFace() {
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{
      shade:{value:new THREE.Color()},brass:{value:new THREE.Color()},shine:{value:new THREE.Color()},
      reach:{value:1},launch:{value:.85},front:{value:0},breadth:{value:.17},
      progress:{value:0},released:{value:0},beat:{value:1}
    }
  });
}

export function createClockSovereign(root,batch) {
  const slots=[];
  let plane,prototype,crownGeometry;
  function makeSlot() {
    plane??=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
    prototype??=makeBell(batch);
    const dial=new THREE.Mesh(plane,createFace());
    dial.renderOrder=4;
    const bell=prototype.clone();
    if(slots.length)bell.material=prototype.material.clone();
    bell.renderOrder=5;
    crownGeometry??=makeWaveCrown();
    const crown=new THREE.Mesh(crownGeometry,crownMaterial());
    crown.renderOrder=4;crown.frustumCulled=false;
    const group=new THREE.Group();
    group.name='失拍钟王 · 三叠报时';
    group.add(dial,bell,crown);root.add(group);
    return {group,dial,bell,crown,lastBeat:0};
  }
  function update(rings,kingId) {
    let count=0;
    for(const r of rings) {
      if(r.ownerId!==kingId)continue;
      if(!slots[count])slots.push(makeSlot());
      const slot=slots[count++], {group,dial,bell,crown}=slot, u=dial.material.uniforms, crest=crown.material.uniforms;
      group.visible=true;group.position.set(r.x,.095,r.y);
      const beat=r.beat,live=r.phase==='expanding',p=THREE.MathUtils.clamp(r.progress,0,1);
      const age=live?(r.radius-r.minRadius)/r.speed:0;
      if(slot.lastBeat!==beat) {
        const [shade,brass,shine,tint]=palettes[beat-1];
        u.shade.value.set(shade);u.brass.value.set(brass);u.shine.value.set(shine);
        crest.shade.value.copy(u.shade.value);crest.brass.value.copy(u.brass.value);crest.shine.value.copy(u.shine.value);
        bell.material.color.set(tint);slot.lastBeat=beat;
      }
      dial.scale.setScalar(r.maxRadius*1.09);
      u.reach.value=r.maxRadius;u.launch.value=r.minRadius;u.front.value=r.radius;
      u.breadth.value=r.halfWidth;u.progress.value=p;u.released.value=live?1:0;u.beat.value=beat;
      crown.visible=live;
      if(live) {
        const rise=THREE.MathUtils.smoothstep(age,0,.18);
        crest.front.value=r.radius;crest.lift.value=rise*(beat===3?1.20:1)*(.54+.46*(1-p));
        crest.opacity.value=rise*(1-THREE.MathUtils.smoothstep(p,.78,1));
      }
      bell.visible=age<.35;
      if(bell.visible) {
        const size=beat===3?1.40:beat===2?1.00:1.22;
        const rise=live?1:THREE.MathUtils.smoothstep(p,0,.32);
        bell.scale.setScalar(size*(.78+.22*rise));
        bell.position.y=live?2.54-.85*Math.sin(Math.min(1,age/.25)*Math.PI)+age*.70:1.06+rise*1.48;
        bell.rotation.y=.39+.22*beat;
        bell.rotation.z=live?.64*Math.cos(age*17)*Math.exp(-age*4.8):.43*Math.sin(p*6.28)*rise+.43*p*p;
        bell.material.opacity=live?.89*(1-THREE.MathUtils.smoothstep(age,.13,.35)):.82*rise;
      }
    }
    for(let i=count;i<slots.length;i++)slots[i].group.visible=false;
    return count;
  }
  return {update};
}
