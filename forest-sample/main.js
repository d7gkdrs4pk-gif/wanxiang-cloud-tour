import { LEVELS, normalizeLevelId, levelById } from './level-data.js?v=f3-2';
import { createProgressStore } from './progress-store.js?v=f3-1';
import { createRavineScene } from './ravine-scene.js?v=f3-1';
import { RAVINE_PROPS, terrainLegal, routeDirection } from './ravine-map.js?v=f3-1';
import { createRavineRenderer } from './ravine-render.js?v=f3-2';
import { ForestRun } from './simulation.js?v=f3-2';
import { createJoystick } from './joystick.js?v=f1-1';
import { createSkillVFX } from './skill-vfx.js?v=f2-5';
import { createCombatRenderer } from './combat-render.js?v=f2-5';
import { createCombatAudio } from './combat-audio.js?v=f2-5';
import { createGuardianRenderer } from './guardian-render.js?v=f2-6';
import { createGuardianAudio } from './guardian-audio.js?v=f2-6';
import { createOgreAudio } from './ogre-audio.js?v=f3-2';
import { createRelicRenderer } from './relic-render.js?v=f2-8';
import { WEAPONS, weaponById } from './weapon-data.js?v=f2-9';
import { createEquipmentStore } from './equipment-store.js?v=f3-1';
import { ARMORS, armorById } from './gear-data.js?v=f3-1';
import { createGearRenderer } from './gear-render.js?v=f3-1';
import { createWeaponRenderer } from './weapon-render.js?v=f2-10';

const $=id=>document.getElementById(id), canvas=$('scene'),ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
const W=1536,VERSION='雾林试炼 F.3.2',atlas={},keys=new Set(),input={x:0,y:0},skillVFX=createSkillVFX(),combatRenderer=createCombatRenderer(),guardianRenderer=createGuardianRenderer(),relicRenderer=createRelicRenderer(),weaponRenderer=createWeaponRenderer(),gearRenderer=createGearRenderer(),equipmentStore=createEquipmentStore(),progressStore=createProgressStore(),ravineScene=createRavineScene(),ravineRenderer=createRavineRenderer();
let run,ready=false,paused=false,last=0,vw=390,vh=844,dpr=1,zoom=1,frame=0,shownPhase='',choiceKey='',previousHp=100,noticeUntil=0,lastSoundAt=0,heroBlocked=false,heroReveal=0,runId='',equipmentReturn='pause',equipmentTab='weapon',levelSelection='forest-1',levelReturn='pause',victorySynced=false;
let seenRunLoot=new Set(),lootReceipts=new Map();
// A pinned seed reproduces a report; normal retries vary waves and upgrades.
const seedText=new URL(location.href).searchParams.get('seed');
const fixedSeed=/^\d{1,10}$/.test(seedText??'')&&Number(seedText)<=0xffffffff?Number(seedText):null;
const entryParams=new URL(location.href).searchParams;
let guardianTrial=entryParams.get('mode')==='guardian';
const requestedLevel=normalizeLevelId(entryParams.get('level')||(guardianTrial?'forest-1':progressStore.snapshot().selectedLevel));
const lockedEntry=!guardianTrial&&!progressStore.snapshot().unlocked.includes(requestedLevel);
let levelId=lockedEntry?'forest-1':requestedLevel,relicTrial=guardianTrial&&entryParams.get('relic')==='choose';
function routeLabels(){
 const l=levelById(levelId),ravine=levelId==='ravine-2';document.title=l.title+(guardianTrial?' · 首领演练':' · 林砚');
 document.querySelector('#loading .eyebrow').textContent=guardianTrial?(ravine?'第二关演练 · 固定修行':'灵鹿试炼 · 固定修行'):(l.order===2?'第二关 · 约三分钟':'第一关 · 约三分钟');
 document.querySelector('#loading h2').textContent=guardianTrial?l.rules.guardian.name:l.title;
 $('trial-guide').textContent=guardianTrial?(ravine?'演练不计通关奖励 · 避重砸，趁露核反击':'七阶预设 · 通关此试炼可解锁第二关'):(ravine?'越过石桥 · 躲重砸、避推浪，趁破甲出剑':'拾取灵光，击破精英并迎战灵鹿');
 $('result-eyebrow').textContent=guardianTrial?(ravine?'第二关首领演练 · 不计通关':'灵鹿试炼 · 固定七阶'):(l.order===2?'第二关 · 山涧试炼':'第一关 · 雾林初试');
 $('restart').firstChild.textContent=guardianTrial?'再战首领':'再入此关';$('restart-pause').textContent='重新开始本关';
 for(const button of document.querySelectorAll('.mode-switch'))button.textContent=guardianTrial?'进入完整关卡':'首领演练';
}
routeLabels();
for(const button of document.querySelectorAll('.mode-switch'))button.onclick=()=>{
 if(guardianTrial&&!progressStore.snapshot().unlocked.includes(levelId)){openLevels(run&&['won','lost'].includes(run.phase)?'result':'pause','先通关雾林或灵鹿试炼，解锁完整第二关');return;}
 restart({levelId,mode:guardianTrial?'story':'guardian-trial',relicChoice:!guardianTrial&&levelId==='forest-1'});
};
function nextRunSeed(){if(fixedSeed!==null)return fixedSeed;return window.crypto?.getRandomValues?crypto.getRandomValues(new Uint32Array(1))[0]:Math.floor(Math.random()*0x100000000);}
function nextRunId(){return window.crypto?.randomUUID?crypto.randomUUID():'run-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
function routeTo(a,b){if(levelId==='ravine-2')return routeDirection(a,b);const dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy)||1;return{x:dx/n,y:dy/n};}
function majorEnemy(){return run?.enemies.find(e=>(e.type==='stag'||e.elite)&&e.hp>0);}
const camera={x:768,y:940},telemetry={version:VERSION,ready:false,errors:[],inputEvents:0,assets:{},frames:[],occlusionFrames:0,solidOcclusionFrames:0,heroRevealFrames:0,heroFrames:{},started:performance.now(),language:'zh-CN'};
const forestProps=[
 ['pine',430,480,285],['broadleaf',800,470,300],['pine',1240,460,300],['broadleaf',1120,680,300],
 ['broadleaf',465,800,315],['pine',1055,1000,300],['broadleaf',520,1195,310],['pine',1130,1380,325],
 ['pine',265,1355,340],['broadleaf',275,390,300],['broadleaf',1395,1080,340],['pine',1385,740,300],
 ['stele',631,778,114],['arch',950,500,170],['roots',357,1030,115],['rock',1095,1210,75],['rock',865,1190,52],
 ['fern',1000,1225,105],['fern',586,602,85],['fern',995,768,94],['fern',350,660,110],['fern',1300,930,120],
 ['flowers',658,1150,65],['flowers',975,1092,63],['flowers',842,665,60],['rock',1245,560,72],['roots',1050,275,105],
].map(([type,x,y,h],id)=>({id,type,x,y,h,fade:1,r:type==='pine'||type==='broadleaf'?23:type==='stele'?20:type==='rock'?17:type==='arch'?18:type==='roots'?21:0}));
let props=forestProps.map(p=>({...p}));

