// Independent QA only. Every position/HP/invulnerability edit below is an
// explicitly synthetic boundary fixture, never a native-gameplay claim.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const QA='/workspace/qa-forest/guardian-f2-6';
const FILE='/workspace/wanxiang-cloud-tour/forest-sample/simulation.js';
const BASE=QA+'/baseline/code/simulation.js';
const OUT=process.env.GUARDIAN_CPU_OUT||QA+'/cpu-contracts.json';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const source=fs.readFileSync(FILE), baseline=fs.readFileSync(BASE);
const report={scope:'CPU synthetic boundary and state-machine fixtures only. Not browser/native input, pixels, audio, a physical iPhone, or an unmodified full-level playthrough.',sourceCommit:process.env.GUARDIAN_SOURCE_COMMIT||null,sourceSHA256:sha(source),baselineF25SHA256:sha(baseline),gameplayFixtureEditsAreExplicit:true,tests:[]};
fs.mkdirSync(QA,{recursive:true});
if(fs.existsSync(OUT)){
 try{const prior=JSON.parse(fs.readFileSync(OUT,'utf8'));if(prior.status==='failed'&&prior.sourceSHA256===report.sourceSHA256){const {previousRuns,...record}=prior;report.previousRuns=[...(previousRuns||[]),record];report.harnessCorrection='Advance uses integer repeated real steps to avoid a sub-femtosecond final remainder below the .22 gate; stomp fixture starts inside its documented205 trigger distance. No game code or acceptance boundary changed.';}}catch{}
}
if(process.env.GUARDIAN_CPU_FINAL!=='1'){
 report.status='prepared-awaiting-source-freeze';
 fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');
 console.log(report.status);process.exit(0);
}
const {ForestRun,LEVEL_RULES}=await import(pathToFileURL(FILE).href+'?qa='+report.sourceSHA256);
const {ForestRun:OldRun}=await import('data:text/javascript;base64,'+baseline.toString('base64'));
const EPS=.001, seed=15734582, PRESET=['power','power','quick','guard','vitality','flow'];
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<=e,`${a} != ${b} (tol ${e})`);
const copy=o=>JSON.parse(JSON.stringify(o));
const boss=r=>r.enemies.find(e=>e.type==='stag'&&!e.dead);
const snap=r=>r.snapshot();
function advance(r,seconds,{dt=.001,input={x:0,y:0},before}={}){
 const count=Math.floor(seconds/dt+1e-8);let steps=0;
 const tick=h=>{
  assert.equal(r.phase,'play','Unexpected non-play phase during advance');
  if(before)before(r,h);r.step(h,typeof input==='function'?input(r,h):input);steps++;
 };
 for(let i=0;i<count;i++)tick(dt);
 const remaining=seconds-count*dt;if(remaining>1e-8)tick(remaining);
 return steps;
}
function until(r,predicate,max=8,{dt=.001,input={x:0,y:0},before}={}){
 const began=r.time;let steps=0;
 while(!predicate(r)){
  assert.equal(r.phase,'play','Unexpected non-play phase before target');
  assert.ok(r.time-began<max,`Timed out after ${max}s, boss=${JSON.stringify(boss(r))}`);
  if(before)before(r,dt);r.step(dt,typeof input==='function'?input(r,dt):input);steps++;
 }
 return {elapsed:r.time-began,steps};
}
function fixture(kind='charge',options={}){
 const r=new ForestRun({seed,mode:'guardian-trial'});
 r.setObstacles(options.obstacles||[]); // Initial official placement runs first.
 const b=boss(r),p=r.player;
 Object.assign(b,{x:options.bx??600,y:options.by??900,spawnT:0,attackCooldown:0,nextAttackKind:kind,mode:'chase',attackT:0});
 Object.assign(p,{x:options.px??(kind==='stomp'?700:840),y:options.py??900,hp:1000,maxHp:1000,invuln:0,attackCooldown:1e6,attackT:-1});
 r.stats.armor=0;r.effects=[];r.numbers=[];
 r.step(.001,{});
 assert.equal(b.mode,'windup');
 const warning=r.effects.find(e=>e.type==='guardian-warning'&&e.enemyId===b.id);
 assert.ok(warning,'No actual guardian warning emitted');
 return {r,b,p,warning:copy(warning),fixtureEdits:['custom legal clear-arena positions','player HP1000/invuln0/armor0','player automatic melee disabled with cooldown','boss initial cooldown/spawn delay0 and requested next attack kind']};
}
function locked(b){return copy({startX:b.startX,startY:b.startY,endX:b.endX,endY:b.endY,dirX:b.dirX,dirY:b.dirY,attackKind:b.attackKind,attackRadius:b.attackRadius,attackSerial:b.attackSerial});}
function freshStory(){const r=new ForestRun({seed});r.player.invuln=1e6;r.player.attackCooldown=1e6;return r;}
async function test(name,fn){
 const began=performance.now();try{const evidence=await fn();report.tests.push({name,passed:true,elapsedMs:performance.now()-began,syntheticFixture:true,evidence});}
 catch(e){report.tests.push({name,passed:false,elapsedMs:performance.now()-began,syntheticFixture:true,error:String(e),stack:e.stack});}
}

