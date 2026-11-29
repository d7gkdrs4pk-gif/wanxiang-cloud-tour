import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const ROOT='/workspace/wanxiang-cloud-tour/forest-sample';
const OUT=process.env.ULTIMATE_CPU_OUT||'/workspace/qa-forest/ultimate/instant-checks.json';
const source=fs.readFileSync(ROOT+'/simulation.js','utf8');
const {ForestRun,LEVEL_RULES}=await import(pathToFileURL(ROOT+'/simulation.js'));
const baselineSource=execFileSync('git',['show','4e55138:forest-sample/simulation.js'],{cwd:'/workspace/wanxiang-cloud-tour',encoding:'utf8'});
const {ForestRun:BaselineRun}=await import('data:text/javascript;base64,'+Buffer.from(baselineSource).toString('base64'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const report={scope:'Targeted CPU checks for an extended cosmetic pulse event. Every enemy-position/HP fixture below is explicitly synthetic; no fixture is claimed as real play or a completed level.',physicalIPhone:false,source:{simulationSHA256:sha(source),baselineCommit:'4e55138',baselineSimulationSHA256:sha(baselineSource)},expected:{damage:3,radius:188,cooldown:8,visualDuration:1.35},checks:[]};
const capture=(name,fn)=>{try{report.checks.push({name,passed:true,...fn()});}catch(e){report.checks.push({name,passed:false,error:e.stack});}};
const fresh=()=>new ForestRun({seed:15734582});
const advance=(g,t)=>{let remain=t;while(remain>1e-8){const h=Math.min(1/60,remain);g.step(h,{x:0,y:0});remain-=h;}};
function enemy(g,{dx=170,dy=0,hp=20,r=13,type='seed',elite=false}={}){
 const e={id:99999,type,name:'synthetic boundary fixture',x:g.player.x+dx,y:g.player.y+dy,r,hp,maxHp:hp,speed:0,damage:elite?18:type==='stag'?23:10,xp:2,elite,scale:elite?1.35:1,tier:0,dirX:-1,dirY:0,moving:false,mode:'chase',attackT:0,attackCooldown:100,spawnT:0,animT:0,dead:false,hurtT:0};g.enemies.push(e);return e;
}
const pulseEvent=g=>g.effects.find(e=>e.type==='pulse');

capture('damage is synchronous while the visual event lasts 1.35 seconds',()=>{
 const g=fresh(),e=enemy(g),before=e.hp;assert(g.pulse());assert.equal(e.hp,before-3);assert.equal(pulseEvent(g).t,0);assert.equal(pulseEvent(g).duration,1.35);assert.equal(g.player.pulseCooldown,8);assert.equal(g.stats.pulseRadius,188);
 return{fixture:true,hpBefore:before,hpAfterCall:e.hp,effectTimeAtCall:0,effectDuration:pulseEvent(g).duration,cooldown:g.player.pulseCooldown};
});
capture('the cosmetic tail survives .55s and never adds repeated damage',()=>{
 const g=fresh(),e=enemy(g);g.pulse();const hp=e.hp;advance(g,.56);assert(pulseEvent(g));const afterOldEnd={time:g.time,fxTime:pulseEvent(g).t,hp:e.hp};assert.equal(e.hp,hp);advance(g,.78);assert(pulseEvent(g));assert.equal(e.hp,hp);advance(g,.02);assert(!pulseEvent(g));assert.equal(e.hp,hp);
 return{fixture:true,afterOldEnd,hpThroughTail:e.hp,removedAfter:g.time};
});
capture('pulse radius matches the original circle on axes and diagonals',()=>{
 const cases=[];
 for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI/4])for(const inside of [true,false]){
  const g=fresh(),d=188+13+(inside?-.001:.001),e=enemy(g,{dx:Math.cos(angle)*d,dy:Math.sin(angle)*d});g.pulse();assert.equal(e.hp,inside?17:20);cases.push({angle,distance:d,inside,hpAfterCall:e.hp});
 }
 return{fixture:true,cases};
});
capture('an enemy entering the visual remnant later is not damaged',()=>{
 const g=fresh(),e=enemy(g,{dx:210});g.pulse();assert.equal(e.hp,20);advance(g,.2);e.x=g.player.x+170; // explicit synthetic late-entry boundary setup
 advance(g,1.1);assert.equal(e.hp,20);assert(pulseEvent(g));return{fixture:true,entryAt:.2,hpAfterLateEntry:e.hp,eventT:pulseEvent(g).t};
});
capture('repeat presses cannot bypass the eight-second cooldown',()=>{
 const g=fresh();assert(g.pulse());const id=pulseEvent(g).id;for(let i=0;i<20;i++)assert.equal(g.pulse(),false);assert.equal(g.effects.filter(e=>e.type==='pulse').length,1);advance(g,1.4);assert.equal(g.pulse(),false);
 while(g.time<7.99-1e-8){if(g.phase==='upgrade')g.choose(g.levelChoices[0].id);g.step(Math.min(1/60,7.99-g.time));}assert.equal(g.pulse(),false);g.step(.02);assert(g.pulse());assert.notEqual(pulseEvent(g).id,id);
 return{fixture:false,spamRejected:20,reuseAt:g.time,newCooldown:g.player.pulseCooldown};
});
capture('upgrade freezes the long visual tail and every combat timer',()=>{
 const g=fresh();g.pulse();advance(g,.7);assert(pulseEvent(g));g._openUpgrade('level'); // explicitly synthetic phase fixture, not a claimed playthrough
 const before=g.snapshot();g.step(2,{x:1,y:1});assert.deepEqual(g.snapshot(),before);assert.equal(g.pulse(),false);assert.equal(g.attack(),false);const choice=g.levelChoices[0];assert(g.choose(choice.id));g.step(.1);assert(Math.abs(pulseEvent(g).t-.8)<1e-7);
 return{fixture:true,pausedAtEffectTime:before.effects.find(e=>e.type==='pulse').t,resumedAt:pulseEvent(g).t,choice:choice.id};
});
capture('ordinary melee retains the .22-second hit gate and .56-second recovery',()=>{
 const g=fresh(),e=enemy(g,{dx:80,hp:10});g.player.attackCooldown=0;assert(g.attack());advance(g,.219);assert.equal(e.hp,10);g.step(.002);assert.equal(e.hp,8);const hitAt=g.player.attackT;advance(g,.34);assert.equal(g.player.attackT,-1);
 return{fixture:true,hpBefore:10,hpAfter:8,hitObservedAt:hitAt,recoveryEndedAt:g.time};
});
capture('elite and guardian warning delays and damaging circles are unchanged',()=>{
 const cases=[];
 for(const elite of [true,false])for(const inside of [true,false]){
  const g=fresh(),rule=elite?LEVEL_RULES.elite:LEVEL_RULES.guardian,r=rule.attackRadius,d=r+g.player.r+(inside?-.001:.001),e=enemy(g,{dx:d,r:elite?25:32,hp:200,type:elite?'shroom':'stag',elite});e.attackCooldown=0;g.player.invuln=0;g.step(.001);assert.equal(e.mode,'windup');const w=g.effects.find(e=>e.type==='warning');assert(w);assert.equal(w.r,elite?118:155);assert.equal(w.duration,elite?.82:.9);advance(g,w.duration-.002);assert.equal(g.player.hp,100);g.step(.004);assert.equal(g.player.hp,100-(inside?(elite?18:23):0));const impact=g.effects.find(e=>e.type==='impact'&&(e.boss||e.elite));assert.equal(impact.x,w.x);assert.equal(impact.y,w.y);assert.equal(impact.r,w.r);cases.push({elite,inside,warningDuration:w.duration,radius:w.r,hpAfter:g.player.hp});
 }
 return{fixture:true,cases};
});

