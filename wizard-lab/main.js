import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWizardAnimator } from './motion.js?v=w01';
import { createJoystick } from './joystick.js?v=w021';

const VERSION='怪诞小法师 · 摇杆修复 W.02.1';
const $=id=>document.getElementById(id),canvas=$('scene'),errors=[],frames=[];
const state={ready:false,paused:false,time:0,mode:'idle',view:'showcase',heading:0,moving:false,speed:0,blocked:false,softwareRendering:false,input:{x:0,y:0,active:false},modelURL:new URL('./assets/model-w02/odd-wizard.glb?v=w02',import.meta.url).href};
let renderer,scene,camera,actor,model,animator,book,lastMotion=null,lastNow=0,renderFrameCounter=0,modelInfo=null,viewHeight=6.2,releaseSerial=0,pulseAge=99,walkOrigin=new THREE.Vector3(),walkStart=0;
const footShadows=[];
const castPosition=new THREE.Vector3(),right=new THREE.Vector3(),forward=new THREE.Vector3(),direction=new THREE.Vector3(),target=new THREE.Vector3(),offset=new THREE.Vector3(3.5,3.4,6.2),tmp=new THREE.Vector3();
const keys=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const mat=(color,roughness=.7)=>new THREE.MeshStandardMaterial({color,roughness});
function mesh(g,m,parent=scene){const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function rounded(w,h,r){const s=new THREE.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return s;}
function makeBook(){
 const g=new THREE.Group(),cover=mat('#734174',.75),paper=mat('#f2dba6',.9),gold=mat('#d7a14e',.45);
 const pages=mesh(new THREE.BoxGeometry(.23,.29,.056),paper,g);pages.position.z=.004;
 for(const z of[-.035,.045]){const c=mesh(new THREE.ExtrudeGeometry(rounded(.25,.315,.025),{depth:.012,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.007,bevelThickness:.006,curveSegments:4}),cover,g);c.position.z=z;}
 const corners=new THREE.InstancedMesh(new THREE.SphereGeometry(.023,12,8),gold,4),cornerPose=new THREE.Object3D();let ci=0;
 for(const x of[-.1,.1])for(const y of[-.125,.125]){cornerPose.scale.set(1.2,.8,.5);cornerPose.position.set(x,y,.065);cornerPose.updateMatrix();corners.setMatrixAt(ci++,cornerPose.matrix);}corners.castShadow=true;corners.receiveShadow=true;g.add(corners);
 const eye=mesh(new THREE.SphereGeometry(.033,16,10),mat('#edbc60',.5),g);eye.scale.set(1,.75,.35);eye.position.set(.015,.005,.064);
 const pupil=mesh(new THREE.SphereGeometry(.009,8,6),mat('#3a2140'),g);pupil.scale.set(.5,1.5,.25);pupil.position.set(.018,.006,.077);
 const eyelid=mesh(new THREE.BoxGeometry(.071,.019,.012),cover,g);eyelid.position.set(.012,.026,.073);eyelid.rotation.z=-.12;
 g.rotation.set(.05,-.12,-.16);return g;
}
function makeStage(){
 scene.background=new THREE.Color('#f4edde');
 const hemi=new THREE.HemisphereLight('#eef4ff','#bda6a2',2.0);scene.add(hemi);
 const sun=new THREE.DirectionalLight('#fff0d6',3.7);sun.position.set(-3.5,7.5,5);sun.castShadow=!state.softwareRendering;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-5;sun.shadow.camera.right=5;sun.shadow.camera.top=5;sun.shadow.camera.bottom=-5;sun.shadow.camera.near=.5;sun.shadow.camera.far=18;sun.shadow.bias=-.00035;sun.shadow.normalBias=.015;sun.shadow.radius=3;sun.target.position.set(0,.8,0);scene.add(sun,sun.target);
 const fill=new THREE.DirectionalLight('#d9d5ff',.9);fill.position.set(4,3,-3);scene.add(fill);
 const ground=mesh(new THREE.PlaneGeometry(100,100),mat('#f1e7d6',.92));ground.rotation.x=-Math.PI/2;ground.position.y=-.15;ground.castShadow=false;
 const stage=mesh(new THREE.CylinderGeometry(3.2,3.25,.15,80),mat('#e9dcd1',.8));stage.position.y=-.075;stage.castShadow=false;
 const edge=mesh(new THREE.TorusGeometry(3.18,.018,6,80),mat('#c4a5c8',.6));edge.rotation.x=Math.PI/2;edge.position.y=.003;edge.castShadow=false;
 const ring=mesh(new THREE.TorusGeometry(1.48,.006,4,80),mat('#c7b4be',.9));ring.rotation.x=Math.PI/2;ring.position.y=.003;ring.castShadow=false;
 // The stage marks are scale cues only; they never move with the character.
 const ticks=new THREE.InstancedMesh(new THREE.BoxGeometry(.028,.003,.12),mat('#c4a5c8',.8),8),tickPose=new THREE.Object3D();
 for(let i=0;i<8;i++){const a=i*Math.PI/4;tickPose.position.set(Math.sin(a)*1.55,.003,Math.cos(a)*1.55);tickPose.rotation.y=a;tickPose.updateMatrix();ticks.setMatrixAt(i,tickPose.matrix);}ticks.receiveShadow=true;scene.add(ticks);
}
let castGlow,castRing;
function makeFootShadows(){
 if(!state.softwareRendering)return;
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,2,32,32,32);grad.addColorStop(0,'rgba(58,37,62,.32)');grad.addColorStop(.35,'rgba(58,37,62,.22)');grad.addColorStop(1,'rgba(58,37,62,0)');g.fillStyle=grad;g.fillRect(0,0,64,64);const tex=new THREE.CanvasTexture(c);
 for(const side of['L','R']){const o=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));o.rotation.x=-Math.PI/2;o.scale.set(.43,.32,1);scene.add(o);footShadows.push({side,mesh:o});}
}
function updateFootShadows(){for(const f of footShadows){const n=model.getObjectByName('foot_'+f.side);n.getWorldPosition(tmp);f.mesh.position.set(tmp.x,.004,tmp.z+.045);f.mesh.rotation.z=-state.heading;const lift=Math.max(0,(lastMotion?.feet?.[f.side]?.sole?.[1]||0)+.01116);f.mesh.material.opacity=Math.max(.3,1-lift*3);}}
function makeCastCue(){
 castGlow=mesh(new THREE.SphereGeometry(.055,12,8),new THREE.MeshBasicMaterial({color:'#d7c3ff',transparent:true,opacity:0,depthWrite:false}));castGlow.castShadow=false;
 castRing=mesh(new THREE.TorusGeometry(.1,.009,5,24),new THREE.MeshBasicMaterial({color:'#ba8de3',transparent:true,opacity:0,depthWrite:false}));castRing.castShadow=false;
}
function projectCamera(){const ratio=innerWidth/innerHeight;camera.left=-viewHeight*ratio/2;camera.right=viewHeight*ratio/2;camera.top=viewHeight/2;camera.bottom=-viewHeight/2;camera.updateProjectionMatrix();}
function resize(){if(!renderer)return;renderer.setPixelRatio(state.softwareRendering?.75:Math.min(2,devicePixelRatio||1));renderer.setSize(innerWidth,innerHeight,false);projectCamera();}
function button(id,action){let touched=-1000;const b=$(id);b.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')return;e.preventDefault();touched=performance.now();action();});b.addEventListener('click',()=>{if(performance.now()-touched<400)return;action();});}
function clearInput(){joystick.release();keys.clear();}
function updateButtons(){
 for(const mode of['idle','walk']){$('mode-'+mode).classList.toggle('selected',state.mode===mode);$('mode-'+mode).setAttribute('aria-pressed',String(state.mode===mode));}
 $('pause').textContent=state.paused?'继续':'暂停';$('pause').setAttribute('aria-label',state.paused?'继续动作':'暂停动作');$('pause').setAttribute('aria-pressed',String(state.paused));$('game-size').setAttribute('aria-pressed',String(state.view==='game'));$('game-size').textContent=state.view==='game'?'放大看动作':'游戏比例';
}
button('mode-idle',()=>{if(!state.ready)return;state.mode='idle';clearInput();updateButtons();});
button('mode-walk',()=>{if(!state.ready)return;state.mode='walk';walkOrigin.copy(actor.position);walkStart=state.time;updateButtons();});
button('cast',()=>{if(state.ready&&!state.paused)animator.triggerCast();});
button('pause',()=>{if(!state.ready)return;state.paused=!state.paused;lastNow=performance.now();clearInput();updateButtons();});
button('game-size',()=>{state.view=state.view==='game'?'showcase':'game';updateButtons();});
$('retry').onclick=()=>location.reload();
// Manual input takes ownership of movement, including release back to idle.
const joystick=createJoystick({element:$('joystick'),knob:$('knob'),input:state.input,canStart:()=>state.ready&&!state.paused,onStart:()=>{state.mode='idle';state.blocked=false;keys.clear();updateButtons();}});
function syncControlViewport(){const v=window.visualViewport;const hidden=v?Math.max(0,innerHeight-v.height-v.offsetTop):0;document.documentElement.style.setProperty('--visual-bottom',hidden+'px');}
window.visualViewport?.addEventListener('resize',syncControlViewport);window.visualViewport?.addEventListener('scroll',syncControlViewport);addEventListener('resize',syncControlViewport);syncControlViewport();
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','w','a','s','d'].includes(e.key)){e.preventDefault();keys.add(e.key);if(e.key===' '&&state.ready&&!state.paused&&!e.repeat)animator.triggerCast();else if(e.key!==' '&&state.ready){state.mode='idle';updateButtons();}}});addEventListener('keyup',e=>keys.delete(e.key));addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.ready){state.paused=true;clearInput();updateButtons();}});
function fail(message){errors.push(String(message));state.ready=false;$('loading').hidden=false;$('load-copy').textContent='这位怪家伙暂时没能出来：'+String(message);$('retry').hidden=false;}
addEventListener('error',e=>fail(e.message));addEventListener('unhandledrejection',e=>fail(e.reason?.message||String(e.reason)));canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('图形连接中断，请重新载入');});
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function advance(dt){
  state.time+=dt;direction.set(0,0,0);let speed=0;
  const ix=state.input.x+(keys.has('d')||keys.has('ArrowRight')?1:0)-(keys.has('a')||keys.has('ArrowLeft')?1:0),iy=state.input.y+(keys.has('s')||keys.has('ArrowDown')?1:0)-(keys.has('w')||keys.has('ArrowUp')?1:0);
  if(Math.hypot(ix,iy)>.08){right.setFromMatrixColumn(camera.matrixWorld,0);right.y=0;right.normalize();forward.set(right.z,0,-right.x);direction.copy(right).multiplyScalar(ix).addScaledVector(forward,-iy).normalize();speed=1.1*Math.min(1,Math.hypot(ix,iy));}
  else if(state.mode==='walk'&&!lastMotion?.cast?.active){const t=state.time-walkStart;const tx=walkOrigin.x+Math.sin(t*.6)*.85,tz=walkOrigin.z+Math.sin(t*1.2)*.4;direction.set(tx-actor.position.x,0,tz-actor.position.z);const d=direction.length();if(d>.002){direction.normalize();speed=Math.min(1.05,d*7);}}
  if(lastMotion?.cast?.active&&!state.input.active&&!keys.size)speed=0;
  state.blocked=false;
  if(speed>0){tmp.copy(actor.position);actor.position.addScaledVector(direction,speed*dt);const radius=Math.hypot(actor.position.x,actor.position.z);if(radius>2.5){actor.position.x*=2.5/radius;actor.position.z*=2.5/radius;}const actual=actor.position.distanceTo(tmp)/dt;state.blocked=actual<.02&&speed>.02;speed=actual;if(speed>.02){const h=Math.atan2(direction.x,direction.z);state.heading+=angleDelta(state.heading,h)*Math.min(1,dt*10);}}
  actor.rotation.y=state.heading;state.speed=speed;state.moving=speed>.02;
  lastMotion=animator.update(dt,{moving:state.moving,speed:speed/1.3,heading:state.heading});
  if(book){book.rotation.z=-.15+Math.sin(state.time*2.1)*.06;book.position.y=Math.sin(state.time*2.1+.4)*.028;}
  if(lastMotion.cast?.releaseSerial!==undefined&&lastMotion.cast.releaseSerial>releaseSerial){releaseSerial=lastMotion.cast.releaseSerial;pulseAge=0;const tip=model.getObjectByName('staffTip')||model.getObjectByName('staffSocket')||model.getObjectByName('hand_R');if(tip)tip.getWorldPosition(castPosition);else castPosition.copy(actor.position).add(new THREE.Vector3(0,1.3,.5));}
  pulseAge+=dt;const k=Math.min(1,pulseAge/.32);castGlow.position.copy(castPosition);castGlow.scale.setScalar(1+k*3);castGlow.material.opacity=k<1?(1-k)*.85:0;castRing.position.copy(castPosition);castRing.quaternion.copy(camera.quaternion);castRing.scale.setScalar(.8+k*3);castRing.material.opacity=k<1?(1-k)*.75:0;
}
function draw(now){
 requestAnimationFrame(draw);const wallDt=lastNow?Math.max(0,(now-lastNow)/1000):0;lastNow=now;const elapsed=Math.min(.25,wallDt);
 if(!state.ready)return;
 if(!state.paused){let remaining=elapsed;while(remaining>1e-8){const step=Math.min(1/60,remaining);advance(step);remaining-=step;}updateFootShadows();}
 const desired=state.view==='game'?27.5:6.2;const previousHeight=viewHeight;viewHeight+=(desired-viewHeight)*Math.min(1,elapsed*8);if(Math.abs(viewHeight-previousHeight)>.0001)projectCamera();
 target.copy(actor.position);target.y=1.2;camera.position.copy(target).add(offset);camera.lookAt(target);camera.updateMatrixWorld();
 renderer.render(scene,camera);renderFrameCounter++;
 const phase=lastMotion?.cast?.phase||'none',casting=!!lastMotion?.cast?.active;$('cast').classList.toggle('active',casting);$('cast-label').classList.toggle('show',phase==='anticipation'||phase==='release');$('cast-label').textContent=phase==='anticipation'?'拧一拧…':phase==='release'?'放出来！':'';$('state-label').textContent=state.paused?'暂停 · 姿态保持':casting?'蓄扭 → 施放 → 回弹':state.blocked?'地台边缘 · 换个方向走':state.view==='game'?'正常游戏比例示意':state.moving?'肩胯反摆 · 怪步行走':'脚下站稳 · 身体扭动';
 frames.push({now,renderFrameCounter,time:state.time,paused:state.paused,mode:casting?'cast':state.moving?'walk':'idle',root:[actor.position.x,actor.position.y,actor.position.z],heading:state.heading,castPhase:phase,releaseSerial,view:state.view,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});if(frames.length>3600)frames.shift();
}
function snapshot(){const gl=renderer?.getContext(),d=gl?.getExtension('WEBGL_debug_renderer_info');return{version:VERSION,renderFrameCounter,ready:state.ready,paused:state.paused,time:state.time,mode:lastMotion?.cast?.active?'cast':state.moving?'walk':'idle',demoMode:state.mode,rootPosition:actor?[actor.position.x,actor.position.y,actor.position.z]:null,heading:state.heading,input:{...state.input},joystick:joystick.snapshot(),blocked:state.blocked,view:state.view,gameSizeTargetCSS:68,softwareRendering:state.softwareRendering,quality:{surfaceCulling:'closed-surface front faces',antialias:gl?.getContextAttributes()?.antialias||false,samples:gl?.getParameter(gl.SAMPLES)||0,framebuffer:[canvas.width,canvas.height],shadows:state.softwareRendering?'foot-contact-blobs':'dynamic-PCFSoft',clock:'wall-time with60Hz motion substeps, .25s interruption cap'},groundY:0,meshSoleRestOffset:.01116,viewport:[innerWidth,innerHeight],DPR:renderer?.getPixelRatio(),motion:animator?.snapshot(),renderer:renderer?{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,isWebGL2:typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext,GLVersion:gl.getParameter(gl.VERSION),unmaskedRenderer:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):null}:null,model:{url:state.modelURL,loaded:!!model,...modelInfo},camera:camera?{viewHeight,position:camera.position.toArray(),target:target.toArray()}:null,releaseSerial,errors:[...errors]};}
window.__WIZARD_LAB={snapshot,frames:()=>frames.slice()};
async function boot(){
 const slow=setTimeout(()=>{$('load-copy').textContent='还在等小法师整理帽子，可重新载入';$('retry').hidden=false;},20000);
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';state.softwareRendering=/SwiftShader|llvmpipe|software/i.test(gpu);renderer.shadowMap.enabled=!state.softwareRendering;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-2,2,3,-3,.1,100);makeStage();makeCastCue();makeFootShadows();actor=new THREE.Group();actor.position.y=-.01116;scene.add(actor);resize();
  const gltf=await new GLTFLoader().loadAsync(state.modelURL);model=gltf.scene;actor.add(model);let meshes=0,triangles=0;model.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;o.castShadow=true;o.receiveShadow=true;for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.side=THREE.FrontSide;}});modelInfo={meshes,triangles};
  animator=createWizardAnimator(model,{reducedMotion:reduced.matches,maxGroundSpeed:1.3});animator.setMode('auto');reduced.addEventListener('change',e=>animator.setReducedMotion(e.matches));
  const socket=model.getObjectByName('bookSocket');if(socket){book=makeBook();socket.add(book);}
  target.set(0,1.2,0);camera.position.copy(target).add(offset);camera.lookAt(target);camera.updateMatrixWorld();lastMotion=animator.update(0,{moving:false,speed:0,heading:0});renderer.render(scene,camera);renderFrameCounter++;state.ready=true;updateFootShadows();lastNow=performance.now();$('loading').hidden=true;clearTimeout(slow);updateButtons();
 }catch(e){clearTimeout(slow);fail(e.message||String(e));}
}
addEventListener('resize',resize);boot();requestAnimationFrame(draw);
