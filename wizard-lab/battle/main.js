import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createWizardAnimator } from '../motion.js?v=w01';
import { createJoystick } from '../joystick.js?v=w021';
import { WizardBattle } from './simulation.js?v=w04';
import { BATTLE_RULES, BATTLE_OBSTACLES } from './rules.js?v=w04';
import { createGarden } from './garden.js?v=w04';
import { createCombatRenderer } from './combat-renderer.js?v=w04';
import { createBattleAudio } from './audio.js?v=w04';
import { createHeroBook } from './hero-book.js?v=w04';
import { RIGHT, DOWN, VIEW_HEIGHT, toWorld, createBattleCamera } from './world.js?v=w04';

const VERSION='怪诞小法师 · 魔法庭院 W.04';
const $=id=>document.getElementById(id),canvas=$('scene'),errors=[],frames=[];
const input={x:0,y:0,active:false},keys=new Set();
const audio=createBattleAudio(),seed=0x573033a1;
const state={ready:false,started:false,paused:false,softwareRendering:false,runId:0,sound:true,visualTime:0,viewHeight:VIEW_HEIGHT,heading:Math.atan2(DOWN.x,DOWN.z),lastPhase:'start',lastNow:0,renderFrameCounter:0,resultReadyAt:0,inputLockUntil:0,preferredRoute:null};
let renderer,scene,camera,cameraTarget,actor,model,animator,garden,combat,book,run,lastMotion=null,modelInfo=null;
let renderedEventId=0,animatedEventId=0,autoStart=-99,hurtStart=-99,noticeUntil=0,calloutUntil=0;
let lastComboAim=null,latestSnapshot=null;
const modelURL=new URL('./hero-lod/odd-wizard-lod.glb?v=w04',import.meta.url).href;
const scratch=new THREE.Vector3(),previousActor=new THREE.Vector3(),worldDirection=new THREE.Vector3(),tipWorld=new THREE.Vector3();
const footShadows=[];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const clock=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
const setText=(id,value)=>{const e=$(id);if(e.textContent!==value)e.textContent=value;};
const setHidden=(id,value)=>{const e=$(id);if(e.hidden!==value)e.hidden=value;};
const routeName=route=>route==='lightning'?'碎冰接龙':route==='fire'?'蒸汽炸锅':'冰钉 · 自动索敌';
function button(id,action){
  let touched=-1000;const e=$(id);
  const invoke=()=>{if(performance.now()<state.inputLockUntil)return;void audio.unlock();action();};
  e.addEventListener('pointerup',event=>{if(event.pointerType!=='touch')return;event.preventDefault();touched=performance.now();invoke();});
  e.addEventListener('click',()=>{if(performance.now()-touched<400)return;invoke();});
}
const joystick=createJoystick({element:$('joystick'),knob:$('knob'),input,
  canStart:()=>state.ready&&state.started&&!state.paused&&run?.phase==='play',
  onStart:()=>{keys.clear();void audio.unlock();}});