capture('old and new versions have identical mechanical state under the same normal actions',()=>{
 const a=new BaselineRun({seed:36}),b=new ForestRun({seed:36});let frames=0;
 const projection=g=>{const s=g.snapshot();const p={...s.player};delete p.pulseT;return{time:s.time,phase:s.phase,kills:s.kills,player:p,stats:s.stats,enemies:s.enemies,drops:s.drops,chapter:s.chapter,encounters:s.encounters,stageHistory:s.stageHistory,numbers:s.numbers,rngState:s.rngState};};
 while(a.time<180&&a.phase!=='won'&&a.phase!=='lost'&&frames<180*90){
  if(a.phase==='upgrade'){const id=a.levelChoices[0].id;assert(a.choose(id));assert(b.choose(id));}
  else{
   const x=Math.cos(a.time*.29),y=Math.sin(a.time*.29);a.attack();b.attack();a.pulse();b.pulse();a.step(1/60,{x,y});b.step(1/60,{x,y});frames++;
  }
  assert.deepEqual(projection(b),projection(a));
 }
 return{fixture:false,normalAPIActionsOnly:true,frames,time:a.time,phase:a.phase,hp:a.player.hp,kills:a.kills,comparison:'All gameplay fields match; pulse cosmetic event fields excluded.'};
});
report.sourceUnchangedDuringChecks=sha(fs.readFileSync(ROOT+'/simulation.js'))===report.source.simulationSHA256;
report.passed=report.checks.every(c=>c.passed)&&report.sourceUnchangedDuringChecks;
fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,count:report.checks.length,checks:report.checks.map(c=>({name:c.name,passed:c.passed,error:c.error?.split('\n')[0]})),source:report.source},null,2));if(!report.passed)process.exitCode=1;