await test('official_trial_is_a_labelled_six_choice_preset_not_a_timer_skip',()=>{
 const r=new ForestRun({seed,mode:'guardian-trial'}),s=snap(r),old=new OldRun({seed});
 assert.equal(s.mode,'guardian-trial');assert.equal(s.time,0);assert.equal(s.player.level,7);assert.equal(s.enemies.length,1);assert.equal(s.boss.hp,130);assert.deepEqual(s.trialPreset,PRESET);assert.equal(s.trialConfig.startLevel,7);
 for(const id of PRESET){old.phase='upgrade';old.levelChoices=[{id,title:'synthetic availability '+id}];assert.equal(old.choose(id),true);}
 assert.deepEqual(s.stats,old.stats);assert.equal(s.player.maxHp,old.player.maxHp);assert.equal(s.player.hp,old.player.hp);
 return {mode:s.mode,trialConfig:s.trialConfig,time:s.time,level:s.player.level,bossHP:s.boss.hp,stats:s.stats,baselineSameRegularUpgradeStats:true,sourceOfChoiceAvailability:'Synthetic old-build choice cards used only to compare modifier paths'};
});

await test('restart_keeps_trial_mode_and_resets_boss_clock_serial_and_resources',()=>{
 const r=new ForestRun({seed,mode:'guardian-trial'}),initial=snap(r);advance(r,3,{dt:.01});r.player.hp=17;boss(r).hp=19;r.restart(seed);
 const after=snap(r);assert.equal(after.mode,'guardian-trial');assert.equal(after.time,0);assert.equal(after.player.attackId,0);assert.equal(after.boss.attackSerial,0);assert.equal(after.enemies.length,1);assert.equal(after.boss.hp,130);assert.deepEqual(after.stats,initial.stats);assert.equal(after.player.hp,initial.player.hp);assert.equal(after.result,null);
 after.enemies[0].hp=1;after.player.hp=0;after.trialPreset[0]='tampered';assert.equal(boss(r).hp,130);assert.equal(r.player.hp,initial.player.hp);assert.equal(r.trialPreset[0],'power');
 return {mode:after.mode,time:after.time,resetHP:r.player.hp,bossHP:boss(r).hp,snapshotIsDetached:true};
});

