import * as THREE from 'three';
import { createFieldRelicArt } from './field-relic-art.js?v=w15a';
import { geometryBatch } from './chapter-art.js?v=w15';

const TAU = Math.PI * 2;
const enamel = {
  seam: '#173e45', dark: '#22645f', jade: '#309b7d', green: '#64c990',
  lip: '#a5df93', cream: '#ffe8a7', white: '#fff6d8', eye: '#352748',
  brass: '#d29a54', gold: '#ffe38c', copper: '#ae694e', plum: '#845073',
};

function oval(batch, color, center, scale, rotation = [0,0,0]) {
  const detail=Math.max(...scale)>.31 ? 12 : 9;
  batch.put(new THREE.SphereGeometry(1,detail,detail===12?8:6),color,center,rotation,scale);
}
function rivet(batch, position, size = .042) {
  batch.put(new THREE.IcosahedronGeometry(size), enamel.gold, position);
}

function forkedFerrule(material) {
  const b = geometryBatch();
  const collar = (r1,r2,height,y,color) => b.put(new THREE.CylinderGeometry(r1,r2,height,8),color,[0,y,0]);
  // staffTip is the spell origin, 0.16 model units above the original wood.
  collar(.105,.070,.16,-.205,enamel.copper);
  collar(.112,.102,.072,-.137,enamel.gold);
  collar(.105,.084,.075,-.079,'#493e6d');
  for (const side of [-1,1]) {
    // The long outside tine clears the brim when the staff is held upright.
    const z=side*.106;
    const joint=[side<0?-.18:.382,.067,z],end=[side<0?-.215:.49,side<0?.41:.54,z];
    b.rod([0,-.088,0],joint,.078,'#473d68',7);
    b.rod([0,-.061,.023],joint,.054,enamel.gold,7);
    b.rod(joint,end,.063,'#365a74',6);
    b.rod([joint[0],joint[1],z+.028],end,.043,enamel.brass,6);
    b.put(new THREE.OctahedronGeometry(1,0),side<0?'#c4fff7':'#94e8ff',
      [end[0],end[1]-.02,z],[0,0,-side*.23],[.105,.19,.105]);
    rivet(b,joint,.084);
  }
  b.put(new THREE.OctahedronGeometry(1,0),'#a2fbef',[0,-.051,.064],[0,0,0],[.047,.061,.034]);
  return b.finish('杖尖 · 双齿黄铜杖箍',material);
}

function frogBody(material) {
  const b=geometryBatch();
  oval(b,enamel.seam,[0,.33,-.085],[.47,.32,.53]);
  oval(b,enamel.jade,[0,.365,-.11],[.46,.30,.51]);
  oval(b,enamel.green,[0,.47,-.19],[.365,.234,.408]);
  oval(b,enamel.brass,[0,.325,.198],[.40,.257,.265]);
  oval(b,enamel.cream,[0,.329,.226],[.372,.229,.244]);
  // Two stamped ribs make the belly read as a tin toy in side views.
  for (const height of [.278,.348]) {
    b.curve([[-.245,height,.399],[-.12,height-.012,.455],[.12,height-.012,.455],[.245,height,.399]],
      .013,enamel.brass,7);
  }
  oval(b,enamel.dark,[0,.60,.173],[.501,.255,.337]);
  oval(b,enamel.green,[0,.634,.17],[.493,.245,.324]);
  oval(b,enamel.lip,[0,.553,.296],[.46,.132,.226]);
  b.curve([[-.411,.592,.381],[-.30,.551,.465],[0,.525,.518],[.30,.551,.465],[.411,.592,.381]],
    .023,enamel.seam,12);
  for (const side of [-1,1]) {
    const x=side*.276;
    oval(b,enamel.dark,[x,.784,.139],[.181,.206,.178],[0,0,-side*.14]);
    oval(b,enamel.jade,[x,.805,.143],[.173,.195,.168]);
    oval(b,enamel.cream,[x,.816,.224],[.150,.159,.132]);
    oval(b,enamel.white,[x,.837,.253],[.132,.135,.111]);
    oval(b,enamel.eye,[x-side*.019,.851,.324],[.070,.095,.069]);
    oval(b,'#fffef0',[x-side*.030,.900,.367],[.030,.032,.022]);
    oval(b,enamel.seam,[side*.113,.654,.483],[.031,.018,.018]);
    rivet(b,[side*.455,.602,.335]);
    oval(b,enamel.dark,[side*.285,.475,-.354],[.097,.050,.104]);
  }
  for(const z of [-.33,-.21,-.09]){
    const id=z+.33;
    b.put(new THREE.BoxGeometry(.096,.025,.055),enamel.brass,[0,.666+id*.18,z]);
  }
  return b.finish('发条蛙 · 搪瓷壳与铜铆眼',material);
}