function clearInput(){joystick.release();keys.clear();}
function notice(text,seconds=1.8){setText('notice',text);noticeUntil=performance.now()+seconds*1000;}
function callout(text,route){setText('combo-callout',text);$('combo-callout').classList.toggle('fire',route==='fire');calloutUntil=performance.now()+1000;}
function gateMenus(){
  const phase=!state.started?'start':run?.phase||'start';
  setHidden('start-panel',!state.ready||state.started);
  setHidden('choice-panel',!state.started||state.paused||phase!=='choice');
  setHidden('pause-panel',!state.started||!state.paused);
  setHidden('result-panel',!state.started||state.paused||!['won','lost'].includes(phase));
  $('pause').disabled=!state.ready||!state.started||phase!=='play';
  if(phase!==state.lastPhase){
    clearInput();state.lastPhase=phase;
    if(phase==='choice'){
      state.inputLockUntil=performance.now()+180;
      $('choose-lightning').classList.toggle('recommended',state.preferredRoute==='lightning');
      $('choose-fire').classList.toggle('recommended',state.preferredRoute==='fire');
    }
    if(phase==='won'||phase==='lost'){
      state.resultReadyAt=performance.now()+500;state.inputLockUntil=state.resultReadyAt;
      setText('result-kicker',phase==='won'?'温室守卫已倒下':'帽子还在，下一局再来');
      setText('result-title',phase==='won'?'温室收工。':'小麻烦，有点多。');
      setText('result-route',`${routeName(run.route)} · ${phase==='won'?'这一杖，挺有想法。':'把怪物引成一团，再合咒。'}`);
      setText('result-kills',String(run.stats.kills));setText('result-combos',String(run.stats.comboCasts));setText('result-time',clock(run.time));
    }
  }
}
function setPaused(value){
  if(!state.ready||!state.started||!run||!['play','choice'].includes(run.phase))return;
  state.paused=value;clearInput();state.lastNow=performance.now();
  setText('pause-route',routeName(run.route));gateMenus();
}
function newRun(preferred=null){
  clearInput();state.runId++;state.started=true;state.paused=false;state.preferredRoute=preferred;state.visualTime=0;
  renderedEventId=animatedEventId=0;autoStart=hurtStart=-99;lastComboAim=null;noticeUntil=calloutUntil=0;
  run=new WizardBattle({seed});audio.reset(state.runId);combat.reset();
  state.heading=Math.atan2(DOWN.x,DOWN.z);actor.rotation.y=state.heading;toWorld(run.player.x,run.player.y,-.01116,actor.position);
  actor.updateMatrixWorld(true);animator.reset();lastMotion=animator.update(0,{moving:false,speed:0,heading:state.heading});
  state.lastPhase='new';state.inputLockUntil=performance.now()+180;state.lastNow=performance.now();gateMenus();
  notice('拖动走位，冰钉会自动冻住怪物。',3.5);
}
function choose(route){
  if(!state.started||state.paused||run?.phase!=='choice')return;
  if(run.choose(route)){clearInput();state.inputLockUntil=performance.now()+180;gateMenus();notice(route==='lightning'?'冻住目标后，按合咒让雷接着跳。':'冻住目标后，按合咒炸开一片空地。',3);}
}
function requestCombo(){
  if(!state.ready||!state.started||state.paused||run?.phase!=='play')return;
  if(run.requestCombo())return;
  const reason=run.lastRejectReason;
  if(reason==='choose-first')notice('先带走一种新法术。');
  else if(reason==='no-frozen-target')notice('等冰钉冻住目标，再按合咒。');
  else if(reason==='cooldown')notice('法杖正在回气。',.8);
}
button('start',()=>{if(state.ready&&!state.started)newRun();});
button('choose-lightning',()=>choose('lightning'));button('choose-fire',()=>choose('fire'));
button('combo',requestCombo);button('pause',()=>setPaused(true));button('resume',()=>setPaused(false));
button('pause-restart',()=>newRun());
button('restart',()=>{if(['won','lost'].includes(run?.phase)&&performance.now()>=state.resultReadyAt)newRun();});
button('try-other',()=>{if(['won','lost'].includes(run?.phase)&&performance.now()>=state.resultReadyAt)newRun(run.route==='lightning'?'fire':'lightning');});
button('sound',()=>{state.sound=!state.sound;audio.setEnabled(state.sound);$('sound').setAttribute('aria-pressed',String(state.sound));$('sound').setAttribute('aria-label',state.sound?'关闭声音':'开启声音');setText('sound',state.sound?'音':'静');});
$('retry').onclick=()=>location.reload();
addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();if(!['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d',' ','escape'].includes(key))return;
  e.preventDefault();if(key==='escape'){setPaused(!state.paused);return;}
  if(key===' '){if(!e.repeat)requestCombo();return;}
  if(state.started&&!state.paused&&run?.phase==='play')keys.add(key);
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>{clearInput();if(state.started)setPaused(true);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(state.started)setPaused(true);}});
function resize(){
  const visual=window.visualViewport,hidden=visual?Math.max(0,innerHeight-visual.height-visual.offsetTop):0;
  document.documentElement.style.setProperty('--visual-bottom',hidden+'px');
  if(!renderer||!camera)return;
  renderer.setPixelRatio(state.softwareRendering?.75:Math.min(2,devicePixelRatio||1));renderer.setSize(innerWidth,innerHeight,false);
  const ratio=innerWidth/innerHeight;state.viewHeight=Math.max(VIEW_HEIGHT,12.5/ratio);
  camera.left=-state.viewHeight*ratio/2;camera.right=state.viewHeight*ratio/2;camera.top=state.viewHeight/2;camera.bottom=-state.viewHeight/2;camera.updateProjectionMatrix();
}
addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',resize);
function makeLights(){
  scene.background=new THREE.Color('#e6e8d9');
  scene.add(new THREE.HemisphereLight('#f2f4ff','#b6ada0',2.0));
  const sun=new THREE.DirectionalLight('#fff1d4',3.3);toWorld(-3.5,-4,8,sun.position);sun.castShadow=!state.softwareRendering;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:30});sun.shadow.bias=-.0003;sun.shadow.normalBias=.018;sun.shadow.radius=3;sun.target.position.set(0,.6,0);scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight('#d8d5f0',.55);toWorld(4,1,4,fill.position);scene.add(fill);
}
function makeFootShadows(){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gradient=g.createRadialGradient(32,32,2,32,32,32);
  gradient.addColorStop(0,'rgba(50,39,58,.35)');gradient.addColorStop(.4,'rgba(50,39,58,.18)');gradient.addColorStop(1,'rgba(50,39,58,0)');g.fillStyle=gradient;g.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(c);
  for(const side of['L','R']){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.46,.34),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.8}));m.rotation.x=-Math.PI/2;scene.add(m);footShadows.push({side,mesh:m,node:model.getObjectByName('foot_'+side)});
  }
}
function updateShadows(){for(const foot of footShadows){foot.node.getWorldPosition(scratch);foot.mesh.position.set(scratch.x,.018,scratch.z);const lift=Math.max(0,(lastMotion?.feet?.[foot.side]?.sole?.[1]||0)+.01116);foot.mesh.material.opacity=Math.max(.25,.8-lift*2);}}
function animateEvents(){
  for(const event of run.events){
    if(event.id<=animatedEventId)continue;animatedEventId=event.id;
    if(event.type==='comboWindup'){
      animator.triggerCast();lastComboAim={x:event.targetX??run.combo.targetX,y:event.targetY??run.combo.targetY};
    }else if(event.type==='autoWindup')autoStart=event.time;
    else if(event.type==='playerHurt')hurtStart=run.elapsedVisualTime-(event.age||0);
  }
}
function advance(dt){
  state.visualTime+=dt;
  if(state.started){
    let x=input.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    let y=input.y+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
    const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}
    run.step(dt,{x,y});animateEvents();
  }
  previousActor.copy(actor.position);toWorld(run.player.x,run.player.y,-.01116,actor.position);
  const active=state.started&&run.phase==='play',actualSpeed=actor.position.distanceTo(previousActor)/dt;
  if(active&&run.player.moving){
    toWorld(run.player.dirX,run.player.dirY,0,worldDirection);
    state.heading+=angleDelta(state.heading,Math.atan2(worldDirection.x,worldDirection.z))*Math.min(1,dt*12);
  }else if(active&&run.combo.casting>0&&lastComboAim&&Number.isFinite(lastComboAim.x)){
    toWorld(lastComboAim.x-run.player.x,lastComboAim.y-run.player.y,0,worldDirection);
    state.heading+=angleDelta(state.heading,Math.atan2(worldDirection.x,worldDirection.z))*Math.min(1,dt*7);
  }
  actor.rotation.y=state.heading;
  lastMotion=animator.update(dt,{moving:active&&run.player.moving,speed:clamp(actualSpeed/BATTLE_RULES.player.speed),heading:state.heading});
  const age=run.time-autoStart;
  if(age>=0&&age<.38&&!lastMotion.cast.active){
    const recoil=Math.sin(age/.38*Math.PI);model.getObjectByName('foreArm_R').rotation.x-=recoil*.22;model.getObjectByName('hand_R').rotation.z+=recoil*.12;
  }
  // Lift his gaze for this game's higher fixed camera; preserve the source rig.
  model.getObjectByName('head').rotation.x-=.16;
  if(book){book.rotation.z=-.16+Math.sin(state.visualTime*2.1)*.07;book.position.y=.025*Math.sin(state.visualTime*2.1+.4);}
  model.updateMatrixWorld(true);updateShadows();
}
function updateHUD(snap){
  setText('timer',clock(snap.time));setText('hp-value',`${Math.ceil(snap.player.hp)} / ${snap.player.maxHp}`);$('hp-fill').style.width=`${clamp(snap.player.hp/snap.player.maxHp)*100}%`;
  setText('wave-label',snap.elite.spawned&&!snap.elite.defeated?'守卫苏醒':snap.time<18?'温室前庭':snap.time<34?'麻烦渐多':'花园骚动');
  setText('kill-label',`收割 ${snap.stats.kills}`);
  setText('route-label',snap.route?`冰钉 × ${snap.route==='lightning'?'雷':'火'} · ${routeName(snap.route)}`:'冰钉 · 自动索敌');
  const skill=$('combo'),cd=snap.combo.cooldown||0,casting=snap.combo.casting>0;
  skill.classList.toggle('ready',!!snap.combo.canCast&&!state.paused&&state.started);skill.classList.toggle('fire',snap.route==='fire');skill.classList.toggle('casting',casting);skill.classList.toggle('cooling',cd>.05);
  skill.setAttribute('aria-disabled',String(!snap.combo.canCast||state.paused||!state.started));skill.style.setProperty('--progress',`${clamp(1-cd/BATTLE_RULES.combo.cooldown)*100}%`);
  setText('cooldown',cd>.05?cd.toFixed(1):'');setText('combo-name',snap.route?routeName(snap.route):'等待新法术');
  setText('combo-tip',!snap.route?'冰钉自动攻击':casting?'蓄扭 → 释放 → 回弹':snap.combo.canCast?'冻结就位 · 点按合咒':cd>.05?'法杖回气中':'等冰钉冻住目标');
  $('notice').classList.toggle('show',performance.now()<noticeUntil);
  $('combo-callout').classList.toggle('show',performance.now()<calloutUntil);
  $('hurt-veil').style.opacity=String(Math.max(0,1-(run.elapsedVisualTime-hurtStart)/.3));
  gateMenus();
}
function observeEvents(events){
  audio.consume(events);
  for(const e of events){
    if(e.type==='choiceMade')callout(e.route==='lightning'?'碎冰接龙':'蒸汽炸锅',e.route);
    if(e.type==='chainHit'&&e.index>=2)callout(`接龙 × ${e.index+1}`,'lightning');
    if(e.type==='steamBurst')callout('蒸汽炸锅！','fire');
    if(e.type==='eliteSpawn')notice('温室守卫醒了 · 躲开脚下预警，再合咒。',3.5);
    if(e.type==='comboFizzle')notice('冻结已经散去，等下一枚冰钉。',1.4);
  }
}
function draw(now){
  requestAnimationFrame(draw);const dt=state.lastNow?Math.min(.25,Math.max(0,(now-state.lastNow)/1000)):0;state.lastNow=now;
  if(!state.ready)return;
  if(!state.paused){let left=dt;while(left>1e-8){const step=Math.min(1/60,left);advance(step);left-=step;}}
  latestSnapshot=run.snapshot();const events=latestSnapshot.events.filter(e=>e.id>renderedEventId);if(events.length)renderedEventId=events.at(-1).id;
  model.getObjectByName('staffTip').getWorldPosition(tipWorld);
  combat.update(latestSnapshot,state.paused?0:dt,state.visualTime,events,{staffTip:tipWorld,runId:state.runId});garden.update(state.visualTime);
  observeEvents(events);updateHUD(latestSnapshot);renderer.render(scene,camera);state.renderFrameCounter++;
  frames.push({now,renderFrameCounter:state.renderFrameCounter,time:run.time,elapsedVisualTime:run.elapsedVisualTime,runId:state.runId,phase:state.started?run.phase:'start',paused:state.paused,route:run.route,hp:run.player.hp,kills:run.stats.kills,enemies:run.enemies.filter(e=>!e.dead).length,comboCasts:run.stats.comboCasts,chainHits:run.stats.chainHits,steamHits:run.stats.steamHits,castPhase:lastMotion?.cast?.phase||'none',releaseSerial:lastMotion?.cast?.releaseSerial||0,comboCasting:run.combo.casting,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});if(frames.length>7200)frames.shift();
}
function snapshot(){
  const game=run?.snapshot()||null,gl=renderer?.getContext(),ext=gl?.getExtension('WEBGL_debug_renderer_info');
  const foot=actor?actor.getWorldPosition(new THREE.Vector3()):null,screen=foot&&camera?foot.clone().project(camera):null;
  return {...game,version:VERSION,ready:state.ready,started:state.started,paused:state.paused,runId:state.runId,phase:state.started?game?.phase:'start',simulationPhase:game?.phase,viewport:[innerWidth,innerHeight],DPR:renderer?.getPixelRatio(),renderFrameCounter:state.renderFrameCounter,
    input:{...input},joystick:joystick.snapshot(),actorWorld:foot?.toArray()||null,footCSS:screen?[(screen.x*.5+.5)*innerWidth,(-screen.y*.5+.5)*innerHeight]:null,staffTipWorld:tipWorld.toArray(),heading:state.heading,
    camera:camera?{mapWidth:state.viewHeight*innerWidth/innerHeight,actorScale:1,framing:'larger-garden-smaller-screen-hero',position:camera.position.toArray(),target:cameraTarget.toArray(),viewHeight:state.viewHeight,right:RIGHT.toArray(),down:DOWN.toArray(),fixed:true}:null,
    model:{url:modelURL,loaded:!!model,...modelInfo},motion:animator?.snapshot(),garden:garden?.snapshot(),combat:combat?.snapshot(),audio:audio.snapshot(),softwareRendering:state.softwareRendering,
    quality:{antialias:gl?.getContextAttributes()?.antialias||false,samples:gl?.getParameter(gl.SAMPLES)||0,framebuffer:[canvas.width,canvas.height],shadows:state.softwareRendering?'baked-contact':'PCFSoft-and-contact',surfaceCulling:'closed front faces',clock:'wall-time60Hzsubsteps,.25s interruptioncap'},
    renderer:renderer?{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,GLVersion:gl.getParameter(gl.VERSION),unmaskedRenderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,isWebGL2:typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext}:null,errors:[...errors]};
}
window.__WIZARD_BATTLE={snapshot,frames:()=>frames.slice(),get audioStream(){return audio.audioStream;},get audioContext(){return audio.audioContext;}};
function fail(message){errors.push(String(message));state.ready=false;clearInput();$('loading').hidden=false;setText('load-copy','温室暂时没能打开：'+String(message));$('retry').hidden=false;}
addEventListener('error',event=>fail(event.message));addEventListener('unhandledrejection',event=>fail(event.reason?.message||String(event.reason)));canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fail('图形连接中断，请重新载入');});
async function boot(){
  const slow=setTimeout(()=>{setText('load-copy','还在读取小法师，可稍候或重新召唤。');$('retry').hidden=false;},20000);
  try{
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';state.softwareRendering=/SwiftShader|llvmpipe|software/i.test(gpu);
    renderer.shadowMap.enabled=!state.softwareRendering;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    scene=new THREE.Scene();({camera,target:cameraTarget}=createBattleCamera());makeLights();
    garden=createGarden({scene,softwareRendering:state.softwareRendering,toWorld,bounds:BATTLE_RULES.bounds,obstacles:BATTLE_OBSTACLES});
    combat=createCombatRenderer({scene,toWorld,softwareRendering:state.softwareRendering});run=new WizardBattle({seed});
    actor=new THREE.Group();toWorld(run.player.x,run.player.y,-.01116,actor.position);actor.rotation.y=state.heading;scene.add(actor);resize();
    setText('load-copy','温室已就位，正在读取小法师…');
    const gltf=await new GLTFLoader().loadAsync(modelURL);model=gltf.scene;actor.add(model);let meshes=0,triangles=0;
    model.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;o.castShadow=true;o.receiveShadow=true;for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.side=THREE.FrontSide;}});modelInfo={meshes,triangles};
    animator=createWizardAnimator(model,{reducedMotion:reduced.matches,maxGroundSpeed:BATTLE_RULES.player.speed});animator.setMode('auto');reduced.addEventListener('change',event=>animator.setReducedMotion(event.matches));
    const socket=model.getObjectByName('bookSocket');if(socket){book=createHeroBook();socket.add(book);}makeFootShadows();
    lastMotion=animator.update(0,{moving:false,speed:0,heading:state.heading});updateShadows();
    combat.update(run.snapshot(),0,0,[],{staffTip:tipWorld,runId:0});renderer.render(scene,camera);state.renderFrameCounter++;
    clearTimeout(slow);state.ready=true;$('loading').hidden=true;gateMenus();state.lastNow=performance.now();
  }catch(error){clearTimeout(slow);fail(error.message||String(error));}
}
boot();requestAnimationFrame(draw);