function resize(){vw=innerWidth;vh=innerHeight;dpr=Math.min(2,Math.max(1,devicePixelRatio||1));canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);zoom=Math.min(1.2,Math.max(.85,Math.min(vw/390,vh/740)));ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';for(const a of Object.values(atlas))a.cache?.clear();}
resize();addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
function project(x,y){return [vw/2+(x-camera.x)*zoom,vh*.53+(y-camera.y)*zoom];}
function unproject(x,y){return [camera.x+(x-vw/2)/zoom,camera.y+(y-vh*.53)/zoom];}
function notice(text,duration=1800,kind=''){const box=$('notice');box.classList.toggle('skill-notice',kind==='skill');box.textContent=text;$('notice').classList.add('show');noticeUntil=performance.now()+duration;}
function fail(message){telemetry.errors.push(String(message));ready=false;telemetry.ready=false;$('loading').hidden=false;$('load-status').textContent='林间画卷未能展开，请重试';$('retry').hidden=false;console.error(message);}
$('retry').onclick=()=>location.reload();
addEventListener('error',e=>fail(e.message));addEventListener('unhandledrejection',e=>fail(e.reason?.message||String(e.reason)));
async function getJSON(path){const r=await fetch(path);if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json();}
async function getImage(path,cutout=false){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{if(!cutout)return resolve(img);try{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);const p=g.getImageData(0,0,c.width,c.height);for(let n=3;n<p.data.length;n+=4)if(p.data[n]<110)p.data[n]=0;g.putImageData(p,0,0);resolve(c);}catch(e){reject(e)}};img.onerror=()=>reject(Error('画卷读取失败 '+path));img.src=path;});}
function normalizeFrame(f,name){const r=f.rect,a=f.anchor,b=f.alphaBounds||f.bounds;return {...f,name,rect:Array.isArray(r)?r:[r.x,r.y,r.w,r.h],anchor:Array.isArray(a)?a:[a.x,a.y],alphaBounds:b?(Array.isArray(b)?b:[b.x,b.y,b.w,b.h]):null};}
async function loadAtlas(kind,file='atlas.json'){const base='assets/'+kind+'/',meta=await getJSON(base+file);const img=await getImage(base+(meta.image||'atlas.webp'),true);const entries=Array.isArray(meta.frames)?meta.frames.map(f=>[f.name,f]):Object.entries(meta.frames);return {image:img,meta,frames:new Map(entries.map(([n,f])=>[n,normalizeFrame(f,n)]))};}
let ground;
let previousNotice='';
async function boot(){
 let timeout;
 try{
  timeout=setTimeout(()=>{$('load-status').textContent='正在等待林间画卷，可重试载入';$('retry').hidden=false;},20000);
  let n=0;const progress=()=>{$('load-progress').style.width=(++n/8*100)+'%';};
  await Promise.all([
   getImage('assets/ground/forest-ground.webp').then(v=>{ground=v;progress();}),
   ...['hero','enemies','props'].map(k=>loadAtlas(k).then(v=>{atlas[k]=v;progress();})),
   loadAtlas('hero','supplement.json').then(v=>{atlas.heroExtra=v;progress();}),
   loadAtlas('hero','combat-f2-5.json').then(v=>{atlas.heroCombat=v;progress();}),
   skillVFX.ready.then(progress),
   Promise.all([ravineRenderer.ready,ravineScene.ready]).then(progress)
  ]);
  for(const [k,a]of Object.entries(atlas))telemetry.assets[k]={width:a.image.width,height:a.image.height,frames:a.frames.size};
  telemetry.assets.ground={width:ground.width,height:ground.height};
  combatRenderer.prepare(atlas);if(!weaponRenderer.prepare(atlas))throw Error('佩剑画卷未能展开，请重试');
  guardianRenderer.prepare();relicRenderer.prepare();if(!ravineRenderer.prepare(atlas))throw Error('山涧生灵画卷未能展开，请重试');if(!ravineScene.prepare({ground,atlas}))throw Error('山涧古径未能展开，请重试');if(!gearRenderer.prepare(atlas))throw Error('护具画卷未能展开，请重试');drawPotionIcon();
  restart();ready=true;telemetry.ready=true;telemetry.loadedAt=performance.now();$('loading').hidden=true;last=performance.now();if(lockedEntry)openLevels('entry','山涧尚未解锁 · 通关雾林或灵鹿试炼后进入');requestAnimationFrame(loop);
 }catch(e){fail(e.message)}finally{clearTimeout(timeout)}
}
function restart(options={}){
 syncWeaponLoot(true);syncVictory();
 const wanted=typeof options.levelId==='string'?normalizeLevelId(options.levelId):levelId;
 const trial=options.mode?options.mode==='guardian-trial':guardianTrial;
 if(!trial&&!progressStore.snapshot().unlocked.includes(wanted)){openLevels('pause','此关尚未解锁 · 先通关雾林或灵鹿试炼');return false;}
 levelId=wanted;guardianTrial=trial;if(Object.hasOwn(options,'relicChoice'))relicTrial=guardianTrial&&options.relicChoice===true;else if(!guardianTrial)relicTrial=false;
 if(!guardianTrial)progressStore.selectLevel(levelId);
 joyEnd();keys.clear();skillVFX.reset();combatRenderer.reset();combatAudio.reset();guardianRenderer.reset();guardianAudio.reset();ogreAudio.reset();relicRenderer.reset();weaponRenderer.reset();gearRenderer.reset();ravineRenderer.reset();ravineScene.reset?.();
 runId=nextRunId();seenRunLoot=new Set();lootReceipts=new Map();victorySynced=false;heroReveal=0;heroBlocked=false;
 props=(levelId==='ravine-2'?RAVINE_PROPS:forestProps).map(p=>({...p,fade:1}));
 run=new ForestRun({seed:nextRunSeed(),levelId,mode:guardianTrial?'guardian-trial':'story',trialRelicChoice:relicTrial,weaponId:equipmentStore.snapshot().equipped,armorId:equipmentStore.snapshot().equippedArmor});
 run.player.dirY=guardianTrial?-1:1;run.setObstacles(props.filter(p=>p.r).map(p=>({x:p.x,y:p.y,r:p.r})).concat(levelId==='forest-1'?[{x:1480,y:80,r:200}]:[]));camera.x=run.player.x;camera.y=run.player.y;paused=false;shownPhase='';choiceKey='';previousHp=run.player.hp;previousNotice=run.notice?.text||'';telemetry.runStarted=performance.now();
 for(const id of ['pause-panel','result-panel','equipment-panel','choice-panel','level-panel'])$(id).hidden=true;
 $('hint').style.opacity=1;routeLabels();
 const url=new URL(location.href);url.searchParams.set('v','f3-1');url.searchParams.set('level',levelId);if(guardianTrial)url.searchParams.set('mode','guardian');else url.searchParams.delete('mode');if(relicTrial)url.searchParams.set('relic','choose');else url.searchParams.delete('relic');url.searchParams.delete('preview');history.replaceState(null,'',url);
 notice(run.weapon.title+' · '+(run.practice?'山涧首领演练 · 不计通关':guardianTrial?'灵鹿试炼':levelById(levelId).title),2600);updateUI();return true;
}
function syncVictory(){if(!run||run.phase!=='won'||victorySynced)return;victorySynced=true;const receipt=progressStore.recordVictory({runId,result:run.result});if(receipt.ok&&receipt.newlyUnlocked?.length)telemetry.lastUnlock={runId,levels:receipt.newlyUnlocked,time:run.time};}