await test('official_trial_placement_remains_legal_after_real_obstacles',()=>{
 const r=new ForestRun({seed,mode:'guardian-trial'});r.setObstacles([{x:800,y:1120,r:60},{x:830,y:980,r:60}]);
 assert.ok(r._legal(r.player.x,r.player.y,r.player.r));assert.ok(r._legal(boss(r).x,boss(r).y,boss(r).r));assert.ok(Math.hypot(r.player.x-boss(r).x,r.player.y-boss(r).y)>r.player.r+boss(r).r);
 return {player:[r.player.x,r.player.y],boss:[boss(r).x,boss(r).y],time:r.time,mode:r.mode,obstacles:snap(r).obstacles};
});

await test('charge_locks_direction_warning_and_endpoint_before_player_dodge',()=>{
 const f=fixture(),{r,b,p}=f,lock=locked(b),beforeHP=p.hp;assert.equal(f.warning.shape,'capsule');assert.equal(f.warning.r,b.attackRadius);assert.equal(f.warning.attackSerial,b.attackSerial);
 advance(r,.60,{input:{x:0,y:1}});assert.ok(p.y>900+100);assert.deepEqual(locked(b),lock);const current=r.effects.find(e=>e.type==='guardian-warning');assert.ok(current);for(const k of Object.keys(lock))if(k in current)assert.equal(current[k],lock[k]);
 until(r,()=>b.mode==='recover');assert.equal(p.hp,beforeHP);near(b.x,lock.endX);near(b.y,lock.endY);
 return {lock,warning:f.warning,playerDodgeY:p.y,damage:beforeHP-p.hp,actualEnd:[b.x,b.y],fixtureEdits:f.fixtureEdits};
});

await test('capsule_side_and_both_end_caps_match_plus_minus_epsilon',()=>{
 const cases=[];
 for(const part of ['side','start-cap','end-cap'])for(const inside of [true,false]){
  const {r,b,p,warning}=fixture();const reach=warning.r+p.r+(inside?-EPS:EPS);
  if(part==='side'){p.x=(warning.startX+warning.endX)/2;p.y=warning.startY+reach;}
  else if(part==='start-cap'){p.x=warning.startX-reach;p.y=warning.startY;}
  else{p.x=warning.endX+reach;p.y=warning.endY;}
  const before=p.hp;until(r,()=>b.mode==='recover');const damage=before-p.hp;assert.equal(damage,inside?b.damage:0,part+' '+inside);
  const impact=r.effects.find(e=>e.type==='guardian-impact'&&e.attackSerial===warning.attackSerial);assert.ok(impact);assert.equal(impact.shape,'capsule');assert.equal(impact.r,warning.r);near(impact.endX,warning.endX);near(impact.endY,warning.endY);
  cases.push({part,inside,epsilon:EPS,playerR:p.r,visibleRadius:warning.r,damage,playerXY:[p.x,p.y],start:[warning.startX,warning.startY],end:[warning.endX,warning.endY]});
 }
 return {method:'Place independent known inside/outside points on the actual emitted axis-aligned capsule; call real simulation through the whole charge. No production distance predicate is copied.',cases};
});

await test('charge_cannot_damage_twice_even_if_fixture_removes_invulnerability',()=>{
 const {r,b,p,warning}=fixture();p.x=(warning.startX+warning.endX)/2;p.y=warning.startY;const before=p.hp;
 until(r,()=>b.mode==='recover',5,{before:()=>{p.invuln=0;}});assert.equal(before-p.hp,b.damage);assert.equal(b.attackHit,true);
 return {invulnerabilitySuppressedForStressOnly:true,damage:before-p.hp,attackSerial:b.attackSerial,attackHit:b.attackHit};
});

await test('relative_sweep_catches_player_crossing_between_substep_endpoints',()=>{
 const {r,b,p}=fixture();p.y=1100;until(r,()=>b.mode==='charge'&&b.attackT>=.15);p.x=b.x;p.y=b.y-60;p.speed=12000;p.invuln=0;const before={hp:p.hp,x:p.x,y:p.y,bossX:b.x,bossY:b.y};
 r.step(1/60,{x:0,y:1});assert.ok(p.y>b.y+100);assert.equal(before.hp-p.hp,b.damage);assert.equal(b.attackHit,true);
 return {syntheticExtremeSpeedOnly:12000,reason:'Both actor substep endpoints are outside the visible capsule while the actual relative trajectory crosses it. This is robustness stress, not a playable speed claim.',before,after:{hp:p.hp,x:p.x,y:p.y,bossX:b.x,bossY:b.y},damage:before.hp-p.hp};
});