function frogLeg(side,material) {
  const b=geometryBatch();
  const x=v=>side*v;
  oval(b,enamel.seam,[x(.367),.243,-.257],[.235,.196,.292],[.07,.20*side,.2*side]);
  oval(b,enamel.jade,[x(.380),.255,-.259],[.225,.184,.280],[.07,.20*side,.2*side]);
  oval(b,enamel.lip,[x(.466),.269,-.25],[.097,.095,.123]);
  b.rod([x(.495),.170,-.38],[x(.537),.09,-.015],.065,enamel.brass,7);
  oval(b,enamel.green,[x(.535),.071,-.035],[.134,.052,.16]);
  b.rod([x(.323),.415,.19],[x(.459),.18,.295],.077,enamel.dark,8);
  b.rod([x(.459),.18,.295],[x(.414),.085,.428],.048,enamel.brass,7);
  oval(b,enamel.jade,[x(.410),.070,.435],[.101,.053,.114]);
  for(const offset of [-.081,0,.081]){
    b.rod([x(.416),.072,.464],[x(.418+offset),.057,.58-Math.abs(offset)*.38],.026,enamel.green,6);
    oval(b,enamel.lip,[x(.418+offset),.062,.58-Math.abs(offset)*.38],[.044,.025,.042]);
  }
  rivet(b,[x(.482),.206,.303]);
  return b.finish('发条蛙 · 铰接足',material);
}

function windingKey(material) {
  const b=geometryBatch();
  b.put(new THREE.CylinderGeometry(.068,.092,.159,8),enamel.copper,[0,.08,0]);
  b.rod([0,.08,0],[0,.42,0],.048,enamel.brass,8);
  b.put(new THREE.CylinderGeometry(.086,.06,.075,8),enamel.gold,[0,.36,0]);
  for(const side of [-1,1]) {
    b.ring(side*.122,.463,0,.118,.038,enamel.gold,[0,0,-side*.41],[1,1.15,1]);
  }
  b.rod([-.10,.385,0],[.10,.385,0],.045,enamel.copper,7);
  return b.finish('发条蛙 · 双环钥匙',material);
}

function contactShadow() {
  const geometry=new THREE.CircleGeometry(1,28), shades=[];
  geometry.rotateX(-Math.PI/2);
  const pos=geometry.attributes.position;
  // One translucent center fades continuously out to the rim.
  for(let i=0;i<pos.count;i++) shades.push(.09,.15,.16,i===0?.39:0);
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(shades,4));
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
  const shadow=new THREE.Mesh(geometry,material);
  shadow.name='发条蛙 · 接触影';shadow.position.y=.060;shadow.renderOrder=1;
  return shadow;
}

function lureSignals() {
  // Ground cues only mark real monsters that have switched targets this tick.
  // All attraction accents and the clockwork ticks occupy one draw.
  const maxMarks=4, maxVerts=(maxMarks*2*2+18)*6;
  const position=new Float32Array(maxVerts*3),rgba=new Float32Array(maxVerts*4);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(rgba,4).setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,
    side:THREE.DoubleSide,forceSinglePass:true});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='发条蛙 · 诱引踪迹';mesh.renderOrder=2;mesh.frustumCulled=false;
  const mint=new THREE.Color('#9cffe0'), deep=new THREE.Color('#286c68'), cream=new THREE.Color('#fff1a9');
  let n=0;
  function point(x,z,color,alpha) {
    position[n*3]=x;position[n*3+1]=.084;position[n*3+2]=z;
    rgba[n*4]=color.r;rgba[n*4+1]=color.g;rgba[n*4+2]=color.b;rgba[n*4+3]=alpha;n++;
  }
  function strip(x,z,dx,dz,w,color,alpha) {
    const length=Math.hypot(dx,dz);
    if(length<.001)return;
    const rx=-dz*w/length,rz=dx*w/length;
    point(x+rx,z+rz,color,alpha);point(x-rx,z-rz,color,alpha);point(x+dx-rx,z+dz-rz,color,alpha);
    point(x+rx,z+rz,color,alpha);point(x+dx-rx,z+dz-rz,color,alpha);point(x+dx+rx,z+dz+rz,color,alpha);
  }
  function update(active,enemies) {
    n=0;let marks=0;
    for(const id of active.targetIds) {
      if(marks===maxMarks)break;
      const enemy=enemies.find(e=>e.id===id && !e.dead);
      if(!enemy)continue;
      const x=enemy.x-active.x,z=enemy.y-active.y,len=Math.hypot(x,z);
      if(len<.95)continue;
      const dx=-x/len,dz=-z/len,rx=-dz,rz=dx;
      const stride=(active.age*1.9+id*.29)%1,alpha=Math.sin(Math.PI*stride);
      const travel=Math.min(len-.42,.30+enemy.r+stride*.37),tx=x+dx*travel,tz=z+dz*travel;
      for(const signed of [-1,1]){
        const tailX=-dx*.13+rx*signed*.105,tailZ=-dz*.13+rz*signed*.105;
        strip(tx,tz,tailX,tailZ,.047,deep,alpha*.87);
        strip(tx,tz,tailX,tailZ,.026,mint,alpha);
      }
      marks++;
    }
    const pulse=(active.age*1.9)%1,r=.65+.37*pulse,a=Math.sin(Math.PI*pulse)*.78;
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      const angle=i*TAU/6+(j-1)*.081;
      const x=r*Math.cos(angle),z=r*Math.sin(angle);
      strip(x,z,r*Math.cos(angle+.080)-x,r*Math.sin(angle+.080)-z,.032,i%2?mint:cream,a);
    }
    geometry.setDrawRange(0,n);
    for(const key of ['position','color']){
      const attr=geometry.attributes[key];attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true;
    }
    return marks;
  }
  return {mesh,update};
}