let audio=null,audioEnabled=true,audioMaster=null,audioTap=null;
function audioOutput(){
 if(!audio)return null;
 if(!audioMaster){audioMaster=audio.createGain();audioMaster.gain.value=1;audioMaster.connect(audio.destination);}
 return audioMaster;
}
function captureAudioStream(){
 if(!audio||audio.state!=='running')return null;
 if(!audioTap){audioTap=audio.createMediaStreamDestination();audioOutput().connect(audioTap);}
 return audioTap.stream;
}
const combatAudio=createCombatAudio({getContext:()=>audio,getOutput:audioOutput,isEnabled:()=>audioEnabled});
const guardianAudio=createGuardianAudio({getContext:()=>audio,getOutput:audioOutput,isEnabled:()=>audioEnabled});
const ogreAudio=createOgreAudio({getContext:()=>audio,getOutput:audioOutput,isEnabled:()=>audioEnabled});
function consumeCombatAudio(){
 guardianAudio.observe(run.enemies.find(e=>e.type==='stag'&&e.hp>0&&!['ravine','ravine-ogre'].includes(e.variant)),run.time);
 ogreAudio.observe(run.enemies.find(e=>e.type==='stag'&&e.hp>0&&e.variant==='ravine-ogre'),run.time);
 for(const e of run.effects)if(e.type==='slash'&&e.t>=.15&&!e.combatSounded){
  combatAudio.playSwing({...e,simTime:run.time});e.combatSounded=true;e.sounded=true;
 }
 const groups=new Map();
 for(const e of run.effects)if(e.type==='impact'&&e.source==='melee'&&!e.combatSounded){
  const key=e.attackId??e.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);
 }
 for(const [id,events]of groups){
  const kill=run.effects.some(e=>e.type==='death'&&e.source==='melee'&&e.attackId===id);
  combatAudio.playImpact({...events[0],simTime:run.time},{kill});
  for(const e of events){e.combatSounded=true;e.sounded=true;}
 }
}
function unlockAudio(){if(!audioEnabled)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();}catch{}}
function sound(type){
 if(!audio||!audioEnabled||audio.state!=='running')return;
 const now=audio.currentTime;if(now-lastSoundAt<.065)return;lastSoundAt=now;
 const pulse=type==='pulse',hit=type==='hit',upgrade=type==='upgrade',duration=pulse?.9:upgrade?.3:hit?.14:.25;
 const bus=audio.createGain();bus.gain.setValueAtTime(0,now);bus.gain.linearRampToValueAtTime(pulse?.057:upgrade?.018:.032,now+.012);bus.gain.exponentialRampToValueAtTime(.001,now+duration);bus.connect(audioOutput());
 const nodes=[];
 if(!upgrade){
  const length=Math.ceil(audio.sampleRate*duration),buffer=audio.createBuffer(1,length,audio.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(1-i/length);
  const rush=audio.createBufferSource(),filter=audio.createBiquadFilter();rush.buffer=buffer;filter.type='bandpass';filter.frequency.setValueAtTime(pulse?3400:hit?1100:2600,now);filter.frequency.exponentialRampToValueAtTime(pulse?160:500,now+duration);filter.Q.value=.7;rush.connect(filter);filter.connect(bus);rush.start(now);rush.stop(now+duration);nodes.push(rush,filter);
 }
 const tone=audio.createOscillator(),toneGain=audio.createGain();tone.type='sine';tone.frequency.setValueAtTime(pulse?170:upgrade?740:hit?180:880,now);tone.frequency.exponentialRampToValueAtTime(pulse?65:upgrade?1060:hit?70:340,now+duration);toneGain.gain.value=pulse?.9:.35;tone.connect(toneGain);toneGain.connect(bus);tone.start(now);tone.stop(now+duration);nodes.push(tone,toneGain);
 if(pulse)for(let i=0;i<3;i++){
  const ice=audio.createOscillator(),gain=audio.createGain(),at=now+.04+i*.065;ice.type='sine';ice.frequency.setValueAtTime([1046,1568,2093][i],at);ice.frequency.exponentialRampToValueAtTime([880,1320,1760][i],at+.55);gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.24-i*.035,at+.02);gain.gain.exponentialRampToValueAtTime(.001,now+duration);ice.connect(gain);gain.connect(bus);ice.start(at);ice.stop(now+duration);nodes.push(ice,gain);
 }
 tone.onended=()=>{for(const n of nodes)n.disconnect();bus.disconnect()};
}
const joystick=createJoystick({element:$('joystick'),knob:$('joy-knob'),input,canStart:()=>ready&&!paused&&run?.phase==='play',onStart:()=>{telemetry.inputEvents++;unlockAudio();}});
const joyEnd=()=>joystick.release();
// Menu taps must work with a second thumb while the first touch is held.
// Browsers synthesize click only for the primary pointer; gameplay buttons
// already handle pointerdown. Keep native scrolling and normal clicks intact.
const secondaryMenuPointers=new Map(),secondaryClickUntil=new WeakMap(),resultMenuPresses=new WeakMap();
let resultInputReadyAt=0;
document.addEventListener('pointerdown',e=>{const b=e.target.closest?.('button');if(b?.closest('#result-panel'))resultMenuPresses.set(b,{at:performance.now(),runId});if(e.pointerType!=='touch'||e.isPrimary)return;if(!b||b.disabled||['attack','pulse','potion'].includes(b.id))return;secondaryMenuPointers.set(e.pointerId,{button:b,x:e.clientX,y:e.clientY});},{capture:true,passive:true});
document.addEventListener('pointercancel',e=>secondaryMenuPointers.delete(e.pointerId),true);
document.addEventListener('pointerup',e=>{const t=secondaryMenuPointers.get(e.pointerId);secondaryMenuPointers.delete(e.pointerId);if(!t||!t.button.isConnected||t.button.disabled||Math.hypot(e.clientX-t.x,e.clientY-t.y)>12||e.target.closest?.('button')!==t.button)return;if(t.button.closest('#result-panel')&&performance.now()<resultInputReadyAt)return;e.preventDefault();secondaryClickUntil.set(t.button,performance.now()+350);telemetry.secondaryMenuTaps=(telemetry.secondaryMenuTaps||0)+1;t.button.click();},{capture:true,passive:false});
document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(b?.closest('#result-panel')){const now=performance.now(),press=resultMenuPresses.get(b);if(now<resultInputReadyAt||(e.isTrusted&&e.detail>0&&(!press||press.runId!==runId||press.at<resultInputReadyAt||now-press.at>1800))){e.preventDefault();e.stopImmediatePropagation();telemetry.resultMenuIgnored=(telemetry.resultMenuIgnored||0)+1;return;}if(e.isTrusted)resultMenuPresses.delete(b);}if(e.isTrusted&&b&&performance.now()<(secondaryClickUntil.get(b)||0)){e.preventDefault();e.stopImmediatePropagation();}},true);
$('attack').addEventListener('pointerdown',e=>{e.preventDefault();telemetry.inputEvents++;unlockAudio();if(ready&&!paused&&run.phase==='play')run.attack();});
function usePotion(){if(!ready||paused||run.phase!=='play')return;const c=run.consumables;if(run.usePotion()){notice('回春露 · 气血回涌',1200);sound('upgrade');}else notice(!c.potionCount?'行囊暂无回春露':c.potionCooldown>0?'回气未定 · 稍候再饮':'气血已满 · 留待受伤时使用',1200);updateUI();}
function drawPotionIcon(){const c=$('potion-icon'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);gearRenderer.drawIcon(g,'potion',{x:0,y:0,size:c.width});}
$('potion').addEventListener('pointerdown',e=>{e.preventDefault();telemetry.inputEvents++;unlockAudio();usePotion();});
$('pulse').addEventListener('pointerdown',e=>{e.preventDefault();telemetry.inputEvents++;unlockAudio();if(ready&&!paused&&run.phase==='play'&&run.pulse())notice('清霜破',1000,'skill');});
$('pause').onclick=()=>{if(!ready||run.phase!=='play')return;paused=true;joyEnd();renderBuild($('pause-build'),run._buildSnapshot());$('pause-panel').hidden=false;};$('resume').onclick=()=>{paused=false;$('pause-panel').hidden=true;last=performance.now();};$('restart').onclick=restart;$('restart-pause').onclick=restart;
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys.add(e.key.toLowerCase());unlockAudio();if(e.repeat)return;if(e.key===' '&&ready&&!paused)run.attack();if(e.key.toLowerCase()==='q'&&ready&&!paused)run.pulse();if(e.key.toLowerCase()==='e')usePotion();if(e.key==='Escape'&&ready){if(!$('equipment-panel').hidden){closeEquipment();return;}if(!$('level-panel').hidden){closeLevels();return;}paused=!paused;if(paused)renderBuild($('pause-build'),run._buildSnapshot());$('pause-panel').hidden=!paused;}});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>{keys.clear();joyEnd()});document.addEventListener('visibilitychange',()=>{last=performance.now();keys.clear();joyEnd();if(document.hidden){syncWeaponLoot(true);syncVictory();}});addEventListener('pagehide',()=>{syncWeaponLoot(true);syncVictory();});
function storageCopy(){const s=equipmentStore.snapshot();return s.saveStatus==='saved'?'已保存本机 · 同一浏览器可继续':'当前无法保存 · 仅本次打开有效';}
function syncWeaponLoot(silent=false){
 if(!run)return;const fresh=(run.loot||[]).filter(x=>!seenRunLoot.has(x.dropId));if(!fresh.length)return;
 const receipt=equipmentStore.grantLoot({runId,loot:fresh});
 for(const item of fresh){seenRunLoot.add(item.dropId);lootReceipts.set(item.id,{newlyOwned:receipt.granted.includes(item.id)});}
 if(!silent&&receipt.granted.length){previousNotice=run.notice?.text||'';notice('获得'+receipt.granted.map(id=>equipmentItem(id).title).join('、')+' · 已收入装备库',2600);}
}
function equipmentItem(id){return ARMORS.find(x=>x.id===id)||weaponById(id);}
function weaponIcon(id,size=64){const c=document.createElement('canvas');c.className='weapon-icon';c.width=c.height=size*2;c.setAttribute('aria-hidden','true');const g=c.getContext('2d');g.scale(2,2);const armor=ARMORS.some(x=>x.id===id);(armor||id==='potion'?gearRenderer:weaponRenderer).drawIcon(g,id,{x:0,y:0,size});return c;}
function renderLoot(){
 const box=$('result-loot');box.replaceChildren();const loot=run.result?.loot||run.loot||[];box.hidden=!loot.length;if(!loot.length)return;
 const title=document.createElement('h3');title.textContent='本局战利品';box.append(title);
 for(const item of loot){const w=equipmentItem(item.id),row=document.createElement('div');row.className='loot-receipt';row.append(weaponIcon(w.id,48));const copy=document.createElement('div'),name=document.createElement('b'),detail=document.createElement('small');name.textContent=w.title;detail.textContent=(lootReceipts.get(w.id)?.newlyOwned?'新获得':'已收录')+' · '+(equipmentStore.snapshot().saveStatus==='saved'?'已保存本机':'本次可用');copy.append(name,detail);row.append(copy);box.append(row);}
}
function renderEquipment(message=''){
 const save=equipmentStore.snapshot(),isArmor=equipmentTab==='armor',current=isArmor?run.armor:run.weapon,next=weaponById(save.equipped),nextArmor=armorById(save.equippedArmor);
 $('equipment-current').textContent=`本局：${run.weapon.title} · ${run.armor.title}｜实际剑伤 ${run.stats.damage} / 减伤 ${run.stats.armor}`;
 $('equipment-next').textContent=`下局：${next.title} · ${nextArmor.title}`;
 $('equipment-armor-current').textContent=`护具减伤 ${run.stats.gearArmor} ＋ 护身修行 ${run.stats.guardArmor} ＝ 总减伤 ${run.stats.armor}`;
 $('equipment-armor-next').textContent=`已拥有佩剑 ${save.owned.length}/${WEAPONS.length} · 护具 ${save.ownedArmor.length}/${ARMORS.length}`;
 $('equipment-save').textContent=storageCopy();$('equipment-save').dataset.status=save.saveStatus;
 $('equipment-message').textContent=message;$('equipment-list').replaceChildren();
 $('equipment-tab-weapon').setAttribute('aria-selected',String(!isArmor));$('equipment-tab-armor').setAttribute('aria-selected',String(isArmor));
 $('equipment-tip').textContent=isArmor?'护具减伤与护身修行相加。换装下局生效。':'下列为佩剑基础值；修行另计。间隔越短，出剑越快。';
 for(const w of isArmor?ARMORS:WEAPONS){
  const owned=(isArmor?save.ownedArmor:save.owned).includes(w.id),equipped=(isArmor?save.equippedArmor:save.equipped)===w.id,card=document.createElement('article');card.className='weapon-card'+(equipped?' selected':'')+(!owned?' locked':'');if(isArmor)card.dataset.armorId=w.id;else card.dataset.weaponId=w.id;
  const top=document.createElement('div');top.className='weapon-heading';top.append(weaponIcon(w.id,64));const copy=document.createElement('div'),tag=document.createElement('small'),name=document.createElement('h3'),desc=document.createElement('p');tag.className='weapon-tag';tag.textContent=equipped?'下局已装备':owned?'已拥有':'尚未获得';name.textContent=w.title+(w.style?' · '+w.style:'');desc.textContent=w.description;copy.append(tag,name,desc);top.append(copy);card.append(top);
  const stats=document.createElement('div');stats.className='weapon-stats';for(const [label,value]of isArmor?[['护具减伤',String(w.armor)],['回春露回气',(w.potionCooldown||8)+'秒']]:[['基础剑伤',String(w.damage)],['出剑间隔',w.interval.toFixed(2)+'秒']]){const col=document.createElement('div'),l=document.createElement('small'),v=document.createElement('b');l.textContent=label;v.textContent=value;col.append(l,v);stats.append(col);}card.append(stats);
  if(!isArmor){const compare=document.createElement('p');compare.className='weapon-compare';const diffs=[['剑伤',w.damage-current.damage,false],['间隔',Number((w.interval-current.interval).toFixed(2)),true]];compare.append(document.createTextNode('相比本局佩剑：'));for(let i=0;i<diffs.length;i++){const[label,n,interval]=diffs[i],part=document.createElement('span');part.className=n===0?'same':(interval?n<0:n>0)?'gain':'tradeoff';part.textContent=label+' '+(n>0?'+':'')+n+(interval?'秒':'');compare.append(part);if(i===0)compare.append(document.createTextNode(' · '));}card.append(compare);}
  const action=document.createElement('button');action.type='button';action.className=equipped?'secondary':'primary';if(isArmor)action.dataset.equipArmor=w.id;else action.dataset.equipWeapon=w.id;action.disabled=!owned||equipped;action.textContent=equipped?'已选作下局装备':owned?'下局装备':w.id==='flowcoat'?'完整通关山涧试炼获得':'击败精英或灵鹿获得';action.onclick=()=>{const result=equipmentStore.equip(w.id);if(result.ok){telemetry.inputEvents++;renderEquipment(w.title+'已选定 · 下局生效');}else renderEquipment('尚未获得此装备');};card.append(action);$('equipment-list').append(card);
 }
 const c=run.consumables;$('equipment-supplies').textContent=`本局行囊 · 回春露 ${c.potionCount}/${c.potionMax} · 每瓶最多恢复${c.potionHeal}生命 · 已用${c.potionsUsed}瓶。每局补给2瓶，路上可拾取。`;
 $('equipment-start').textContent=equipmentReturn==='result'?'整装再战':'重开并使用';$('equipment-close').textContent=equipmentReturn==='result'?'返回结算':'返回暂停';
}
function openEquipment(origin){if(!ready)return;syncWeaponLoot(true);equipmentReturn=origin;equipmentTab='weapon';paused=true;joyEnd();keys.clear();$('pause-panel').hidden=true;$('result-panel').hidden=true;$('equipment-panel').hidden=false;$('equipment-panel').scrollTop=0;renderEquipment();}
function closeEquipment(){$('equipment-panel').hidden=true;keys.clear();if(equipmentReturn==='pause'){$('pause-panel').hidden=false;renderBuild($('pause-build'),run._buildSnapshot());paused=true;}else{$('result-panel').hidden=false;paused=false;}last=performance.now();}
for(const tab of ['weapon','armor'])$('equipment-tab-'+tab).onclick=()=>{equipmentTab=tab;renderEquipment();};
$('equipment-open-pause').onclick=()=>openEquipment('pause');$('equipment-open-result').onclick=()=>openEquipment('result');$('equipment-close').onclick=closeEquipment;$('equipment-close-top').onclick=closeEquipment;$('equipment-start').onclick=restart;
function renderLevels(message=''){
 const state=progressStore.snapshot();$('level-progress').textContent=(state.saveStatus==='saved'?'行程已保存本机':'行程仅本次打开有效')+' · '+(state.unlocked.includes('ravine-2')?'第二关已解锁':'通关雾林或灵鹿试炼，解锁第二关');$('level-message').textContent=message;$('level-list').replaceChildren();
 for(const l of LEVELS){const unlocked=state.unlocked.includes(l.id),row=document.createElement('article');row.className='level-card'+(l.id===levelSelection?' selected':'');row.dataset.levelCard=l.id;
 const title=document.createElement('h3');title.textContent=(l.order===1?'壹 · ':'贰 · ')+l.title;const desc=document.createElement('p');desc.textContent=l.description;const status=document.createElement('small');status.textContent=!unlocked?'尚未解锁':state.clearModes?.[l.id]==='story'?'已通关':state.clearModes?.[l.id]==='guardian-trial'?'灵鹿试炼已过 · 完整关卡可继续':'可进入';row.append(title,desc,status);
 const choose=document.createElement('button');choose.type='button';choose.className='secondary';choose.dataset.levelId=l.id;choose.disabled=!unlocked;choose.textContent=unlocked?(l.id===levelSelection?'已选择':'选择此关'):'通关雾林或灵鹿试炼解锁';choose.onclick=()=>{levelSelection=l.id;renderLevels();};row.append(choose);
 const practice=document.createElement('button');practice.type='button';practice.className='secondary level-preview';practice.dataset.levelPreview=l.id;practice.textContent=l.id==='ravine-2'?'首领演练 · 不计通关':'灵鹿试炼 · 可解锁第二关';practice.onclick=()=>restart({levelId:l.id,mode:'guardian-trial',relicChoice:false});row.append(practice);$('level-list').append(row);}
 $('level-start').disabled=!state.unlocked.includes(levelSelection);$('level-start').textContent='进入'+levelById(levelSelection).title;
}
function openLevels(origin='pause',message=''){if(!ready)return;syncVictory();syncWeaponLoot(true);levelReturn=origin;levelSelection=levelId;paused=true;joyEnd();keys.clear();$('pause-panel').hidden=true;$('result-panel').hidden=true;$('equipment-panel').hidden=true;$('level-panel').hidden=false;$('level-panel').scrollTop=0;renderLevels(message);}
function closeLevels(){$('level-panel').hidden=true;keys.clear();if(levelReturn==='result'){$('result-panel').hidden=false;paused=false;}else if(levelReturn==='entry'){paused=false;}else{$('pause-panel').hidden=false;paused=true;}last=performance.now();}
$('levels-open-pause').onclick=()=>openLevels('pause');$('levels-open-result').onclick=()=>openLevels('result');$('level-close').onclick=closeLevels;$('level-start').onclick=()=>restart({levelId:levelSelection,mode:'story',relicChoice:false});$('next-level').onclick=()=>restart({levelId:'ravine-2',mode:'story',relicChoice:false});for(const b of document.querySelectorAll('.return-first'))b.onclick=()=>restart({levelId:'forest-1',mode:'story',relicChoice:false});
const choiceArt={
 wind:{label:'剑势 · 本局唯一',color:'#a17e3c',path:'M10 28 29 5l4 1-1 5-18 21Zm-4-4 12 10m-7-5-7 8M23 23c14-7 17 6 6 10m-5-3 5 3-1-5'},
 frost:{label:'寒霜 · 本局唯一',color:'#4e9291',path:'M18 3v30M5 10l26 16M5 26 31 10M12 6l6 6 6-6M12 30l6-6 6 6'},
 wood:{label:'护元 · 本局唯一',color:'#6b8750',path:'M18 3 31 8v11c0 8-13 14-13 14S5 27 5 19V8Zm0 22V11m0 9C8 21 9 12 10 11c6 0 8 5 8 9Zm0-4c0-6 5-8 8-8 0 5-3 8-8 8'},
 power:{label:'剑意',color:'#977339',path:'m12 27 16-23 5 1-1 5-18 19Zm-3-4 10 9m-5-4-7 7m11-11 11 7'},
 quick:{label:'迅捷',color:'#527f80',path:'m19 7 9-3-8 12h9L15 33l4-13h-9ZM8 10H4m7 6H5m2 7H3'},
 guard:{label:'护体',color:'#70805c',path:'M18 4 30 9v10c0 8-12 14-12 14S6 27 6 19V9Zm-5 14 4 4 8-10'},
 renew:{label:'生息',color:'#5f896d',path:'M18 32V13m0 10C7 24 4 16 6 8c9 0 13 6 12 15Zm0-7C18 8 24 4 31 6c1 8-5 13-13 10Z'},
 vitality:{label:'根骨',color:'#9b7854',path:'M18 32S4 24 4 14c0-9 11-10 14-3 3-7 14-6 14 3 0 10-14 18-14 18Zm-5-14h10m-5-5v10'},
 flow:{label:'灵行',color:'#4f8177',path:'M5 13h17c9 0 9-10 2-10-4 0-5 4-3 6M3 19h25c9 0 9 13 0 13-5 0-6-5-3-7M8 25h9'}
};
function choiceIcon(art){const icon=document.createElement('span');icon.className='choice-icon';icon.setAttribute('aria-hidden','true');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');svg.setAttribute('viewBox','0 0 36 36');path.setAttribute('d',art.path);svg.append(path);icon.append(svg);return icon;}
function presentChoices(){
 const key=JSON.stringify(run.levelChoices);if(key===choiceKey)return;choiceKey=key;
 const isRelic=run.levelChoices.some(c=>c.category==='relic');$('choice-panel').classList.toggle('relic-choice',isRelic);$('choice-title').textContent=run.upgradeTitle||'林间赐福';$('choice-source').textContent=isRelic?(run.upgradeSource==='relic-trial'?'遗物试炼 · 固定七阶':'精英宝箱 · 遗物馈赠'):'修行精进';$('choice-caption').textContent=isRelic?'三件遗物择一，本局生效':'查看数值变化，择一精进';$('choice-foot').textContent=isRelic?'不占普通修行次数 · 重新开始后重选':'轻触一项，即刻生效';$('choices').replaceChildren();
 for(const item of run.levelChoices||[]){
  const art=choiceArt[item.id]||choiceArt.power,button=document.createElement('button');button.className='choice';button.type='button';button.style.setProperty('--choice-accent',art.color);button.setAttribute('aria-label',item.title+'，'+item.description);
  const label=document.createElement('span');label.className='choice-copy';const category=document.createElement('span');category.className='choice-category';category.textContent=item.category==='relic'?art.label:`${art.label} · 已修${item.count||0}重${item.maxRank?' / '+item.maxRank+'重':''}`;
  const title=document.createElement('b'),desc=document.createElement('small');title.textContent=item.title;
  for(const part of item.description.split(/(\d+(?:\.\d+)?%?)/g)){if(/^\d/.test(part)){const value=document.createElement('strong');value.textContent=part;desc.append(value);}else desc.append(document.createTextNode(part));}
  label.append(category,title,desc);const mark=document.createElement('span');mark.className='choose-mark';mark.setAttribute('aria-hidden','true');mark.textContent='›';button.append(choiceIcon(art),label,mark);
  let choiceActivated=false;button.onclick=()=>{if(choiceActivated)return;unlockAudio();if(!run.choose(item.id))return;choiceActivated=true;telemetry.inputEvents++;choiceKey='';$('choice-panel').hidden=true;sound('upgrade');notice((item.category==='relic'?'已得遗物 · ':'修为精进 · ')+item.title,1500)};$('choices').append(button);
 }
}
function renderBuild(target,build){
 target.replaceChildren();const sword=document.createElement('p');sword.className='build-weapon';sword.textContent='本局装备 · '+run.weapon.title+' / '+run.armor.title+' · 总减伤 '+run.stats.armor;target.append(sword);const supplies=document.createElement('p');supplies.className='build-weapon';supplies.textContent='回春露 '+run.consumables.potionCount+'/'+run.consumables.potionMax+' · 本局已用 '+run.consumables.potionsUsed+'瓶';target.append(supplies);const heading=document.createElement('h3');heading.textContent='本局修行';target.append(heading);
 const relic=document.createElement('p');relic.className='build-relic';relic.textContent=build.activeRelic?build.activeRelic.title+' · '+build.activeRelic.description:'尚未获得遗物 · 击败精英后开启宝箱';target.append(relic);
 const chips=document.createElement('div');chips.className='build-chips';let count=0;
 for(const [id,n]of Object.entries(build.upgradeCounts)){if(!n)continue;count+=n;const chip=document.createElement('span');chip.textContent=({power:'锋芒',quick:'疾刃',guard:'护身',renew:'生息',vitality:'壮心',flow:'轻步'})[id]+' '+n+'重';chips.append(chip);}
 if(!count){const empty=document.createElement('span');empty.textContent='尚未选择普通修行';chips.append(empty);}target.append(chips);
 if(build.activeRelic){const p=document.createElement('small'),c=build.counters;const id=build.activeRelic.id;p.textContent=id==='wind'?`本局强化 ${c.windProcs}剑`:id==='frost'?`累计回霜 ${c.frostSecondsSaved.toFixed(2)}秒`:`累计吸收 ${c.shieldAbsorbed}点伤害`;target.append(p);}
}
function updateRelicHUD(){const b=run._buildSnapshot(),r=b.activeRelic;$('relic-state').hidden=!r;if(!r)return;$('relic-state').dataset.relic=r.id;const c=b.counters;const text=r.id==='wind'?(c.windStrikes===2?'下剑强化':`蓄势 ${c.windStrikes}/3`):r.id==='frost'?`累计回霜 ${c.frostSecondsSaved.toFixed(1)}秒`:`护盾 ${b.shield.current} · ${Math.ceil(b.cooldown.shield)}秒`;$('relic-state').textContent=r.title+' · '+text;}
function updatePotionHUD(){const c=run.consumables;$('potion-count').textContent=c.potionCount;$('potion-cd').textContent=c.potionCooldown>1e-9?Math.ceil(c.potionCooldown):'';$('potion').dataset.available=String(c.potionCount>0&&c.potionCooldown<=1e-9);$('potion').setAttribute('aria-label',`使用回春露，剩余${c.potionCount}瓶，最多恢复${c.potionHeal}生命${c.potionCooldown>0?'，回气中':''}`);}
function updateUI(){if(!run)return;updateRelicHUD();updatePotionHUD();const p=run.player;$('level').textContent=`${p.level}阶`;$('clock').textContent=String(Math.floor(run.time/60)).padStart(2,'0')+':'+String(Math.floor(run.time%60)).padStart(2,'0');$('kills').textContent='斩妖 '+run.kills;$('hp-fill').style.width=(p.hp/p.maxHp*100)+'%';$('hp-text').textContent=Math.ceil(p.hp)+' / '+p.maxHp;$('xp-fill').style.width=(p.xp/p.nextXp*100)+'%';const cd=run.pulseCooldown??p.pulseCooldown??0;$('pulse-cd').textContent=cd>.1?Math.ceil(cd):'';$('pulse').classList.toggle('casting',run.effects.some(e=>e.type==='pulse'&&e.t<e.duration));$('pulse').classList.toggle('available',cd<=.1);$('attack').classList.toggle('casting',p.attackT>=.15&&p.attackT<.34);$('hint').style.opacity=run.time>8||Math.abs(input.x)+Math.abs(input.y)>.1?0:1;
const boss=majorEnemy(),chapter=run.chapter;
$('boss').hidden=!boss;$('boss-fill').style.width=boss?Math.max(0,boss.hp/boss.maxHp*100)+'%':'100%';
if(boss){$('boss-name').textContent=boss.name||'古木灵鹿';const state=ravineRenderer.hud(boss)||guardianRenderer.hud(boss);$('boss-role').textContent=boss.elite?'林间精英 · 留意蓄力':state.label;$('boss').dataset.phase=state?.phase||'elite';$('boss').classList.toggle('elite',!!boss.elite);}
if(chapter){$('stage-label').textContent=guardianTrial?(run.practice?'山涧演练 · 不计通关':'灵鹿试炼 · 固定修行'):['壹','贰','叁','肆','伍'][chapter.stageIndex]+' · '+chapter.stageTitle;$('stage-count').textContent=guardianTrial?'1 / 1':(chapter.stageIndex+1)+' / '+chapter.totalStages;$('objective-text').textContent=chapter.objective;$('stage-fill').style.width=(Math.min(1,Math.max(0,chapter.stageProgress))*100)+'%';}
$('objective').hidden=!!boss;$('objective').style.opacity=.88;
if(p.hp<previousHp){$('hud').classList.remove('hit-flash');void $('hud').offsetWidth;$('hud').classList.add('hit-flash');sound('hit')}previousHp=p.hp;
if(run.phase==='upgrade'){joyEnd();keys.clear();presentChoices();$('choice-panel').hidden=false;}else $('choice-panel').hidden=true;
if((run.phase==='won'||run.phase==='lost')&&shownPhase!==run.phase){syncWeaponLoot(true);syncVictory();renderLoot();renderBuild($('result-build'),run.result?.build||run._buildSnapshot());resultInputReadyAt=performance.now()+350;$('result-panel').hidden=false;
 const won=run.phase==='won';$('result-title').textContent=run.practice?(won?'演练完成':'再试一次'):guardianTrial?(won?'灵鹿试炼通过':'再试一次'):won?(levelId==='ravine-2'?'山涧澄明':'林海复明'):'且待重来';
 $('result-copy').textContent=run.practice?'本次为首领演练，不记录完整通关，也不发放流泉轻甲。':won?(levelId==='forest-1'?(guardianTrial?'灵鹿试炼通过，第二关已解锁。完整雾林仍可继续挑战。':'雾林初试通关，第二关山涧试炼已解锁。'):'山涧试炼通关，流泉轻甲已收入装备库。'):`止步于${run.chapter?.stageTitle||'林间'}，整备后再试。`;
 $('next-level').hidden=!(won&&levelId==='forest-1'&&progressStore.snapshot().unlocked.includes('ravine-2'));$('return-first').hidden=levelId!=='ravine-2';
 $('result-stats').innerHTML=`<div><span>${run.kills}</span><small>斩妖</small></div><div><span>${p.level}</span><small>修为</small></div><div><span>${Math.floor(run.time/60)}分${String(Math.floor(run.time%60)).padStart(2,'0')}秒</span><small>历练</small></div>`;}
$('result-panel').classList.toggle('input-settling',performance.now()<resultInputReadyAt);shownPhase=run.phase;if(run.notice&&run.notice.text!==previousNotice){previousNotice=run.notice.text;notice(run.notice.text,2400);}if(performance.now()>noticeUntil)$('notice').classList.remove('show');}

function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
const shadowStamp=document.createElement('canvas');shadowStamp.width=shadowStamp.height=64;{const g=shadowStamp.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(13,32,23,1)');r.addColorStop(.5,'rgba(13,32,23,.7)');r.addColorStop(1,'rgba(13,32,23,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}
function softShadow(x,y,rx,ry,alpha=.25){ctx.save();ctx.globalAlpha*=alpha;ctx.drawImage(shadowStamp,x+rx*.26-rx,y+ry*.3-ry,rx*2,ry*2);ctx.restore();}
function visible(x,y,margin=400){const [sx,sy]=project(x,y);return sx>-margin&&sx<vw+margin&&sy>-100&&sy<vh+margin;}
function sprite(a,f,x,y,s,alpha=1,flip=false,rotate=0){if(!f)return;const [rx,ry,rw,rh]=f.rect,[ax,ay]=f.anchor;ctx.save();ctx.translate(x,y);if(rotate)ctx.rotate(rotate);if(flip)ctx.scale(-1,1);ctx.globalAlpha*=alpha;const key=f.rect.join(',')+'|'+s.toFixed(5)+'|'+dpr+'|'+zoom.toFixed(4);a.cache ||= new Map();let cached=a.cache.get(key);if(!cached){cached=document.createElement('canvas');cached.width=Math.max(1,Math.round(rw*s*dpr*zoom));cached.height=Math.max(1,Math.round(rh*s*dpr*zoom));const g=cached.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(a.image,rx,ry,rw,rh,0,0,cached.width,cached.height);a.cache.set(key,cached);if(a.cache.size>120)a.cache.delete(a.cache.keys().next().value);}ctx.drawImage(cached,-ax*s,-ay*s,rw*s,rh*s);ctx.restore();}
function facing(x,y){return Math.abs(x)>Math.abs(y)?x>0?'right':'left':y>0?'front':'back';}
function drawPlayer(reveal=0){
 const p=run.player;ctx.save();
 const inv=p.hurtT>0&&p.invuln>0&&Math.floor(run.time*18)%2===0;ctx.globalAlpha=(inv?.55:1)*(reveal||1);
 if(!reveal){ellipse(p.x,p.y+1,17,6,'rgba(206,228,169,.13)');ctx.strokeStyle='rgba(224,232,178,.34)';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(p.x,p.y+1,17,6,0,Math.PI*.2,Math.PI*1.2);ctx.stroke();}
 const shieldBuild=!reveal?run._buildSnapshot():null;
 if(!reveal)relicRenderer.drawPlayerShield(ctx,p,shieldBuild,run.time,{front:false});
 const pose=combatRenderer.heroPose(p,atlas,run.time,{track:!reveal});
 for(const l of pose.layers){if(!weaponRenderer.drawLayer(ctx,l,p.x,p.y,run.weaponId,{track:!reveal,bodyOverlay:(g,layer)=>gearRenderer.drawArmorLocal(g,layer,run.armorId,{track:!reveal,footX:p.x,footY:p.y})}))sprite(l.a,l.f,p.x+l.x,p.y+l.y,l.s,l.alpha,false,l.rotate);if(!reveal&&l.alpha>.01)telemetry.heroFrames[l.name]=(telemetry.heroFrames[l.name]||0)+1;}
 if(!reveal)relicRenderer.drawPlayerShield(ctx,p,shieldBuild,run.time,{front:true});
 ctx.restore();
}
function markHeroOcclusion(f,x,y,s){
 const p=run.player,b=f.alphaBounds||[0,0,f.rect[2],f.rect[3]],left=x-f.anchor[0]*s+b[0]*s,top=y-f.anchor[1]*s+b[1]*s,right=left+b[2]*s;
 if(p.y<y&&p.y>top&&p.x+12>left&&p.x-12<right)heroBlocked=true;
}

function enemyFrame(e){const type=e.type==='stag'?'boss':e.type,a=atlas.enemies;const active=e.mode==='windup'||e.mode==='attack'||Math.floor(run.time*5+e.id)%2===1;return a.frames.get(type+'-'+(active?'attack':'idle'))||a.frames.get(type+'-walk')||a.frames.get(type+'-idle')||a.frames.values().next().value;}
function drawEnemy(e){
 if(e.hp<=0)return;if(ravineRenderer.drawEnemy(ctx,e,run.time,{markOcclusion:markHeroOcclusion}))return;
 const pose=combatRenderer.enemyPose(e,run.time),bossPose=guardianRenderer.bossPose(e,run.time),f=(bossPose?.frameKey&&atlas.enemies.frames.get(bossPose.frameKey))||(pose.frameKey&&atlas.enemies.frames.get(pose.frameKey))||enemyFrame(e),species=atlas.enemies.meta.species[e.type==='stag'?'boss':e.type],size=e.scale||1,h=species.recommendedVisibleHeightCSS*size,s=species.recommendedCellDrawHeightCSS*size/f.rect[3];
 const fly=bossPose?bossPose.offsetY:e.type==='moth'?Math.sin(run.time*7+e.id)*3-9:Math.sin(run.time*9+e.id)*.7,spawnAlpha=Math.min(1,1-(e.spawnT||0)/.65),flip=bossPose?bossPose.flip:(e.dirX||0)>0;
 if(e.elite||e.type==='stag')markHeroOcclusion(f,e.x,e.y,s);
 ctx.save();ctx.translate(e.x,e.y);ctx.rotate(pose.rotate+(bossPose?.rotate||0));ctx.scale(pose.scaleX*(bossPose?.scaleX||1),pose.scaleY*(bossPose?.scaleY||1));
 sprite(atlas.enemies,f,0,fly,s,spawnAlpha,flip);
 combatRenderer.drawHitFlash(ctx,{a:atlas.enemies,f,x:0,y:fly,s,flip,alpha:spawnAlpha*pose.flashAlpha,source:pose.source});ctx.restore();
 if(e.elite){ctx.save();ctx.translate(e.x,e.y-h-12);ctx.fillStyle='#ddc079';ctx.strokeStyle='#f6e6b4';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4,0);ctx.lineTo(0,7);ctx.lineTo(-4,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#d2b778bb';ctx.beginPath();ctx.moveTo(-7,4);ctx.quadraticCurveTo(-13,1,-12,-4);ctx.moveTo(7,4);ctx.quadraticCurveTo(13,1,12,-4);ctx.stroke();ctx.restore();}
 if(e.hp<e.maxHp&&e.type!=='stag'&&!e.elite){ctx.fillStyle='#1a3024cc';ctx.fillRect(e.x-13,e.y-h-6,26,3);ctx.fillStyle=e.type==='moth'?'#9ab6c5':'#c7b378';ctx.fillRect(e.x-12,e.y-h-5,24*e.hp/e.maxHp,1.5);}
}
function drawProp(p,dt){const f=atlas.props.frames.get(p.type);if(!f)return;const ab=f.alphaBounds,s=p.h/(ab?.[3]||f.rect[3]*.8);markHeroOcclusion(f,p.x,p.y,s);if(f.layers?.length){const hero=run.player;const [rx,ry,rw,rh]=f.rect;const left=p.x-f.anchor[0]*s,right=left+rw*s,top=p.y-f.anchor[1]*s;const overlaps=hero.y<p.y+8&&hero.y>top&&hero.x>left+20&&hero.x<right-20&&hero.y-25<p.y-40;const target=overlaps?.36:1;p.fade+=(target-p.fade)*Math.min(1,dt*9);if(overlaps)telemetry.occlusionFrames++;for(const l of f.layers){const lf=normalizeFrame(l,l.name);sprite(atlas.props,lf,p.x,p.y,s,l.fadeEligible?p.fade:1);}}else{
 // Keep the actor readable behind solid scenery as well as layered crowns.
 const hero=run.player,left=p.x-f.anchor[0]*s+(ab?.[0]||0)*s,top=p.y-f.anchor[1]*s+(ab?.[1]||0)*s,right=left+(ab?.[2]||f.rect[2])*s;
 const overlaps=p.r>0&&hero.y<p.y+2&&hero.y>top&&hero.x+11>left&&hero.x-11<right;
 const target=overlaps?.4:1;p.fade+=(target-p.fade)*Math.min(1,dt*9);if(overlaps)telemetry.solidOcclusionFrames++;
 sprite(atlas.props,f,p.x,p.y,s,p.fade);
}}
function drawDrop(d){if(d.type==='potion'){gearRenderer.drawDrop(ctx,d,run.time);return;}const t=run.time,id=d.id||0;const pulse=.7+.3*Math.sin(t*3+id),y=d.y+Math.sin(t*3+id)*1.8;softShadow(d.x,d.y+2,6,2,.16);if(d.type==='chest'){ctx.save();ctx.translate(d.x,y);ctx.fillStyle='#755b35';ctx.strokeStyle='#bda068';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(-12,-16,24,17,3);ctx.fill();ctx.stroke();const wood=ctx.createLinearGradient(0,-23,0,-13);wood.addColorStop(0,'#b7a76b');wood.addColorStop(.55,'#80673e');wood.addColorStop(1,'#6a5031');ctx.fillStyle=wood;ctx.beginPath();ctx.moveTo(-12,-14);ctx.bezierCurveTo(-14,-28,14,-28,12,-14);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#d2b66e';ctx.fillRect(-8,-22,2,21);ctx.fillRect(6,-22,2,21);ctx.fillRect(-2,-13,4,7);ctx.fillStyle='#eff0bf';ctx.fillRect(-.5,-11,1,2);ctx.restore();return;}if(d.type==='health'){ctx.strokeStyle='#e8d8b1';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(d.x-3,y-7);ctx.lineTo(d.x+3,y-7);ctx.moveTo(d.x,y-10);ctx.lineTo(d.x,y-4);ctx.stroke();return;}const g=ctx.createRadialGradient(d.x,y-4,1,d.x,y-4,11);g.addColorStop(0,'rgba(191,236,186,.23)');g.addColorStop(1,'rgba(167,228,184,0)');ctx.fillStyle=g;ctx.fillRect(d.x-11,y-15,22,22);ctx.fillStyle='#a9dcb3';ctx.strokeStyle='#e1edbd';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(d.x,y-10);ctx.lineTo(d.x+3.5,y-5);ctx.lineTo(d.x,y);ctx.lineTo(d.x-3,y-5);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=`rgba(255,248,203,${pulse})`;ctx.fillRect(d.x-1,y-8,1,4);}
function drawEffect(e,front){if(e.type==='weapon-loot'){
 if(front){const k=Math.min(1,(e.t||0)/e.duration);ctx.save();ctx.translate(e.x,e.y-35-28*k);ctx.globalAlpha=1-k;(e.category==='armor'?gearRenderer:weaponRenderer).drawIcon(ctx,e.itemId||e.weaponId,{x:-17,y:-17,size:34});ctx.font='12px "Forest UI Serif",serif';ctx.textAlign='center';ctx.fillStyle='#f1dfb1';ctx.strokeStyle='#233b2d';ctx.lineWidth=2;ctx.strokeText(equipmentItem(e.itemId||e.weaponId).title,0,28);ctx.fillText(equipmentItem(e.itemId||e.weaponId).title,0,28);ctx.restore();}return;}
if(ravineRenderer.drawEffect(ctx,e,{front,time:run.time,player:run.player}))return;
if(gearRenderer.drawEffect(ctx,e,{front,time:run.time,player:run.player}))return;
if(relicRenderer.drawEffect(ctx,e,{front,time:run.time,player:run.player,shieldCurrent:run.relicState.shield}))return;if(guardianRenderer.drawEffect(ctx,e,{front,time:run.time}))return;const t=e.t||0,d=e.duration||.6,k=Math.min(1,t/d),a=1-k;
 if(!e.elite&&skillVFX.draw(ctx,e,{front,player:run.player,time:run.time})){
  if(front&&!e.sounded&&e.type!=='slash'&&e.source!=='melee'){sound(e.type==='pulse'?'pulse':'hit');e.sounded=true;}
  return;
 }
 ctx.save();
 if(e.type==='warning'&&!front){const r=e.r||100;ctx.fillStyle=`rgba(${e.elite?'178,125,49':'158,69,48'},${.07+k*.12})`;ctx.strokeStyle=`rgba(${e.elite?'229,176,83':'195,93,66'},${.4+k*.4})`;ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(e.x,e.y,r,r,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([5,5]);ctx.beginPath();ctx.ellipse(e.x,e.y,r*(.15+.85*k),r*(.15+.85*k),0,0,Math.PI*2);ctx.stroke();}
 if(e.type==='impact'&&(e.boss||e.elite)&&front){ctx.strokeStyle=`rgba(221,170,98,${a*.65})`;ctx.lineWidth=3*a;ctx.beginPath();ctx.ellipse(e.x,e.y,(e.r||155)*(.6+k*.4),(e.r||155)*(.6+k*.4),0,0,Math.PI*2);ctx.stroke();}
 if(e.type==='impact'&&front){ctx.translate(e.x,e.y-20);ctx.strokeStyle=`rgba(248,235,174,${a})`;ctx.lineWidth=1.5;for(let i=0;i<5;i++){const ang=i*1.256+e.x*.1,r=5+13*k;ctx.beginPath();ctx.moveTo(Math.cos(ang)*r*.3,Math.sin(ang)*r*.3);ctx.lineTo(Math.cos(ang)*r,Math.sin(ang)*r);ctx.stroke()}if(!e.sounded){sound('hit');e.sounded=true;}}
 if((e.type==='level'||e.type==='heal'||e.type==='chest')&&front){ctx.strokeStyle=`rgba(235,220,157,${a*.65})`;ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(e.x,e.y-5,24+35*k,8+12*k,0,0,Math.PI*2);ctx.stroke();}
 ctx.restore();}
function drawDeath(e){
 if(ravineRenderer.drawDeath(ctx,e,run.time))return;
 if(e.enemyType==='stag')return;
 const key=e.enemyType,f=atlas.enemies.frames.get(key+'-idle'),spec=atlas.enemies.meta.species[key];if(!f||!spec)return;
 combatRenderer.drawDeath(ctx,{event:e,atlas:atlas.enemies,frame:f,scale:spec.recommendedCellDrawHeightCSS*(e.scale||1)/f.rect[3],flip:(e.facingX||0)>0});
}
function drawNumbers(){for(const n of run.numbers){const a=1-(n.t||0)/(n.duration||.7);ctx.save();ctx.globalAlpha=Math.max(0,a);ctx.font='600 '+(n.crit?21:17)+'px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.5;ctx.strokeStyle='#30432dcc';const y=n.y-33-(n.t||0)*25;ctx.strokeText(n.text,n.x,y);ctx.fillStyle=n.color||'#f6e6b7';ctx.fillText(n.text,n.x,y);ctx.restore();}}
function drawMajorGuide(){
 const foe=majorEnemy();if(!foe)return;
 const [x,y]=project(foe.x,foe.y),top=vh<550?88:138,bottom=vh-(vh<550?92:177);
 if(x>24&&x<vw-24&&y>top&&y<bottom)return;
 const px=Math.max(25,Math.min(vw-25,x)),py=Math.max(top,Math.min(bottom,y)),[hx,hy]=project(run.player.x,run.player.y),angle=Math.atan2(y-hy,x-hx);
 ctx.save();ctx.translate(px,py);ctx.fillStyle='#102d23dd';ctx.strokeStyle=foe.elite?'#d6b575':'#d0bf92';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.save();ctx.rotate(angle);ctx.fillStyle='#ebd7a2';ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-4,-4);ctx.lineTo(-2,0);ctx.lineTo(-4,4);ctx.closePath();ctx.fill();ctx.restore();ctx.font='9px "Forest UI Sans",sans-serif';ctx.textAlign='center';ctx.textBaseline='top';ctx.lineWidth=3;ctx.strokeStyle='#102c24';const label=foe.elite?'精英':foe.variant==='ravine-ogre'?'河妖':'灵鹿';ctx.strokeText(label,0,17);ctx.fillStyle='#e0d9b3';ctx.fillText(label,0,17);ctx.restore();
}

function draw(now,dt){heroBlocked=false;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#314b34';ctx.fillRect(0,0,vw,vh);ctx.save();ctx.translate(vw/2-camera.x*zoom,vh*.53-camera.y*zoom);ctx.scale(zoom,zoom);if(levelId==='ravine-2')ravineScene.drawGround(ctx,run.time);else ctx.drawImage(ground,0,0,W,W);
 for(const p of props)if(visible(p.x,p.y)){const tree=p.type==='pine'||p.type==='broadleaf';if(tree)softShadow(p.x+18,p.y+5,70,19,.13);else if(p.r)softShadow(p.x,p.y+3,28,9,.16);}
 for(const e of run.enemies)if(e.hp>0&&visible(e.x,e.y,100))softShadow(e.x,e.y,e.type==='stag'?43:e.elite?23:e.type==='moth'?13:16,e.type==='stag'?12:e.elite?8:5,e.type==='moth'?.16:.23);
 softShadow(run.player.x,run.player.y,16,5,.28);
 relicRenderer.drawPlayerFloor(ctx,run.player,run._buildSnapshot(),run.time);
 for(const e of run.enemies)if(e.type==='stag'&&e.hp>0){if(!ravineRenderer.drawBossFloor(ctx,e,run.time))guardianRenderer.drawBossFloor(ctx,e,run.time);}
 for(const e of run.effects)drawEffect(e,false);
 for(const d of run.drops)if(visible(d.x,d.y,20))drawDrop(d);
 const terrainObjects=levelId==='ravine-2'?ravineScene.objects().map(o=>({y:o.y,type:'terrain',o})):[];
 const objects=props.filter(p=>visible(p.x,p.y)).map(p=>({y:p.y,type:'prop',o:p})).concat(run.enemies.filter(e=>e.hp>0&&visible(e.x,e.y,100)).map(e=>({y:e.y,type:'enemy',o:e})),run.effects.filter(e=>e.type==='death').map(e=>({y:e.y,type:'death',o:e})),[{y:run.player.y,type:'hero'}],terrainObjects).sort((a,b)=>a.y-b.y);
 for(const o of objects){if(o.type==='hero')drawPlayer();else if(o.type==='prop')drawProp(o.o,dt);else if(o.type==='terrain')ravineScene.drawObject(ctx,o.o,run.time);else if(o.type==='death')drawDeath(o.o);else drawEnemy(o.o);}
 // A restrained see-through pass keeps the same real pose visible through
 // overlapping trunks/stone/enemy silhouettes; no camera or collision changes.
 heroReveal=heroBlocked?.74:heroReveal*Math.exp(-dt*14);
 if(heroReveal>.02){drawPlayer(heroReveal);telemetry.heroRevealFrames++;}
 for(const e of run.enemies)if(e.type==='stag'&&e.hp>0){if(!ravineRenderer.drawBossFront(ctx,e,run.time))guardianRenderer.drawBossFront(ctx,e,run.time);}
 for(const shot of run.projectiles)if(visible(shot.x,shot.y,30)){if(!ravineRenderer.drawProjectile(ctx,shot,run.time)){ellipse(shot.x,shot.y,Math.max(2,shot.r||3),Math.max(2,shot.r||3),'#d8c88c');}}
 for(const e of run.effects)drawEffect(e,true);
 // The guardian's red boundary remains readable over the hero's wide frost burst.
 for(const e of run.effects)if(ravineRenderer.drawWarningEdge(ctx,e)||guardianRenderer.drawWarningEdge(ctx,e))continue;else if(e.type==='warning'){ctx.save();ctx.strokeStyle=e.elite?'rgba(255,206,119,.95)':'rgba(255,146,107,.92)';ctx.lineWidth=1.7;ctx.setLineDash([7,4]);ctx.beginPath();ctx.arc(e.x,e.y,e.r||155,0,Math.PI*2);ctx.stroke();ctx.restore();}
 drawNumbers();ctx.restore();
 // A quiet edge grade keeps native phone-sized actors ahead of the scenery.
 const g=ctx.createRadialGradient(vw*.5,vh*.5,Math.min(vw,vh)*.3,vw*.5,vh*.5,Math.max(vw,vh)*.65);g.addColorStop(0,'rgba(6,32,25,0)');g.addColorStop(1,'rgba(6,32,25,.17)');ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh);drawMajorGuide();
}
function loop(now){requestAnimationFrame(loop);if(!ready||document.hidden){last=now;return;}const dt=Math.min(.15,Math.max(0,(now-last)/1000));last=now;try{if(!paused){const x=input.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),y=input.y+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);run.step(dt,{x,y});}syncWeaponLoot();syncVictory();const p=run.player;camera.x+=(p.x-camera.x)*(1-Math.exp(-dt*6));camera.y+=(p.y-camera.y)*(1-Math.exp(-dt*6));const halfX=vw/zoom/2,topY=vh*.53/zoom,bottomY=vh*.47/zoom;camera.x=halfX<W/2?Math.max(halfX,Math.min(W-halfX,camera.x)):W/2;camera.y=topY+bottomY<W?Math.max(topY,Math.min(W-bottomY,camera.y)):W/2;consumeCombatAudio();draw(now,dt);if(frame++%4===0)updateUI();telemetry.frames.push({time:performance.timeOrigin+now,runTime:run.time,enemies:run.enemies.length,phase:run.phase});if(telemetry.frames.length>18000)telemetry.frames.shift();}catch(e){fail(e.message)}}
window.__FOREST={snapshot:()=>({version:VERSION,ready,paused,runId,menusReady:!['won','lost'].includes(run?.phase)||(performance.now()>=resultInputReadyAt&&!$('result-panel').classList.contains('input-settling')),equipment:equipmentStore.snapshot(),progress:progressStore.snapshot(),ravineVisual:ravineRenderer.snapshot(),sceneVisual:ravineScene.snapshot(),weaponVisual:weaponRenderer.snapshot(),gearVisual:gearRenderer.snapshot(),viewport:[vw,vh],DPR:dpr,zoom,joystick:joystick.snapshot(),vfx:skillVFX.snapshot(),combat:combatRenderer.snapshot(),combatAudio:combatAudio.snapshot(),guardian:guardianRenderer.snapshot(),guardianAudio:guardianAudio.snapshot(),ogreAudio:ogreAudio.snapshot(),relicFX:relicRenderer.snapshot(),camera:{...camera},...run?.snapshot(),telemetry:{...telemetry,frames:undefined}}),project,unproject,audioStream:captureAudioStream,get audioContext(){return audio},get audioCaptureNode(){return audioTap},audioState:()=>({enabled:audioEnabled,state:audio?.state||'locked',currentTime:audio?.currentTime||0,sampleRate:audio?.sampleRate||0,captureReady:!!audioTap,combat:combatAudio.snapshot(),guardian:guardianAudio.snapshot(),ogre:ogreAudio.snapshot()}),frames:()=>telemetry.frames.slice(),get simulation(){return run},get props(){return props},terrainLegal:(x,y,r)=>levelId!=='ravine-2'||terrainLegal(x,y,r),routeDirection:routeTo,route:routeTo,pause:()=>{paused=true},resume:()=>{paused=false;last=performance.now()}};
boot();
