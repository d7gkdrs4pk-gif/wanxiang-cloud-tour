import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

const ROOT='/workspace/wanxiang-cloud-tour/forest-sample';
const OUT=process.env.LEVEL_SIM_OUT||'/workspace/qa-forest/relic-f2-7/story-regressions.json';
const main=fs.readFileSync(ROOT+'/main.js','utf8');
const {ForestRun}=await import(pathToFileURL(ROOT+'/simulation.js'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const expression=main.slice(main.indexOf('const props=')+12,main.indexOf(';\n\nfunction resize'));
const props=vm.runInNewContext(expression);
const extra=main.match(/\.concat\((\[\{x:1480[\s\S]*?\}\])\)/);
assert(extra,'Use actual extra obstacle from production restart');
const obstacles=JSON.parse(JSON.stringify(props.filter(p=>p.r).map(p=>({x:p.x,y:p.y,r:p.r})).concat(vm.runInNewContext(extra[1]))));
const fresh=seed=>{const g=new ForestRun(seed===undefined?{}:{seed});g.setObstacles(obstacles);return g;};
const checks=[],began=performance.now();
const report={scope:'F2.7 complete story regressions, using wind/frost/wood relics in three normal-API runs and the existing two guardian tells. CPU simulation tests. Complete runs use only constructor/setObstacles/step/attack/pulse/choose and read state. Exact boundary fixtures are labelled separately.',physicalIPhone:false,source:{simulationSHA256:sha(fs.readFileSync(ROOT+'/simulation.js')),mainSHA256:sha(main)},obstacles,checks};
function capture(name,fn){const start=performance.now();try{const detail=fn();checks.push({name,passed:true,wallMs:performance.now()-start,...detail});}catch(e){checks.push({name,passed:false,wallMs:performance.now()-start,error:e.stack});}}

function select(g,preference){
 if(g.levelChoices.some(c=>c.category==='relic'))return g.levelChoices.find(c=>c.id===({36:'frost',531:'wood'}[g.seed]||'wind'));
 const p=g.player,order=preference||(p.hp<p.maxHp*.6?['renew','vitality','guard','power','quick','flow']:['power','quick','renew','guard','flow','vitality']);
 return order.map(id=>g.levelChoices.find(c=>c.id===id)).find(Boolean)||g.levelChoices[0];
}
function steer(g,v,ctx){
 const mag=Math.min(1,Math.hypot(v.x,v.y));if(mag<.001)return{x:0,y:0};
 const p=g.player,n=Math.hypot(v.x,v.y),x=v.x/n,y=v.y/n,side=ctx.side||1;
 const legal=(px,py)=>px>=p.r+8&&py>=p.r+8&&px<=g.width-p.r-8&&py<=g.height-p.r-8&&!obstacles.some(o=>Math.hypot(px-o.x,py-o.y)<p.r+o.r+.1);
 for(const a of [0,.35*side,-.35*side,.7*side,-.7*side,1.1*side,-1.1*side,1.57*side,-1.57*side,2.2*side,-2.2*side,Math.PI]){
  const dx=x*Math.cos(a)-y*Math.sin(a),dy=x*Math.sin(a)+y*Math.cos(a);
  if([5,10,15,20,25,30].every(d=>legal(p.x+dx*d,p.y+dy*d))){if(a)ctx.side=Math.sign(a);return{x:dx*mag,y:dy*mag};}
 }
 return{x:0,y:0};
}
function desired(g){
 const p=g.player,major=g.enemies.find(e=>!e.dead&&(e.elite||e.type==='stag'));
 const capsule=g.effects.find(e=>e.type==='guardian-warning'&&e.shape==='capsule');
 if(capsule){const qx=p.x-capsule.startX,qy=p.y-capsule.startY;const sign=qx*(-capsule.dirY)+qy*capsule.dirX>=0?1:-1;return{x:-capsule.dirY*sign,y:capsule.dirX*sign};}
 const threats=g.effects.filter(e=>(e.type==='warning'||e.type==='guardian-warning')&&Math.hypot(p.x-e.x,p.y-e.y)<e.r+p.r+25);
 if(threats.length){const e=threats.sort((a,b)=>a.duration-a.t-(b.duration-b.t))[0],dx=p.x-e.x,dy=p.y-e.y,n=Math.hypot(dx,dy)||1;return{x:dx/n,y:dy/n};}
 if(major){
  const dx=major.x-p.x,dy=major.y-p.y,n=Math.hypot(dx,dy)||1;
  if(major.mode==='windup')return{x:0,y:0};
  const speed=Math.max(-1,Math.min(1,(n-110)/25));return{x:dx/n*speed,y:dy/n*speed};
 }
 const byDistance=arr=>arr.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
 const health=byDistance(g.drops.filter(d=>d.type==='health'))[0],chest=g.drops.find(d=>d.type==='chest');
 const target=p.hp<p.maxHp*.8&&health?health:chest||byDistance(g.drops.filter(d=>d.type==='xp'))[0]||byDistance(g.enemies.filter(e=>!e.dead))[0];
 if(!target)return{x:0,y:0};
 const dx=target.x-p.x,dy=target.y-p.y,n=Math.hypot(dx,dy)||1;
 const speed='hp'in target?Math.max(-1,Math.min(1,(n-97)/27)):1;
 return{x:dx/n*speed,y:dy/n*speed};
}
function footCheck(g,t){
 const p=g.player;assert([p.x,p.y,p.hp,p.maxHp].every(Number.isFinite));
 assert(Math.min(p.x-p.r,p.y-p.r,g.width-p.x-p.r,g.height-p.y-p.r)>=8-1e-6,'world guard');
 for(const o of obstacles){const clear=Math.hypot(p.x-o.x,p.y-o.y)-p.r-o.r;assert(clear>=-1e-6,'player root collision');t.minRootClearance=Math.min(t.minRootClearance,clear);}
 t.samples++;t.maxEnemies=Math.max(t.maxEnemies,g.enemies.length);assert(g.enemies.length<=28,'bounded active enemies including major');
}
function play(seed,{maxTime=260,stopAtUpgrade=false,idle=false,preference}={}){
 const g=fresh(seed),ctx={},tally={samples:0,minRootClearance:Infinity,maxEnemies:0},log=[],choices=[],stageChanges=[];
 let frames=0,lastStage=null,lastSec=-1,input={x:0,y:0},eliteSpawn=null,eliteDeath=null,bossSpawn=null,eliteSnapshot=null,bossSnapshot=null,earlyUpgradeSnapshot=null,breatherIds=null,breatherCheckedFrames=0;
 while(g.time<maxTime&&g.phase!=='won'&&g.phase!=='lost'&&frames<maxTime*90){
  if(g.phase==='upgrade'){
   if(stopAtUpgrade)return{g};
   const before=g.snapshot(),card=select(g,preference);assert(card);assert.equal(new Set(g.levelChoices.map(c=>c.id)).size,3);
   if(!earlyUpgradeSnapshot)earlyUpgradeSnapshot=before;
   assert(g.choose(card.id));choices.push({time:g.time,id:card.id,source:before.upgradeSource,hpBefore:before.player.hp,hpAfter:g.player.hp});continue;
  }
  const e=g.enemies.find(e=>e.elite&&!e.dead),b=g.enemies.find(e=>e.type==='stag'&&!e.dead);
  if(e&&eliteSpawn===null){eliteSpawn=g.time;eliteSnapshot=g.snapshot();}
  if(g.chapter?.eliteDefeated&&eliteDeath===null){eliteDeath=g.time;breatherIds=new Set(g.enemies.map(e=>e.id));}
  if(eliteDeath!==null&&g.time<eliteDeath+5.85){assert(g.enemies.every(e=>e.elite||e.type==='stag'||breatherIds.has(e.id)),'six-second elite reward breather must not spawn a new normal wave');breatherCheckedFrames++;}
  if(b&&bossSpawn===null){bossSpawn=g.time;bossSnapshot=g.snapshot();}
  if(frames%4===0)input=idle?{x:0,y:0}:steer(g,desired(g),ctx);
  if(!idle){
   const inRange=g.enemies.filter(e=>!e.dead&&Math.hypot(e.x-g.player.x,e.y-g.player.y)<=g.stats.range+e.r+5);
   if(inRange.length)g.attack();
   const near=g.enemies.filter(e=>!e.dead&&Math.hypot(e.x-g.player.x,e.y-g.player.y)<=g.stats.pulseRadius+e.r);
   if(near.length&&(near.length>=2||e||b||g.player.hp<g.player.maxHp*.65))g.pulse();
  }
  g.step(1/60,input);frames++;footCheck(g,tally);
  const chapter=g.chapter;
  if(chapter&&chapter.stageIndex!==lastStage){stageChanges.push({time:g.time,...chapter});lastStage=chapter.stageIndex;}
  const sec=Math.floor(g.time/2);
  if(sec!==lastSec){lastSec=sec;log.push({time:g.time,phase:g.phase,hp:g.player.hp,maxHp:g.player.maxHp,level:g.player.level,kills:g.kills,enemies:g.enemies.length,chapter,major:g.enemies.filter(e=>e.elite||e.type==='stag').map(e=>({id:e.id,type:e.type,elite:e.elite,hp:e.hp,mode:e.mode}))});}
 }
 return{g,seed,frames,choices,stageChanges,eliteSpawn,eliteDeath,bossSpawn,tally,log,eliteSnapshot,bossSnapshot,earlyUpgradeSnapshot,breatherCheckedFrames};
}

const wins=[];
capture('normal inputs complete the ordered first level and real reward loop',()=>{
 for(const seed of [undefined,36,531]){
  const run=play(seed),g=run.g,s=g.snapshot();
  const out={seed:seed??'default',phase:g.phase,time:g.time,hp:g.player.hp,kills:g.kills,level:g.player.level,chestOpened:g.chestOpened,build:g._buildSnapshot(),choices:run.choices,stages:run.stageChanges,eliteSpawn:run.eliteSpawn,eliteDeath:run.eliteDeath,bossSpawn:run.bossSpawn,breatherCheckedFrames:run.breatherCheckedFrames,foot:run.tally,trajectory:run.log};wins.push({...run,result:out});
  assert.equal(g.phase,'won',`seed ${seed} must win via real inputs; actual ${g.phase} at ${g.time}`);
  assert(g.time>=150&&g.time<=230,`whole level target around180s, actual ${g.time}`);
  assert.equal(run.stageChanges.map(c=>c.stageIndex).join(','),'0,1,2,3,4');
  assert(run.eliteSpawn>=65&&run.eliteDeath>run.eliteSpawn&&run.bossSpawn>=150&&run.bossSpawn>run.eliteDeath);
  assert(g.chestOpened,'elite reward actually collected');assert(run.choices.some(c=>c.source==='chest'));
  assert(run.breatherCheckedFrames>=300,'actual elite reward breather sampled through at least five seconds');
  assert(!s.enemies.some(e=>e.type==='stag'&&e.hp>0),'victory requires defeated guardian');
 }
 return{stateCheats:false,runs:wins.map(r=>({...r.result,trajectory:undefined,choices:undefined}))};
});
report.naturalRuns=wins.map(r=>r.result);

capture('same seed and actions are deterministic through the complete level',()=>{
 const a=play(36),b=play(36);assert.deepEqual(a.g.snapshot(),b.g.snapshot());assert.deepEqual(a.stageChanges,b.stageChanges);
 return{seed:36,time:a.g.time,phase:a.g.phase,fullSnapshotSHA256:sha(JSON.stringify(a.g.snapshot()))};
});
capture('upgrade freezes combat, chapter progress, cooldowns and rejects invalid choices',()=>{
 const {g}=play(36,{stopAtUpgrade:true,maxTime:45});assert.equal(g.phase,'upgrade');const before=g.snapshot();g.step(30,{x:1,y:1});assert.deepEqual(g.snapshot(),before);assert.equal(g.attack(),false);assert.equal(g.pulse(),false);assert.equal(g.choose('invalid-card'),false);const c=select(g);assert(g.choose(c.id));assert.equal(g.phase,'play');
 return{time:before.time,offered:before.levelChoices.map(c=>c.id),selected:c.id,wholeSnapshotFrozen:true};
});
capture('natural melee retains windup and only hits after .22s',()=>{
 const g=fresh(36);while(g.time<30&&g.player.attackT<0)g.step(1/120);
 assert(g.player.attackT>=0);const hp=new Map(g.enemies.map(e=>[e.id,e.hp])),kills=g.kills;
 while(g.player.attackT<.219-1e-8)g.step(Math.min(.005,.219-g.player.attackT));
 for(const e of g.enemies)if(hp.has(e.id))assert.equal(e.hp,hp.get(e.id));assert.equal(g.kills,kills);
 const pre=g.player.attackT;g.step(.002);const post=new Map(g.enemies.map(e=>[e.id,e.hp]));assert([...hp].some(([id,n])=>(post.get(id)??0)<n));return{preAttackT:pre,postAttackT:g.player.attackT};
});
capture('manual pulse repeat cannot bypass 8-second cooldown',()=>{
 const g=fresh(36);assert(g.pulse());assert.equal(g.pulse(),false);while(g.time<7.99-1e-8){if(g.phase==='upgrade')g.choose(select(g).id);g.step(Math.min(1/60,7.99-g.time));}assert(g.player.pulseCooldown>0);assert.equal(g.pulse(),false);g.step(.02);assert(g.pulse());return{interval:g.stats.pulseInterval,beforeEightRejected:true};
});

// Boundary-only fixtures isolate a naturally spawned enemy. These changes are
// deliberately excluded from all natural run, timing, victory and loss claims.
function fixture(snapshot,elite,distance){
 assert(snapshot,'natural encounter reached');const g=fresh();for(const [key,val]of Object.entries(snapshot))if(key in g&&typeof g[key]!=='function')try{g[key]=structuredClone(val);}catch{}
 const original=snapshot.enemies.find(e=>elite?e.elite:e.type==='stag');assert(original);
 const e=structuredClone(original);e.x=800;e.y=800;e.mode='chase';e.attackT=0;e.attackCooldown=0;e.spawnT=0;e.hurtT=0;e.dead=false;e.hp=e.maxHp;
 e.nextAttackKind='stomp';g.enemies=[e];g.effects=[];g.numbers=[];g.drops=[];g.phase='play';g.levelChoices=[];g._spawnIn=999;g.obstacles=[];g.player.x=800+distance;g.player.y=800;g.player.hp=g.player.maxHp=100;g.player.invuln=0;g.player.attackT=-1;g.player.attackCooldown=999;g.stats.regen=0;
 return{g,e};
}
capture('elite and guardian ground tells use the same fixed circle for actual damage',()=>{
 const sample=wins.find(r=>r.eliteSnapshot&&r.bossSnapshot);assert(sample);const cases=[];
 for(const [elite,snapshot,duration,radius,damage]of [[true,sample.eliteSnapshot,.82,118,18],[false,sample.bossSnapshot,.9,155,23]]){
  for(const inside of [true,false]){
   const distance=radius+15+(inside?-.001:.001),{g,e}=fixture(snapshot,elite,distance);g.step(.001);assert.equal(e.mode,'windup');const warning=g.effects.find(w=>(w.type==='warning'||w.type==='guardian-warning')&&w.enemyId===e.id);assert(warning);assert.equal(warning.r,radius);assert(Math.abs(warning.duration-duration)<1e-9);const center={x:warning.x,y:warning.y};const hp=g.player.hp;
   while(e.attackT<duration-.002)g.step(Math.min(.01,duration-.002-e.attackT));assert.equal(g.player.hp,hp,'no early damage');assert.equal(e.x,center.x);assert.equal(e.y,center.y);
   g.step(.004);assert.equal(g.player.hp,hp-(inside?damage:0),`circle boundary ${elite?'elite':'guardian'} ${inside?'inside':'outside'}`);assert.equal(e.mode,'recover');const impact=g.effects.find(w=>(w.type==='impact'||w.type==='guardian-impact')&&(w.elite||w.boss));assert(impact);assert.equal(impact.x,center.x);assert.equal(impact.y,center.y);assert.equal(impact.r,radius);cases.push({enemy:elite?'elite':'guardian',inside,distance,warningDuration:duration,radius,hpBefore:hp,hpAfter:g.player.hp});
  }
 }
 return{fixtureOnly:true,cases};
});
capture('a no-movement run can genuinely lose',()=>{
 const run=play(36,{idle:true,maxTime:330,preference:['flow','vitality','guard','renew','quick','power']});assert.equal(run.g.phase,'lost');assert.equal(run.g.player.hp,0);return{stateCheats:false,time:run.g.time,kills:run.g.kills,stage:run.g.chapter,offeredChoicesApplied:run.choices};
});
capture('encounter timers never award victory while a guardian is alive',()=>{
 const sample=wins.find(r=>r.bossSnapshot);assert(sample);const {g,e}=fixture(sample.bossSnapshot,false,190);g.time=205;e.attackCooldown=999;g.step(.1);assert.equal(g.phase,'play');assert(e.hp>0);return{fixtureOnly:true,time:g.time,liveGuardianHP:e.hp,phase:g.phase};
});
capture('required spawn fallback survives deliberately unusable random samples and preserves cap',()=>{
 const g=fresh(16);g.player.x=1500;g.player.y=1500;g._random=()=>0;
 assert(g._spawn('shroom',{elite:true}));const elite=g.enemies[0];assert(Math.hypot(elite.x-g.player.x,elite.y-g.player.y)>=240);assert(g._legal(elite.x,elite.y,elite.r));
 const h=fresh(17);for(let i=0;i<100&&h.enemies.length<26;i++)h._spawn('seed');assert.equal(h.enemies.length,26);assert.equal(h._spawn('seed'),false);assert(h._spawn('shroom',{elite:true}));assert(h._spawn('stag'));assert.equal(h.enemies.length,28);assert.equal(h._spawn('stag'),false);
 return{fixtureOnly:true,fallbackPosition:{x:elite.x,y:elite.y},normalCap:26,totalCap:28,requiredSlotsReserved:2};
});
capture('elite and guardian have no hidden body-contact damage during cooldown',()=>{
 const sample=wins.find(r=>r.eliteSnapshot&&r.bossSnapshot);assert(sample);const cases=[];
 for(const [elite,s]of [[true,sample.eliteSnapshot],[false,sample.bossSnapshot]]){const {g,e}=fixture(s,elite,1);e.attackCooldown=999;g.step(.15);assert.equal(g.player.hp,100);cases.push({enemy:elite?'elite':'guardian',overlappingBody:true,hp:100});}
 return{fixtureOnly:true,cases};
});
capture('killing a winding-up major cancels that enemy warning immediately',()=>{
 const sample=wins.find(r=>r.eliteSnapshot&&r.bossSnapshot);assert(sample);const cases=[];
 for(const [elite,s]of [[true,sample.eliteSnapshot],[false,sample.bossSnapshot]]){
  const {g,e}=fixture(s,elite,100);g.step(.001);assert.equal(e.mode,'windup');assert(g.effects.some(w=>(w.type==='warning'||w.type==='guardian-warning')&&w.enemyId===e.id));
  e.hp=2;g.player.attackCooldown=0;assert(g.attack());while(g.player.attackT>=0&&g.player.attackT<.225&&g.phase==='play')g.step(.005);
  assert(e.dead);assert(!g.effects.some(w=>(w.type==='warning'||w.type==='guardian-warning')&&w.enemyId===e.id));cases.push({enemy:elite?'elite':'guardian',killedByRealMeleeAfterFixtureHP:2,warningRemoved:true});
 }
 return{fixtureOnly:true,cases};
});
capture('a late elite still gates the guardian, then unlocks it on real defeat',()=>{
 const sample=wins.find(r=>r.eliteSnapshot);assert(sample);const {g,e}=fixture(sample.eliteSnapshot,true,100);g.time=205;g.eliteDefeated=false;g.bossSpawned=false;g.step(.1);assert.equal(g.chapter.stageIndex,2);assert.equal(g.bossSpawned,false);assert(!g.enemies.some(n=>n.type==='stag'));
 e.hp=2;g.player.attackCooldown=0;assert(g.attack());while(!e.dead&&g.phase==='play')g.step(.005);
 assert(g.eliteDefeated);g.step(.01);assert(g.bossSpawned);assert.equal(g.chapter.stageIndex,4);const guardian=g.enemies.find(n=>n.type==='stag');assert(guardian&&g._legal(guardian.x,guardian.y,guardian.r));assert(g.drops.some(d=>d.type==='chest'));
 return{fixtureOnly:true,delayedTime:205,guardianAbsentWhileEliteAlive:true,realMeleeUnlocksGuardian:true,chestStillAvailable:true};
});
capture('restart clears encounters and progress while retaining the actual map',()=>{
 const g=wins[0]?.g||play(36).g,seed=g.seed;g.restart();const expected=fresh(seed);assert.deepEqual(g.snapshot(),expected.snapshot());assert.equal(g.time,0);assert.equal(g.chapter.stageIndex,0);assert.equal(g.chapter.eliteDefeated,false);assert.equal(g.enemies.length,0);return{obstaclesRetained:g.obstacles.length,fullSnapshotMatchesFresh:true};
});

report.sourceUnchangedDuringChecks=sha(fs.readFileSync(ROOT+'/simulation.js'))===report.source.simulationSHA256;
report.wallMs=performance.now()-began;report.passed=checks.every(c=>c.passed)&&report.sourceUnchangedDuringChecks;
fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:report.passed,wallMs:report.wallMs,checks:checks.map(c=>({name:c.name,passed:c.passed,error:c.error})),runs:report.naturalRuns.map(({seed,phase,time,hp,kills,level,chestOpened})=>({seed,phase,time,hp,kills,level,chestOpened})),output:OUT},null,2));process.exitCode=report.passed?0:1;