export function createEquipmentArt({scene,toWorld,staffTip}) {
  const fieldRelic = createFieldRelicArt(scene,toWorld);
  const surface=new THREE.MeshPhongMaterial({vertexColors:true,shininess:44,specular:'#6a8a78'});
  const brass=new THREE.MeshPhongMaterial({vertexColors:true,shininess:54,specular:'#9f917a'});
  const root=new THREE.Group();
  root.name='发条蛙 · 落点';
  const right=toWorld(1,0,0).sub(toWorld(0,0,0)).normalize(),front=toWorld(0,1,0).sub(toWorld(0,0,0)).normalize();
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),front));
  root.visible=false;scene.add(root);
  let head,shadow,signals,toy,body,key,legs=[],lastPulse=-1,lastLure=null,marked=0,pulseCount=0;
  function buildFrog() {
    toy=new THREE.Group();root.add(toy);
    body=new THREE.Group();toy.add(body);
    body.add(frogBody(surface));
    key=windingKey(surface);key.position.set(.39,.437,-.31);body.add(key);
    legs=[frogLeg(-1,surface),frogLeg(1,surface)];toy.add(...legs);
    shadow=contactShadow();signals=lureSignals();root.add(shadow,signals.mesh);
  }
  function reset() {
    fieldRelic.reset();
    if(head){head.visible=false;brass.emissive.setHex(0);head.scale.setScalar(1);}
    root.visible=false;lastLure=null;marked=0;lastPulse=-1;pulseCount=0;
  }
  function update(s,time,events=[]) {
    fieldRelic.update(s,events);
    const fork=s.staffTip==='fork';
    if(fork && !head && staffTip) {head=forkedFerrule(brass);staffTip.add(head);}
    if(head) {
      head.visible=fork;
      if(fork){
        for(const e of events) if(e.type==='chainHit' && e.forkTip && !e.index && e.fromCaster && e.mirrorEchoId==null){
          if(lastPulse!==time)pulseCount++;
          lastPulse=time;
        }
        const flash=Math.max(0,1-(time-lastPulse)*5.5);
        brass.emissive.setRGB(.17*flash,.49*flash,.50*flash);
        head.scale.setScalar(1+.11*flash);
      }
    }
    // Prepare the small prop under the entrance sheet, before the live tap.
    if(!toy && s.lure?.enabled && s.time===0)buildFrog();
    const active=s.lure?.active;
    root.visible=Boolean(active);
    if(!active){lastLure=null;marked=0;return;}
    if(!toy)buildFrog();
    const age=active.age, phase=age*TAU*1.88,beat=Math.sin(phase);
    const leap=.13*Math.max(0,beat)**2, entrance=Math.min(1,age/.16);
    toWorld(active.x,active.y,0,root.position);
    toy.scale.setScalar(.67+.33*entrance);
    toy.rotation.y=-.29+.31*Math.sin(phase*.52);
    body.position.set(.052*Math.cos(phase),leap+.035*beat,0);
    body.rotation.set(.067*Math.cos(phase),0,.115*Math.sin(phase));
    key.rotation.y=7.5*age-3*Math.max(0,age-active.duration*.75);
    for(let i=0;i<legs.length;i++){
      const sign=i?1:-1,lift=Math.max(0,sign*beat);
      legs[i].position.set(.039*sign*lift,.134*lift+leap*.4,-.060*lift);
      legs[i].rotation.x=.18*lift;
    }
    shadow.scale.set(.69-leap*.5,1,.51-leap*.36);
    marked=signals.update(active,s.enemies);lastLure=active.id;
  }
  function dispose() {
    fieldRelic.dispose();
    if(head){head.removeFromParent();head.geometry.dispose();}
    root.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material!==surface)o.material.dispose();}});
    root.removeFromParent();surface.dispose();brass.dispose();
  }
  return {update,reset,dispose,snapshot:()=>({forkVisible:!!head?.visible,forkPulses:pulseCount,lureVisible:root.visible,
    lureId:lastLure,markedTargets:marked,fieldRelicVisible:fieldRelic.visible(),drawCalls:Number(!!head?.visible)+(root.visible?6:0)+Number(fieldRelic.visible())})};
}
