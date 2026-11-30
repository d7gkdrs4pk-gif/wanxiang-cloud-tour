import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';

const ROOT='/workspace/wanxiang-cloud-tour/forest-sample';
const OUT=process.env.LEVEL_SIM_OUT||'/workspace/qa-forest/items-f2-10/story-items.json';
const main=fs.readFileSync(ROOT+'/main.js','utf8');
const {ForestRun}=await import(pathToFileURL(ROOT+'/simulation.js'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const expression=main.slice(main.indexOf('const props=')+12,main.indexOf(';\n\nfunction resize'));
const props=vm.runInNewContext(expression);
const extra=main.match(/\.concat\((\[\{x:1480[\s\S]*?\}\])\)/);
assert(extra,'Use actual extra obstacle from production restart');
const obstacles=JSON.parse(JSON.stringify(props.filter(p=>p.r).map(p=>({x:p.x,y:p.y,r:p.r})).concat(vm.runInNewContext(extra[1]))));
let currentWeaponId='qingfeng',currentArmorId='cloth';
const fresh=seed=>{const g=new ForestRun(seed===undefined?{weaponId:currentWeaponId,armorId:currentArmorId}:{seed,weaponId:currentWeaponId,armorId:currentArmorId});g.setObstacles(obstacles);return g;};
const checks=[],began=performance.now();
const report={scope:'F2.10 independent two-loadout complete story smoke. Starting armour/weapon selected by the authored constructor catalogue, not a claim of earned ownership. CPU only; both runs use normal constructor/setObstacles/step/attack/pulse/choose/read APIs. No HP, enemy, clock or position edits; not browser or physical-device evidence.',physicalIPhone:false,source:{simulationSHA256:sha(fs.readFileSync(ROOT+'/simulation.js')),mainSHA256:sha(main)},obstacles,checks};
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
 const potion=g.consumables.potionCount<3?byDistance(g.drops.filter(d=>d.type==='potion'))[0]:null;
 const target=p.hp<p.maxHp*.8&&health?health:chest||potion||byDistance(g.drops.filter(d=>d.type==='xp'))[0]||byDistance(g.enemies.filter(e=>!e.dead))[0];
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
   if(g.player.hp<g.player.maxHp*.65)g.usePotion();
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

for(const id of ['qingfeng','xuantie'])capture('normal story completes with '+id,()=>{
 currentWeaponId=id;currentArmorId=id==='qingfeng'?'cloth':'bamboo';const r=play(15734582),g=r.g,s=g.snapshot();
 assert.equal(g.phase,'won');assert(g.time>=150&&g.time<230);assert.equal(g.weaponId,id);assert.equal(r.stageChanges.map(x=>x.stageIndex).join(','),'0,1,2,3,4');assert(g.chestOpened);assert(g.eliteDefeated);assert.equal(g.loot.length,2);assert(g.loot.every(x=>x.source==='elite'));assert.deepEqual(new Set(g.loot.map(x=>x.id)),new Set(['xuantie','bamboo']));assert.equal(g.result.loot.length,2);assert.equal(g.result.weaponId,id);assert(r.choices.some(x=>x.source==='chest'));
 return{weaponId:id,armorId:currentArmorId,consumables:g.consumables,seed:15734582,time:g.time,hp:g.player.hp,kills:g.kills,level:g.player.level,eliteAt:r.eliteSpawn,eliteDefeatedAt:r.eliteDeath,guardianAt:r.bossSpawn,chestOpened:g.chestOpened,loot:g.loot,stageIndices:r.stageChanges.map(x=>x.stageIndex),choices:r.choices,foot:r.tally};
});
report.sourceUnchanged=sha(fs.readFileSync(ROOT+'/simulation.js'))===report.source.simulationSHA256;report.passed=checks.filter(x=>x.passed).length;report.failed=checks.filter(x=>!x.passed).length;fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,failed:report.failed,sourceUnchanged:report.sourceUnchanged,runs:checks.map(x=>({name:x.name,passed:x.passed,time:x.time,hp:x.hp,loot:x.loot,error:x.error}))},null,2));if(report.failed||!report.sourceUnchanged)process.exitCode=1;