await test('solid_rock_clips_the_warning_and_actual_straight_dash_consistently',()=>{
 const {r,b,p,warning}=fixture('charge',{obstacles:[{x:780,y:900,r:20}],bx:600,by:900,px:840,py:900});assert.equal(b.attackKind,'charge');assert.ok(warning.endX<780);assert.ok(warning.endX-warning.startX<LEVEL_RULES.guardian.chargeLength);
 const before=p.hp,frames=[];until(r,()=>b.mode==='recover',5,{dt:.01,before:()=>{frames.push([b.x,b.y]);assert.ok(r._legal(b.x,b.y,b.r));}});assert.ok(r._legal(b.x,b.y,b.r));near(b.x,warning.endX);near(b.y,warning.endY);assert.equal(p.hp,before);
 return {warning,actualEnd:[b.x,b.y],sampledPositions:frames,damage:before-p.hp,obstacle:r.obstacles[0]};
});

await test('world_edge_clips_dash_foot_position_without_sliding_or_tunnelling',()=>{
 const {r,b,warning}=fixture('charge',{bx:1280,by:900,px:1500,py:900});assert.equal(b.attackKind,'charge');assert.ok(warning.endX<1536-b.r-8+.001);until(r,()=>b.mode==='recover',5,{dt:.01,before:()=>assert.ok(r._legal(b.x,b.y,b.r))});near(b.x,warning.endX);near(b.y,warning.endY);assert.ok(r._legal(b.x,b.y,b.r));
 return {worldWidth:r.width,bossR:b.r,warningEnd:[warning.endX,warning.endY],actualEnd:[b.x,b.y]};
});

await test('blocked_short_charge_becomes_one_readable_stomp_not_zero_length_dash',()=>{
 const {r,b,p,warning}=fixture('charge',{obstacles:[{x:670,y:900,r:20}],px:800});assert.equal(b.attackKind,'stomp');assert.equal(warning.shape,'circle');assert.equal(warning.r,LEVEL_RULES.guardian.attackRadius);const before=p.hp;until(r,()=>b.mode==='recover');assert.equal(p.hp,before);
 return {attackKind:b.attackKind,warning,damage:before-p.hp,recoverDuration:b.phaseDuration};
});

await test('stomp_circle_boundary_and_locked_center_match_actual_damage',()=>{
 const cases=[];for(const inside of [true,false]){const {r,b,p,warning}=fixture('stomp',{px:700});p.x=warning.warnX+warning.r+p.r+(inside?-EPS:EPS);p.y=warning.warnY;const center=[b.x,b.y],before=p.hp;until(r,()=>b.mode==='recover');assert.deepEqual([b.x,b.y],center);assert.equal(before-p.hp,inside?b.damage:0);const impact=r.effects.find(e=>e.type==='guardian-impact');assert.ok(impact);assert.equal(impact.shape,'circle');assert.equal(impact.r,warning.r);near(impact.x,warning.warnX);near(impact.y,warning.warnY);cases.push({inside,epsilon:EPS,warning,playerXY:[p.x,p.y],damage:before-p.hp});}
 return {cases};
});

await test('real_attack_sequence_alternates_charge_stomp_with_unique_serials',()=>{
 const {r,b}=fixture();const seen=[];until(r,()=>seen.length===4,25,{dt:.01,before:()=>{if(b.mode==='windup'&&!seen.some(e=>e.serial===b.attackSerial))seen.push({serial:b.attackSerial,kind:b.attackKind,windup:b.phaseDuration,radius:b.attackRadius,start:[b.startX,b.startY],end:[b.endX,b.endY]});}});assert.deepEqual(seen.map(x=>x.kind),['charge','stomp','charge','stomp']);assert.deepEqual(seen.map(x=>x.serial),[1,2,3,4]);
 return {sequence:seen};
});

