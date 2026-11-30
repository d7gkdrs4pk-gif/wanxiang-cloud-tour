import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const ROOT='/workspace/wanxiang-cloud-tour';
const source=fs.readFileSync(ROOT+'/forest-sample/simulation.js','utf8');
const baselineSource=execFileSync('git',['show','a3cc2f2:forest-sample/simulation.js'],{cwd:ROOT,encoding:'utf8'});
const {ForestRun}=await import(pathToFileURL(ROOT+'/forest-sample/simulation.js'));
const {ForestRun:Baseline}=await import('data:text/javascript;base64,'+Buffer.from(baselineSource).toString('base64'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const report={scope:'F2.6 rerun of accepted F2.5 CPU combat contracts, with guardian circle fixture selecting stomp and new effect names. Every enemy position/HP/phase setup below is an explicit synthetic boundary fixture. These are not browser play, raster rendering, audio, FPS, or physical-device claims.',baselineCommit:'a3cc2f2',physicalIPhone:false,source:{simulationSHA256:sha(source),baselineSimulationSHA256:sha(baselineSource)},checks:[]};
const approx=(a,b,eps=1e-7,msg='approx equality')=>assert(Math.abs(a-b)<=eps,`${msg}: ${a} vs ${b}`);
const record=(name,fn)=>{try{report.checks.push({name,passed:true,fixture:true,...fn()});}catch(e){report.checks.push({name,passed:false,fixture:true,error:e.stack});}};
function fixture({Class=ForestRun,type='seed',elite=false,distance=80,hp=20,speed=0,angle=0}={}){
 const g=new Class({seed:7781});g._spawnIn=999;g.player.attackCooldown=999;g.player.pulseCooldown=0;g.player.invuln=0;
 assert(g._spawn(type,{elite}));const e=g.enemies[0];e.x=g.player.x+Math.cos(angle)*distance;e.y=g.player.y+Math.sin(angle)*distance;e.hp=e.maxHp=hp;e.speed=speed;e.spawnT=0;e.attackCooldown=1;e.mode='chase';e.moving=false;
 return{g,e};
}
function advance(g,t){let remaining=t;while(remaining>1e-9){const dt=Math.min(1/240,remaining);g.step(dt,{x:0,y:0});remaining-=dt;}}
const impacts=(g,src='melee')=>g.effects.filter(e=>e.type==='impact'&&e.source===src);
record('manual attack ID advances only on accepted attacks; hit is unique at .22 and recovery closes at .56',()=>{
 const {g,e}=fixture();g.player.attackCooldown=0;const rng=g._rng;assert(g.attack());assert.equal(g.player.attackId,1);assert.equal(g._rng,rng);assert.equal(g.attack(),false);assert.equal(g.player.attackId,1);
 advance(g,.219);assert.equal(e.hp,20);assert.equal(impacts(g).length,0);g.step(.002);assert.equal(e.hp,18);const hit=impacts(g)[0];assert(hit);approx(hit.hitAt,.221);assert.equal(hit.attackId,1);assert.equal(hit.enemyId,e.id);assert.equal(hit.damage,2);approx(hit.dirX,1);approx(hit.dirY,0);assert.equal(hit.source,'melee');assert.equal(g.effects.find(e=>e.type==='slash').attackId,1);
 advance(g,.335);assert(g.player.attackT>=0);assert.equal(e.hp,18);g.step(.006);assert.equal(g.player.attackT,-1);assert.equal(g.player.attackPhase,'idle');assert.equal(g.attack(),false);assert.equal(g.player.attackId,1);
 return{hitAt:hit.hitAt,hpBefore:20,hpAfter:e.hp,recoveryAt:g.time,attackId:g.player.attackId};
});
record('a real empty swing does not create a damage/impact/death event',()=>{
 const g=new ForestRun({seed:3});g._spawnIn=999;g.player.attackCooldown=0;assert(g.attack());advance(g,.6);assert.equal(g.kills,0);assert(!g.effects.some(e=>['impact','death'].includes(e.type)));assert.equal(g.numbers.length,0);assert.equal(g.player.attackId,1);
 return{time:g.time,kills:g.kills,eventTypes:g.effects.map(e=>e.type)};
});
record('knockback is progressive, totals 15 world pixels in .05 seconds, and is not an instant teleport',()=>{
 const {g,e}=fixture();const start=e.x;g._damageEnemy(e,2,1,0,'melee',91);approx(e.x,start);approx(e.knockT,.05);approx(e.staggerT,.14);const positions=[e.x];
 for(let i=0;i<3;i++){g.step(1/60);positions.push(e.x);}approx(positions[1]-start,5);approx(positions[2]-start,10);approx(positions[3]-start,15);approx(e.knockT,0);assert(e.staggerT>0);assert.equal(e.hp,18);assert.equal(impacts(g)[0].attackId,91);
 return{positions,delta:positions.at(-1)-start,remainingStagger:e.staggerT};
});
record('progressive knockback respects a rock boundary on every step',()=>{
 const {g,e}=fixture();const rock={x:e.x+48,y:e.y,r:30};g.setObstacles([rock]);const start=e.x;assert(g._legal(e.x,e.y,e.r));g._damageEnemy(e,2,1,0,'melee',92);const frames=[];
 for(let i=0;i<8;i++){g.step(.01);const gap=Math.hypot(e.x-rock.x,e.y-rock.y)-e.r-rock.r;assert(gap>=-1e-7);assert(g._legal(e.x,e.y,e.r));frames.push({x:e.x,y:e.y,gap});}
 assert(e.x-start<15);assert(e.x>=start);return{rock,frames,actualPush:e.x-start};
});
record('stagger pauses chase/body contact while hurt timers and attack cooldown continue; chase then resumes',()=>{
 const {g,e}=fixture({distance:29,speed:61});g._damageEnemy(e,1,0,0,'melee',93);const x=e.x,hp=g.player.hp,cooldown=e.attackCooldown;
 advance(g,.13);approx(e.x,x);assert.equal(e.moving,false);assert.equal(g.player.hp,hp);assert(e.attackCooldown<cooldown-.12);assert(e.hurtAge>.12);assert(e.staggerT>0);
 advance(g,.03);assert(e.x<x);assert.equal(e.staggerT,0);assert(g.player.hp<hp);return{beforeX:x,afterX:e.x,beforeHP:hp,afterHP:g.player.hp,cooldownBefore:cooldown,cooldownAfter:e.attackCooldown};
});
record('upgrade freezes attack, recoil, stagger and hurt timers and rejecting commands cannot advance IDs',()=>{
 const {g,e}=fixture();g.player.attackCooldown=0;assert(g.attack());g._damageEnemy(e,1,1,0,'melee',g.player.attackId);advance(g,.01);g._openUpgrade('level');const before=g.snapshot(),id=g.player.attackId;g.step(5,{x:1,y:1});assert.deepEqual(g.snapshot(),before);assert.equal(g.attack(),false);assert.equal(g.pulse(),false);assert.equal(g.player.attackId,id);assert(g.choose(g.levelChoices[0].id));g.step(.01);assert(e.knockT<before.enemies[0].knockT);assert(e.staggerT<before.enemies[0].staggerT);assert(e.hurtAge>before.enemies[0].hurtAge);
 return{frozenAt:before.time,knockBefore:before.enemies[0].knockT,knockAfter:e.knockT,staggerAfter:e.staggerT};
});
record('major enemies retain fixed ground tells and exact damaging delay when hit by melee',()=>{
 const cases=[];
 for(const elite of [true,false]){
  const {g,e}=fixture({type:elite?'shroom':'stag',elite,distance:80,hp:200});e.attackCooldown=0;e.nextAttackKind='stomp';g.step(.001);assert.equal(e.mode,'windup');const w=g.effects.find(e=>e.type==='warning'||e.type==='guardian-warning');assert(w);const center=[e.x,e.y],age=e.attackT;advance(g,.1);const before=e.attackT;g._damageEnemy(e,2,1,0,'melee',94);assert.equal(e.mode,'windup');assert.equal(e.attackT,before);assert.equal(e.staggerT||0,0);assert.equal(e.knockT||0,0);assert.deepEqual([e.x,e.y],center);assert.equal(e.hp,198);
  advance(g,w.duration-e.attackT-.001);assert.equal(g.player.hp,100);assert.deepEqual([e.x,e.y],center);g.step(.003);assert.equal(e.mode,'recover');assert.equal(g.player.hp,100-(elite?18:23));const shock=g.effects.find(x=>(x.type==='impact'||x.type==='guardian-impact')&&(x.elite||x.boss));assert(shock);assert.deepEqual([shock.x,shock.y],center);assert.equal(shock.r,w.r);cases.push({elite,warningDuration:w.duration,center,hpAfter:g.player.hp,meleeHit:impacts(g)[0]?.hitAt});
 }
 return{cases};
});
record('pulse matches F2.4 instant damage/displacement/cooldown/radius/visual duration at interior and boundary points',()=>{
 const cases=[];
 for(const angle of [0,Math.PI/4,Math.PI,Math.PI*1.5])for(const distance of [80,200.999,201.001]){
  const {g:a,e:ea}=fixture({Class:Baseline,distance,angle}),{g:b,e:eb}=fixture({distance,angle});assert(a.pulse());assert(b.pulse());
  for(const key of ['x','y','hp'])approx(eb[key],ea[key]);for(const key of ['pulseCooldown','pulseT'])approx(b.player[key],a.player[key]);assert.equal(eb.staggerT||0,0);assert.equal(eb.knockT||0,0);assert.equal(b.stats.pulseRadius,a.stats.pulseRadius);assert.equal(b.stats.pulseDamage,a.stats.pulseDamage);assert.equal(b.effects.find(e=>e.type==='pulse').duration,1.35);assert.equal(b.pulse(),false);
  if(eb.hp<20){const hit=impacts(b,'pulse')[0];assert(hit);assert.equal(hit.attackId,null);assert.equal(hit.castId,b.effects.find(e=>e.type==='pulse').id);assert.equal(hit.enemyId,eb.id);assert.equal(hit.hitAt,0);}
  cases.push({angle,distance,hp:eb.hp,x:eb.x,y:eb.y});
 }
 return{cases};
});
record('pulse does not damage late entrants and never applies repeated damage during the visual tail',()=>{
 const {g,e}=fixture({distance:220});assert(g.pulse());assert.equal(e.hp,20);advance(g,.2);e.x=g.player.x+170;advance(g,1.1);assert.equal(e.hp,20);assert(g.effects.some(e=>e.type==='pulse'));advance(g,.1);assert(!g.effects.some(e=>e.type==='pulse'));return{entryAt:.2,hpThroughTail:e.hp};
});
record('multi-target hit events share the accepted attack ID and per-enemy death/XP happens once',()=>{
 const {g,e}=fixture({hp:2});const other={...structuredClone(e),id:e.id+100,x:e.x+4,y:e.y+8};g.enemies.push(other);g.player.attackCooldown=0;assert(g.attack());advance(g,.221);assert.equal(g.kills,2);const hits=impacts(g),deaths=g.effects.filter(e=>e.type==='death');assert.equal(hits.length,2);assert.equal(deaths.length,2);assert(hits.every(e=>e.attackId===g.player.attackId));assert(deaths.every(e=>e.source==='melee'&&e.attackId===g.player.attackId&&e.hitAt===hits[0].hitAt));assert.equal(new Set(deaths.map(e=>e.enemyId)).size,2);const xp=g.player.xp+g.drops.filter(d=>d.type==='xp').reduce((n,d)=>n+d.amount,0),rng=g._rng,kills=g.kills;
 g._damageEnemy(e,10,1,0,'melee',999);g._damageEnemy(other,10,1,0,'pulse',999);assert.equal(g.kills,kills);assert.equal(g._rng,rng);assert.equal(g.player.xp+g.drops.filter(d=>d.type==='xp').reduce((n,d)=>n+d.amount,0),xp);assert.equal(g.effects.filter(e=>e.type==='death').length,2);
 return{attackId:g.player.attackId,hitAt:hits[0].hitAt,enemyIds:deaths.map(e=>e.enemyId),kills,allocatedXP:xp};
});
record('accepted empty attack does not consume RNG or alter subsequent spawn IDs relative to F2.4',()=>{
 const a=new Baseline({seed:4096}),b=new ForestRun({seed:4096});a.player.attackCooldown=b.player.attackCooldown=0;assert(a.attack());assert(b.attack());assert.equal(a._rng,b._rng);assert.equal(a._id,b._id);assert(a._spawn('shroom'));assert(b._spawn('shroom'));const ea=a.enemies[0],eb=b.enemies[0];assert.equal(ea.id,eb.id);approx(ea.x,eb.x);approx(ea.y,eb.y);assert.equal(a._rng,b._rng);return{rng:a._rng,spawnId:ea.id,x:ea.x,y:ea.y};
});
report.sourceUnchangedDuringChecks=sha(fs.readFileSync(ROOT+'/forest-sample/simulation.js'))===report.source.simulationSHA256;
report.passed=report.checks.every(x=>x.passed)&&report.sourceUnchangedDuringChecks;
fs.writeFileSync('/workspace/qa-forest/guardian-f2-6/sim-own/melee-regressions.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,count:report.checks.length,checks:report.checks.map(({name,passed,error})=>({name,passed,error:error?.split('\n')[0]}))},null,2));if(!report.passed)process.exitCode=1;
