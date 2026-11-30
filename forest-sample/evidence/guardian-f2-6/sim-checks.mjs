import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import crypto from 'node:crypto';
import vm from 'node:vm';
const root='/workspace/wanxiang-cloud-tour/forest-sample';
const {ForestRun,LEVEL_RULES}=await import(pathToFileURL(root+'/simulation.js'));
const checks=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function test(name,fn){try{checks.push({name,passed:true,...fn()})}catch(error){checks.push({name,passed:false,error:error.stack})}}
const fresh=()=>new ForestRun({seed:36,mode:'guardian-trial'});
const tick=(g,n,input={})=>{for(let i=0;i<n;i++)g.step(1/120,input)};
function fixture(kind='charge',distance=140){const g=fresh(),e=g.enemies[0];g.player.x=800;g.player.y=800+distance;g.player.attackCooldown=999;g.player.invuln=0;e.x=800;e.y=800;e.spawnT=0;e.attackCooldown=0;e.nextAttackKind=kind;g.effects=[];g.numbers=[];return{g,e}}
test('trial is a distinct zero-time mode with one unchanged guardian and six shared upgrades',()=>{
 const g=fresh(),s=g.snapshot();assert.equal(s.time,0);assert.equal(s.mode,'guardian-trial');assert.equal(s.enemies.length,1);assert.equal(s.enemies[0].hp,130);assert.equal(s.enemies[0].damage,23);assert.equal(s.player.level,7);assert.equal(s.player.hp,118);assert.equal(s.stats.damage,4);assert.equal(s.stats.pulseDamage,5);assert.equal(s.stats.interval,.8925);assert.equal(s.stats.armor,1);assert.equal(s.player.speed,206.8);assert.equal(g.eliteDefeated,false);assert.equal(s.encounters.eliteDefeatedAt,null);
 g.restart();assert.deepEqual(g.snapshot(),s);return{mode:s.mode,preset:s.trialPreset,stats:s.stats};
});
test('default story retains empty spawn, original statistics and progression gates',()=>{
 const g=new ForestRun({seed:36});assert.equal(g.mode,'story');assert.equal(g.enemies.length,0);assert.equal(g.player.level,1);assert.equal(g.player.hp,100);assert.equal(g.stats.damage,2);assert.equal(LEVEL_RULES.eliteAt,65);assert.equal(LEVEL_RULES.guardianAt,150);assert.equal(LEVEL_RULES.enemyCap,28);return{mode:g.mode,firstGuardianAt:LEVEL_RULES.guardianAt};
});
test('trial places both actors legally after actual obstacle installation',()=>{
 const g=fresh();g.setObstacles([{x:800,y:1120,r:80},{x:830,y:980,r:80},{x:600,y:1100,r:40}]);for(const e of [g.player,...g.enemies])assert(g._legal(e.x,e.y,e.r));assert.equal(g.time,0);return{syntheticObstacleList:true,positions:[g.player,...g.enemies].map(({x,y,r})=>({x,y,r}))};
});
test('charge warning locks direction and exact radius; moving aside dodges the real attack',()=>{
 const {g,e}=fixture();g.step(.001);assert.equal(e.mode,'windup');const w=g.effects.find(f=>f.type==='guardian-warning'),locked={startX:e.startX,startY:e.startY,endX:e.endX,endY:e.endY,dirX:e.dirX,dirY:e.dirY};assert.equal(w.shape,'capsule');assert.equal(w.r,e.attackRadius);assert.equal(w.r,34);tick(g,110,{x:1});assert.equal(e.mode,'charge');for(const[k,v]of Object.entries(locked))assert.equal(e[k],v);tick(g,70);assert.equal(g.player.hp,118);assert.equal(e.mode,'recover');assert.equal(e.x,locked.endX);assert.equal(e.y,locked.endY);const fx=g.effects.find(f=>f.type==='guardian-impact');assert.equal(fx.x,locked.endX);assert.equal(fx.y,locked.endY);return{fixtureOnly:true,locked,realHp:g.player.hp};
});
test('charge hits once along its swept path and stops exactly at its telegraphed endpoint',()=>{
 const {g,e}=fixture();g.step(.001);let count=0,last=g.player.hp;while(e.mode!=='recover'){g.step(1/120);if(g.player.hp<last)count++;last=g.player.hp}assert.equal(count,1);assert.equal(g.player.hp,96);assert(e.attackHit);assert.equal(e.x,e.endX);assert.equal(e.y,e.endY);const hp=g.player.hp;tick(g,100);assert.equal(g.player.hp,hp);return{fixtureOnly:true,hits:count,damage:22,end:[e.x,e.y]};
});
test('circle boundary uses the visible fixed centre and radius without early damage',()=>{
 const cases=[];for(const inside of [true,false]){const{g,e}=fixture('stomp',170+(inside?-.001:.001));g.step(.001);const w=g.effects.find(f=>f.type==='guardian-warning');assert.equal(w.r,155);assert.equal(w.shape,'circle');tick(g,107);assert.equal(g.player.hp,118);tick(g,2);assert.equal(e.mode,'recover');assert.equal(g.player.hp,inside?96:118);assert.equal(e.x,w.x);assert.equal(e.y,w.y);cases.push({inside,hp:g.player.hp})}return{fixtureOnly:true,cases};
});
test('solid obstacles clip charge before the warning, every actual foot sample remains legal',()=>{
 const{g,e}=fixture('charge',220);g.time=1;g.setObstacles([{x:800,y:980,r:30}]);g.step(.001);assert.equal(e.attackKind,'charge');assert(e.endY<918.01);const warning=g.effects.find(f=>f.type==='guardian-warning');const endpoint=[warning.endX,warning.endY];let samples=0;while(e.mode!=='recover'){g.step(1/120);assert(g._legal(e.x,e.y,e.r));assert.equal(e.x,800);samples++}assert.deepEqual([e.x,e.y],endpoint);return{fixtureOnly:true,endpoint,samples};
});
test('world edge clipping prevents tunnelling and keeps visible endpoint legal',()=>{
 const {g,e}=fixture('charge',140);e.x=1400;e.y=800;g.player.x=1490;g.player.y=800;g.step(.001);assert(e.endX<=1496);while(e.mode!=='recover'){g.step(1/120);assert(g._legal(e.x,e.y,e.r))}assert.equal(e.x,e.endX);return{fixtureOnly:true,endpoint:[e.endX,e.endY]};
});
test('frozen upgrade does not advance windup, charge, recovery, effects or damage',()=>{
 const phases=[];for(const phase of ['windup','charge','recover']){const{g,e}=fixture();g.step(.001);while(e.mode!==phase)g.step(1/120);g.phase='upgrade';const before=g.snapshot();g.step(.15,{x:1});assert.deepEqual(g.snapshot(),before);assert.equal(g.attack(),false);assert.equal(g.pulse(),false);phases.push(phase)}return{fixtureOnly:true,phases};
});
test('real melee and pulse damage cannot stagger or displace a telegraphing guardian',()=>{
 const {g,e}=fixture('charge',120);g.player.attackCooldown=0;g.step(.001);const initial=[e.startX,e.startY,e.endX,e.endY];g.attack();tick(g,30);assert(e.hp<130);assert.deepEqual([e.startX,e.startY,e.endX,e.endY],initial);assert.equal(e.staggerT,0);assert.equal(e.knockT,0);g.pulse();assert.equal(e.staggerT,0);assert.equal(e.knockT,0);assert.deepEqual([e.startX,e.startY,e.endX,e.endY],initial);return{fixtureOnly:true,hp:e.hp,mode:e.mode};
});
test('real lethal melee cancels windup warning; lethal pulse cancels a live charge',()=>{
 const cases=[];for(const phase of ['windup','charge']){const{g,e}=fixture('charge',60);e.hp=phase==='windup'?4:5;g.player.attackCooldown=0;g.step(.001);if(phase==='windup'){g.attack();while(g.phase==='play')g.step(.005)}else{while(e.mode!=='charge')g.step(1/120);assert(g.pulse())}assert(e.dead);assert.equal(e.mode,'defeated');assert.equal(g.phase,'won');assert(!g.effects.some(f=>f.enemyId===e.id&&f.type.startsWith('guardian-')));assert.equal(g.result.mode,'guardian-trial');assert.equal(g.result.eliteDefeated,false);cases.push({phase,time:g.time})}return{fixtureOnly:true,cases};
});
test('no passive boss-body contact and no new monsters in the dedicated trial',()=>{
 const{g,e}=fixture();g.player.x=e.x;g.player.y=e.y;e.attackCooldown=999;tick(g,100);assert.equal(g.player.hp,118);assert.equal(g.enemies.length,1);assert.equal(g.eliteSpawned,false);return{fixtureOnly:true,hp:g.player.hp};
});
test('three dedicated trials are winnable through only real step/attack/pulse calls on the authored map',()=>{
 const main=fs.readFileSync(root+'/main.js','utf8');
 const expression=main.slice(main.indexOf('const props=')+12,main.indexOf(';\n\nfunction resize'));
 const props=vm.runInNewContext(expression);
 const obstacles=JSON.parse(JSON.stringify(props.filter(p=>p.r).map(({x,y,r})=>({x,y,r}))));
 obstacles.push({x:1480,y:80,r:200});
 const runs=[];
 for(const seed of [36,531,15734582]){
  const g=new ForestRun({seed,mode:'guardian-trial'});g.setObstacles(obstacles);
  const seen=new Set();let lastHp=g.player.hp,damages=0,frames=0;
  while(g.phase==='play'&&g.time<150){
   const p=g.player,e=g.enemies[0];assert(e);let x=0,y=0;
   if(e.attackKind)seen.add(e.attackKind);
   if(e.mode==='windup'&&e.attackKind==='stomp'){
    const n=Math.hypot(p.x-e.warnX,p.y-e.warnY)||1;x=(p.x-e.warnX)/n;y=(p.y-e.warnY)/n;
   }else if((e.mode==='windup'||e.mode==='charge')&&e.attackKind==='charge'){
    const side=(p.x-e.startX)*(-e.dirY)+(p.y-e.startY)*e.dirX>=0?1:-1;
    x=-e.dirY*side;y=e.dirX*side;
   }else{
    const dx=e.x-p.x,dy=e.y-p.y,n=Math.hypot(dx,dy)||1,amount=clamp((n-104)/20,-1,1);x=dx/n*amount;y=dy/n*amount;
   }
   const magnitude=Math.hypot(x,y);let input={x:0,y:0};
   if(magnitude>.001){for(const a of [0,.35,-.35,.7,-.7,1.1,-1.1,1.57,-1.57,2.2,-2.2,Math.PI]){
    const dx=(x*Math.cos(a)-y*Math.sin(a))/magnitude,dy=(x*Math.sin(a)+y*Math.cos(a))/magnitude;
    if([5,10,15,20,25].every(d=>g._legal(p.x+dx*d,p.y+dy*d,p.r))){input={x:dx*Math.min(1,magnitude),y:dy*Math.min(1,magnitude)};break}
   }}
   const d=Math.hypot(e.x-p.x,e.y-p.y);if(d<=g.stats.range+e.r)g.attack();if(d<=g.stats.pulseRadius+e.r)g.pulse();
   g.step(1/60,input);frames++;assert(g._legal(p.x,p.y,p.r));if(p.hp<lastHp)damages++;lastHp=p.hp;
  }
  assert.equal(g.phase,'won');assert.deepEqual([...seen].sort(),['charge','stomp']);assert.equal(g.result.mode,'guardian-trial');assert.equal(g.eliteSpawned,false);assert.equal(g.chestOpened,false);assert.equal(g.enemies.length,0);
  runs.push({seed,phase:g.phase,time:g.time,hp:g.player.hp,damageEvents:damages,frames,seenMoves:[...seen]});
 }
 return{stateInjection:false,fixtureOnly:false,authoredObstacles:obstacles.length,runs};
});
const report={kind:'CPU contracts; explicitly labelled synthetic boundary fixtures, no browser or physical-device claims',sourceSHA256:crypto.createHash('sha256').update(fs.readFileSync(root+'/simulation.js')).digest('hex'),checks,passed:checks.every(c=>c.passed)};
fs.writeFileSync('/workspace/qa-forest/guardian-f2-6/sim-own/checks.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));process.exitCode=report.passed?0:1;