await test('recover_is_a_real_one_second_melee_counter_window_not_major_stagger',()=>{
 const cases=[];for(const kind of ['charge','stomp']){
  const {r,b,p}=fixture(kind,{px:kind==='stomp'?700:840});until(r,()=>b.mode==='recover');const entered=r.time,duration=b.phaseDuration,serial=b.attackSerial,origin=[b.x,b.y];p.x=b.x-80;p.y=b.y;p.attackCooldown=0;p.attackT=-1;const hp=b.hp;assert.equal(r.attack(),true);const aid=p.attackId;advance(r,.22);assert.equal(b.hp,hp-r.stats.damage);assert.equal(b.mode,'recover');assert.equal(b.attackSerial,serial);assert.equal(b.staggerT,0);assert.equal(b.knockT,0);assert.deepEqual([b.x,b.y],origin);
  advance(r,Math.max(0,duration-.22-.002));assert.equal(b.mode,'recover');until(r,()=>b.mode!=='recover',.02);assert.ok(r.time-entered>=duration-1e-7);assert.ok(r.time-entered<=duration+.002);cases.push({kind,entered,duration,meleeAttackId:aid,bossBeforeHP:hp,bossAfterHP:b.hp,stagger:b.staggerT,knock:b.knockT,actualExitAge:r.time-entered});
 }
 return {cases};
});

await test('hitting_major_during_windup_does_not_cancel_or_retarget_warning',()=>{
 const {r,b,p,warning}=fixture();const lock=locked(b);p.x=b.x-80;p.y=b.y;p.attackCooldown=0;p.attackT=-1;const hp=b.hp;assert.equal(r.attack(),true);advance(r,.22);assert.equal(b.hp,hp-r.stats.damage);assert.equal(b.mode,'windup');assert.deepEqual(locked(b),lock);assert.equal(b.staggerT,0);assert.equal(b.knockT,0);const active=r.effects.find(e=>e.type==='guardian-warning'&&e.attackSerial===lock.attackSerial);assert.ok(active);for(const k of ['startX','startY','endX','endY','dirX','dirY','r','shape'])assert.equal(active[k],warning[k]);
 return {beforeHP:hp,afterHP:b.hp,warningStillActive:true,lock,meleeAttackId:p.attackId};
});

await test('trial_requires_actual_boss_kill_and_clears_its_warning_on_victory',()=>{
 const {r,b,p}=fixture();p.x=b.x-80;p.y=b.y;p.attackCooldown=0;p.attackT=-1;b.hp=r.stats.damage;assert.equal(r.attack(),true);advance(r,.219);assert.equal(r.phase,'play');r.step(.001,{});assert.equal(r.phase,'won');assert.equal(r.kills,1);assert.equal(r.result.mode,'guardian-trial');assert.ok(r.encounters.guardianDefeatedAt>0);assert.ok(!r.effects.some(e=>e.enemyId===b.id&&(e.type==='warning'||e.type.startsWith('guardian-'))));
 return {explicitFixtureBossHP:r.stats.damage,phase:r.phase,result:r.result,guardianDefeatedAt:r.encounters.guardianDefeatedAt};
});

await test('real_stomp_can_defeat_trial_and_official_restart_recovers_it',()=>{
 const {r,b,p}=fixture('stomp',{px:700});p.x=b.warnX;p.y=b.warnY;p.hp=1;p.invuln=0;until(r,()=>r.phase==='lost',3);assert.equal(p.hp,0);assert.equal(r.result.mode,'guardian-trial');const lost=copy(r.result);r.restart(seed);assert.equal(r.mode,'guardian-trial');assert.equal(r.phase,'play');assert.equal(r.time,0);assert.equal(boss(r).hp,130);assert.equal(r.player.hp,r.player.maxHp);assert.equal(r.player.level,7);
 return {syntheticPlayerHPBeforeHit:1,lostResult:lost,restarted:{mode:r.mode,time:r.time,hp:r.player.hp,bossHP:boss(r).hp,level:r.player.level}};
});

await test('trial_time_does_not_grant_victory_or_spawn_story_waves',()=>{
 const r=new ForestRun({seed,mode:'guardian-trial'});r.player.invuln=1e6;r.player.attackCooldown=1e6;advance(r,180,{dt:.1});assert.equal(r.phase,'play');assert.equal(r.enemies.length,1);assert.equal(boss(r).hp,130);assert.equal(r.eliteSpawned,false);assert.equal(r.eliteDefeated,false);assert.equal(r.encounters.guardianSpawnedAt,0);
 return {explicitFixtureProtection:true,time:r.time,phase:r.phase,bossHP:boss(r).hp,enemyCount:r.enemies.length,encounters:r.encounters};
});

await test('story_guardian_still_requires_both_150_seconds_and_elite_defeat',()=>{
 assert.equal(LEVEL_RULES.eliteAt,65);assert.equal(LEVEL_RULES.guardianAt,150);
 const early=freshStory();advance(early,65.01,{dt:.05});const elite=early.enemies.find(e=>e.elite);assert.ok(elite);early._damageEnemy(elite,elite.hp,1,0,'melee',1);advance(early,149.99-early.time,{dt:.05});assert.equal(early.bossSpawned,false);advance(early,.02,{dt:.001});assert.equal(early.bossSpawned,true);assert.ok(early.encounters.guardianSpawnedAt>=150);
 const late=freshStory();advance(late,150.1,{dt:.05});assert.equal(late.eliteSpawned,true);assert.equal(late.eliteDefeated,false);assert.equal(late.bossSpawned,false);const live=late.enemies.find(e=>e.elite);assert.ok(live);late._damageEnemy(live,live.hp,1,0,'melee',1);late.step(.001,{});assert.equal(late.bossSpawned,true);assert.ok(late.encounters.guardianSpawnedAt>=150);
 const numeric=new ForestRun(seed),invalid=new ForestRun({seed,mode:'invalid'});assert.equal(numeric.mode,'story');assert.equal(invalid.mode,'story');assert.equal(numeric.player.level,1);assert.equal(invalid.bossSpawned,false);
 return {fixtureEdits:['very long player invulnerability and disabled automatic melee preserve living enemies while clock advances','elite is defeated only through real damage API at the desired boundary'],earlyDefeatSpawnAt:early.encounters.guardianSpawnedAt,lateDefeatSpawnAt:late.encounters.guardianSpawnedAt,constants:{eliteAt:LEVEL_RULES.eliteAt,guardianAt:LEVEL_RULES.guardianAt},numericAndInvalidModesRemainStory:true};
});

await test('nonplay_upgrade_gate_freezes_every_guardian_phase_and_then_resumes',()=>{
 const cases=[];for(const phase of ['windup','charge','recover','stomp-windup']){
  const {r,b}=fixture(phase==='stomp-windup'?'stomp':'charge');if(phase==='charge')until(r,()=>b.mode==='charge');if(phase==='recover')until(r,()=>b.mode==='recover');r.phase='upgrade';r.levelChoices=[{id:'guard',title:'synthetic gate choice'}];const before=snap(r);for(let i=0;i<5;i++)r.step(.15,{x:1,y:1});assert.deepEqual(snap(r),before);assert.equal(r.choose('guard'),true);const time=r.time;r.step(.001,{});assert.ok(r.time>time);cases.push({phase,bossMode:before.boss.mode,attackKind:before.boss.attackKind,attackSerial:before.boss.attackSerial,frozenTime:time,resumedTime:r.time});
 }
 return {purpose:'Explicit synthetic phase gate only; native pause button is validated separately by parent',cases};
});

function ordinary(Run){const r=new Run({seed});r.setObstacles([]);r._spawn('shroom');const e=r.enemies[0];Object.assign(e,{x:r.player.x+65,y:r.player.y,hp:20,maxHp:20,speed:0,spawnT:0});r.effects=[];r.numbers=[];r.player.attackCooldown=0;r.player.invuln=999;return{r,e};}
await test('approved_F25_ordinary_melee_timing_and_reaction_are_unchanged',()=>{
 const traces=[];for(const Run of [OldRun,ForestRun]){const {r,e}=ordinary(Run);assert.equal(r.attack(),true);advance(r,.219);assert.equal(e.hp,20);r.step(.001,{});assert.equal(e.hp,18);assert.ok(e.staggerT>0);const atHit={hp:e.hp,attackId:r.player.attackId,impact:r.effects.filter(e=>e.type==='impact').map(e=>({source:e.source,attackId:e.attackId,damage:e.damage,enemyId:e.enemyId}))};advance(r,.051);const knocked=Math.hypot(e.x-(r.player.x+65),e.y-r.player.y);near(knocked,15,1e-6);advance(r,.30);assert.equal(r.player.attackT,-1);traces.push({atHit,knocked,attackT:r.player.attackT,stagger:e.staggerT,knockT:e.knockT});}assert.deepEqual(traces[1],traces[0]);return{baselineF25SHA256:report.baselineF25SHA256,traces};
});

await test('approved_F25_instant_pulse_radius_damage_tail_and_cooldown_are_unchanged',()=>{
 const traces=[];for(const Run of [OldRun,ForestRun]){const {r,e}=ordinary(Run);r.player.attackCooldown=1e6;const x=e.x,y=e.y;assert.equal(r.pulse(),true);assert.equal(e.hp,17);near(Math.hypot(e.x-x,e.y-y),15);assert.equal(e.staggerT,0);assert.equal(e.knockT,0);assert.equal(r.pulse(),false);const pulse=r.effects.find(e=>e.type==='pulse');assert.equal(pulse.duration,1.35);assert.equal(pulse.r,188);advance(r,1.34);assert.equal(e.hp,17);assert.ok(r.effects.some(e=>e.type==='pulse'));advance(r,.02);assert.ok(!r.effects.some(e=>e.type==='pulse'));traces.push({enemyHP:e.hp,instantDistance:15,pulseDuration:pulse.duration,pulseRadius:pulse.r,pulseInterval:r.stats.pulseInterval,pulseDamage:r.stats.pulseDamage,pulseCooldown:r.player.pulseCooldown});}assert.deepEqual(traces[1],traces[0]);return{baselineF25SHA256:report.baselineF25SHA256,traces};
});

report.sourceUnchangedDuringRun=sha(fs.readFileSync(FILE))===report.sourceSHA256;
report.passed=report.tests.filter(t=>t.passed).length;report.failed=report.tests.filter(t=>!t.passed).length;report.status=report.failed===0&&report.sourceUnchangedDuringRun?'passed':'failed';
report.normalNativeVictoryOrLossClaim=false;report.notes=['All CPU actor/HP/speed/cooldown changes are labelled synthetic fixtures. Official trial construction itself is a supported product mode, not a simulated story completion.','No browser, image/audio assertions, user-input recording, or physical-device performance is inferred.','Expected collision boundary points are independent known inside/outside placements on emitted geometry; production distance/clipping predicates are not reimplemented.'];
fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,passed:report.passed,failed:report.failed,sourceSHA256:report.sourceSHA256,sourceUnchangedDuringRun:report.sourceUnchangedDuringRun,failures:report.tests.filter(t=>!t.passed).map(t=>({name:t.name,error:t.error}))},null,2));
if(report.status!=='passed')process.exitCode=1;
