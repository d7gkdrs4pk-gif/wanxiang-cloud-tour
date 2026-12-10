import assert from 'node:assert/strict';
import test from 'node:test';
import {createCardBattle} from '../atelier/card-battle.js';
import {createCampaignBattle} from '../atelier/equipment-runs.js';
import {createChapterJournal} from '../atelier/chapter-journal.js';

const shapes = ['pierce','fan','return'];
const modifiers = ['linger','split','focus'];
const dt = 1/60;
const idle = {x:0,y:0};

function stepFrames(run, frames, input = idle) {
  for(let i=0;i<frames;i++)run.step(dt, input);
}

function seekChoice(run) {
  for(let i=0;i<60*35 && run.phase==='play';i++)run.step(dt);
  assert.equal(run.phase,'card-choice');
  return run.snapshot().cards;
}

function quietField(options={}) {
  const run=createCardBattle({seed:60103,obstacles:[],...options});
  run.enemies=[];
  run._spawnClock=Infinity;
  run.packClock.nextAt=Infinity;
  run._autoCooldown=Infinity;
  return run;
}

function chooseBuild(run, ids) {
  for(const id of ids) {
    assert.ok(seekChoice(run).offers.includes(id),id);
    assert.equal(run.chooseCard(id),true);
  }
}

function target(run,x,y,hp=1000) {
  const e=run._spawnMob({x:run.player.x+x,y:run.player.y+y},'mote');
  assert.ok(e,'fixture mob spawns');
  Object.assign(e,{hp,maxHp:hp,speed:0,spawnT:0});
  return e;
}

// The actual staff does its own aiming, release and collision. Stop the next
// automatic windup after the observed first volley to separate return hits,
// fragments and delayed ground ticks belonging to this one cast.
function oneVolley(run, frames=150, move=()=>idle) {
  const before=run.stats.casts, seen=[];
  let last=run.events.at(-1)?.id??0, peakProjectiles=0,peakZones=0,peakShards=0;
  run._autoCooldown=0;
  for(let i=0;i<frames;i++) {
    run.step(dt,move(i));
    if(run.stats.casts>before)run._autoCooldown=Infinity;
    const fresh=run.events.filter(event=>event.id>last);
    if(fresh.length)last=fresh.at(-1).id;
    seen.push(...fresh);
    const snapshot=run.snapshot();
    peakProjectiles=Math.max(peakProjectiles,snapshot.projectiles.length);
    peakShards=Math.max(peakShards,snapshot.projectiles.filter(p=>p.cardShard).length);
    peakZones=Math.max(peakZones,snapshot.cards.zones.length);
  }
  assert.equal(run.stats.casts,before+1);
  return {seen,hits:seen.filter(e=>e.type==='enemyHurt'),peakProjectiles,peakZones,peakShards};
}

function sample(ids,points,options={}) {
  const run=quietField(options);chooseBuild(run,ids);
  const enemies=points.map(([x,y])=>target(run,x,y));
  const shot=oneVolley(run);
  const damage=enemies.map(e=>+(e.maxHp-e.hp).toFixed(3));
  return {...shot,damage,total:+damage.reduce((a,b)=>a+b,0).toFixed(3)};
}

test('W.19.2 chapter-one combat and the stock control match through the first earned upgrade',()=>{
  const options={seed:60103,chapter:1,starter:'ice'};
  const official=createCampaignBattle(options,false), experiment=createCardBattle(options);
  const control=createCardBattle({...options,control:true});
  for(const run of [control,experiment]){
    assert.deepEqual(run.bounds,official.bounds);
    assert.deepEqual(run.obstacles,official.obstacles);
    assert.deepEqual(run.enemies,official.enemies);
    assert.deepEqual(run.spellChain,['ice']);
    assert.equal(run.castInterval(['ice']),official.castInterval(['ice']));
    assert.equal(run.snapshot().chapterInfo.number,1);
  }
  // Use actual drops and the first paid campaign upgrade as the cutoff.
  // All three fixtures use ordinary chapter-one input and spawn rules.
  let sawTwoSwords=false, lastComparedExperimentFrame=0;
  for(let f=0;f<60*60 && official.phase==='play';f++){
    const t=f*dt, move={x:Math.cos(.34*t),y:.37*Math.sin(.68*t)};
    official.step(dt,move);control.step(dt,move);experiment.step(dt,move);
    for(const run of [control,experiment]){
      if(run.phase!=='play')continue;
      if(run===experiment)lastComparedExperimentFrame=f+1;
      // In the menu-opening tick W.19.2 stops input and publishes its menu.
      // Enemy, projectile, damage, and contact state still match on that tick.
      for(const field of ['enemies','projectiles','stats','rangedShots','areas']){
        assert.deepEqual(run[field],official[field],field+' @ '+f);
      }
      if(official.phase==='play'){
        assert.deepEqual(run.player,official.player);
        assert.deepEqual(run.events,official.events);
        assert.deepEqual(run.progress,official.progress);
      }
    }
    if(!sawTwoSwords && official.projectiles.length===2){
      const [left,right]=official.projectiles;
      for(const p of [left,right]){
        assert.equal(p.kind,'sword');assert.equal(p.carrier,'ice');
        assert.equal(p.damage,1.8);assert.equal(p.speed,12);
      }
      assert.notEqual(left.id,right.id);assert.notEqual(left.targetId,right.targetId);
      assert.equal(left.castId,right.castId);
      sawTwoSwords=true;
    }
  }
  assert.ok(sawTwoSwords);
  assert.ok(lastComparedExperimentFrame>=500);
  assert.equal(experiment.phase,'card-choice');
  assert.equal(official.phase,'upgrade');
  assert.equal(official.progress.level,2);
  assert.equal(control.progress.level,2);
  assert.equal(control.phase,'play');
  assert.ok(official.stats.frostHits>=30 && official.stats.kills>=10);
});

test('both three-way offers freeze the whole fight, reject wrong and repeated taps, and reset on restart',()=>{
  const run=quietField(), originalObstacles=structuredClone(run.obstacles);
  assert.equal(run.chooseCard('pierce'),false);
  const expected=[];
  for(const [group,id,bad] of [[shapes,'return','split'],[modifiers,'focus','fan']]) {
    const cards=seekChoice(run);
    assert.deepEqual(new Set(cards.offers),new Set(group));
    const before=run.snapshot();
    assert.equal(run.chooseCard(bad),false);
    assert.equal(run.chooseCard('typo'),false);
    assert.equal(run.requestCombo(),false);
    stepFrames(run,160,{x:1,y:0});
    const frozen=run.snapshot();
    for(const key of ['time','enemies','projectiles','player','cards','stats'])assert.deepEqual(frozen[key],before[key],key);
    assert.equal(run.chooseCard(id),true);
    expected.push(id);
    assert.equal(run.chooseCard(id),false);
    assert.deepEqual(run.snapshot().cards.picks,expected);
    assert.equal(run.phase,'play');
    const x=run.player.x;
    stepFrames(run,20,{x:1,y:0});
    assert.ok(run.player.x>x+.1);
  }
  assert.equal(run.retire(),true);
  const fresh=run.restart();
  assert.deepEqual(run.obstacles,originalObstacles);
  assert.equal(fresh.phase,'play');
  assert.equal(fresh.time,0);
  assert.deepEqual(fresh.cards.picks,[]);
  assert.deepEqual(fresh.cards.zones,[]);
  assert.equal(fresh.projectiles.length,0);
  assert.equal(fresh.stats.casts,0);
  assert.equal(run.chooseCard('focus'),false);
  assert.equal(run.progress.level,1);
  run.enemies=[];run._spawnClock=run.packClock.nextAt=Infinity;
  assert.deepEqual(new Set(seekChoice(run).offers),new Set(shapes));
});

test('all nine recipes can be selected; each volley inflicts real ice damage and then frees its field objects',()=>{
  for(const shape of shapes)for(const mod of modifiers) {
    const run=quietField();chooseBuild(run,[shape,mod]);
    const e=target(run,2.4,0);
    const {hits,peakProjectiles,peakShards,peakZones}=oneVolley(run,200);
    assert.ok(e.hp<e.maxHp && hits.some(h=>h.enemyId===e.id),shape+' / '+mod);
    assert.ok(run.stats.freezes>0);
    assert.ok(peakProjectiles<=24 && peakShards<=8 && peakZones<=4);
    assert.equal(run.snapshot().projectiles.length,0);
    assert.equal(run.snapshot().cards.zones.length,0);
    assert.deepEqual(run.snapshot().cards.picks,[shape,mod]);
  }
});

test('survival endpoints, simultaneous XP thresholds and existing story receipts stay independent',()=>{
  const run=quietField();
  // Award more than both prices in one tick; never stack both menus.
  run.progress.xp=1000;
  run._checkLevel();
  assert.deepEqual(new Set(seekChoice(run).offers),new Set(shapes));
  assert.ok(run.chooseCard('fan'));
  const firstAt=run.time;
  while(run.phase==='play' && run.time-firstAt<32)run.step(dt);
  assert.equal(run.phase,'card-choice');
  assert.ok(run.time-firstAt>=6.99);
  assert.ok(run.chooseCard('linger'));
  for(let i=0;i<60*75 && run.phase==='play';i++)run.step(dt);
  assert.equal(run.phase,'won');
  assert.equal(run.snapshot().cards.completed,true);
  assert.deepEqual(run.snapshot().cards.picks,['fan','linger']);
  assert.equal(run.chooseCard('split'),false);
  const data=new Map([1,2].map(ch=>['wanxiang.wizard.chapters.v1.run.old'+ch,
    JSON.stringify({chapter:ch,outcome:'won',experiment:false})]));
  const storage={
    get length(){return data.size;},
    key(i){return [...data.keys()][i]??null;},
    getItem(k){return data.get(k)??null;},
    setItem(k,v){data.set(k,v);}
  };
  const journal=createChapterJournal(storage), receipts=[...data], before=journal.view();
  assert.equal(before.comboAwakened,true);
  assert.equal(run.snapshot().practice,true);
  assert.deepEqual(journal.settle('cards-c1',run.snapshot()),before);
  assert.deepEqual([...data],receipts);
  const failed=quietField(), foe=target(failed,1,0);
  failed._hurtPlayer(999,foe,'contact',foe.id);
  assert.equal(failed.phase,'lost');
  assert.equal(failed.snapshot().cards.completed,false);
  assert.equal(failed.restart().phase,'play');
});

test('a charged escape bell still absorbs contact while the selected ice sword is live',()=>{
  const run=quietField();
  chooseBuild(run,['pierce','focus']);
  Object.assign(run.fieldRelic,{id:'escape-bell',charged:true});
  const enemy=target(run,1.4,0), startHp=run.player.hp;
  assert.ok(run._hurtPlayer(5,enemy,'contact',enemy.id));
  assert.equal(run.player.hp,startHp);
  assert.equal(run.fieldRelic.charged,false);
  assert.equal(run.fieldRelic.blocks,1);
  assert.ok(oneVolley(run).hits.some(hit=>hit.enemyId===enemy.id));
  assert.deepEqual(run.snapshot().cards.picks,['pierce','focus']);
});

test('solid geometry blocks every form and prevents secondaries from appearing behind the wall',()=>{
  for(const shape of shapes)for(const mod of modifiers) {
    const run=quietField({obstacles:[{id:'wall',x:2,y:2.3,r:.94}]});
    chooseBuild(run,[shape,mod]);
    const hidden=target(run,3.4,0);
    run._autoCooldown=0;
    stepFrames(run,150);
    assert.equal(hidden.hp,hidden.maxHp,shape+' / '+mod);
    assert.equal(run.stats.spellHits,0);
  }
});

const lane=[[2.2,0],[3.55,0],[5.0,0],[6.35,0]];
const wings=[[2.2,0],[3.4,-1.17],[3.4,1.17]];
const cluster=[[2.2,0],[2.65,.48],[2.65,-.48],[3.04,.27],[3.04,-.27]];

test('holding a line and intercepting a broad front reward different shapes',()=>{
  const pierceLine=sample(['pierce'],lane),fanLine=sample(['fan'],lane);
  const pierceWide=sample(['pierce'],wings),fanWide=sample(['fan'],wings);
  assert.equal(pierceLine.damage.filter(Boolean).length,3);
  assert.equal(fanLine.damage.filter(Boolean).length,1);
  assert.equal(pierceWide.damage.filter(Boolean).length,1);
  assert.equal(fanWide.damage.filter(Boolean).length,3);
  assert.ok(pierceLine.total>fanLine.total && fanWide.total>pierceWide.total);
  assert.equal(sample(['fan'],[[.75,0]]).hits.length,2);
  const rebound=sample(['return'],lane.slice(0,2));
  assert.equal(rebound.hits.length,4);
  for(const id of new Set(rebound.hits.map(e=>e.enemyId)))assert.equal(rebound.hits.filter(h=>h.enemyId===id).length,2);
});

test('one attack can paint one patch or burst into two terminal fragments; a focused shot trades cadence for impact',()=>{
  for(const shape of shapes) {
    const dot=sample([shape,'linger'],cluster);
    assert.equal(dot.peakZones,1);
    assert.equal(dot.peakShards,0);
    const fieldHits=dot.hits.filter(h=>h.cardZone);
    assert.deepEqual(new Set(fieldHits.map(h=>h.pulseIndex)),new Set([1,2]));
    for(const n of [1,2])assert.ok(fieldHits.filter(h=>h.pulseIndex===n).length<=3);
    const split=sample([shape,'split'],cluster);
    assert.equal(split.peakShards,2);
    assert.equal(split.peakZones,0);
    const shardHits=split.hits.filter(h=>h.cardShard);
    assert.equal(shardHits.length,2);
    assert.equal(new Set(shardHits.map(h=>h.projectileId)).size,shardHits.length);
    const base=sample([shape],[[2.2,0]]), focused=sample([shape,'focus'],[[2.2,0]]);
    assert.ok(focused.hits[0].damage>base.hits[0].damage*1.65);
    const gaps=[];
    for(const ids of [[shape],[shape,'focus']]){
      const run=quietField();
      chooseBuild(run,ids);
      target(run,3.1,0,10000);
      run._autoCooldown=0;
      const releases=[];
      let seq=run.events.at(-1)?.id??0;
      for(let i=0;i<360&&releases.length<3;i++){
        run.step(dt);
        for(const e of run.events)if(e.id>seq){seq=e.id;if(e.type==='spellCast')releases.push(e.time);}
      }
      assert.equal(releases.length,3);
      gaps.push(releases[2]-releases[1]);
    }
    assert.ok(gaps[1]>=1.34*gaps[0],shape+' '+gaps);
  }
});

test('a legal cast followed by movement shifts the real return path',()=>{
  function intercept(moving){
    const run=quietField();chooseBuild(run,['return']);
    // The nearer foe fixes the outgoing cast due east. The offset foe starts
    // outside that trajectory; only a return toward the moving caster reaches it.
    const anchor=target(run,2.2,0), flank=target(run,3.6,1.07);
    const {hits}=oneVolley(run,170,i=>moving && i>=24 ? {x:0,y:1}:idle);
    return {anchorHits:hits.filter(h=>h.enemyId===anchor.id).length,flankHits:hits.filter(h=>h.enemyId===flank.id).length};
  }
  const still=intercept(false), sidestep=intercept(true);
  assert.equal(still.anchorHits,2);
  assert.equal(still.flankHits,0);
  assert.equal(sidestep.flankHits,1);
});

test('sustained casting in a thick group keeps secondary, zone and projectile counts bounded',()=>{
  for(const mod of ['split','linger']){
    const run=quietField();chooseBuild(run,['fan',mod]);
    for(let row=0;row<3;row++)for(let col=-2;col<=2;col++)target(run,2.8+.42*row,.56*col,100000);
    const stop=run.time+23;
    run._autoCooldown=0;
    let seq=run.events.at(-1)?.id??0,casts=0;
    const secondaryByCast=new Map();
    while(run.time<stop && run.phase==='play'){
      run.step(dt);
      for(const e of run.events)if(e.id>seq){
        seq=e.id;
        if(e.type==='spellCast')casts++;
        if(e.type==='spellShot' && e.cardShard)secondaryByCast.set(e.castId,1+(secondaryByCast.get(e.castId)??0));
      }
      const snapshot=run.snapshot();
      assert.ok(snapshot.projectiles.length<=24);
      assert.ok(snapshot.projectiles.filter(p=>p.cardShard).length<=8);
      assert.ok(snapshot.cards.zones.length<=4);
    }
    assert.ok(casts>15);
    if(mod==='split'){
      assert.ok(secondaryByCast.size>10);
      for(const n of secondaryByCast.values())assert.ok(n<=2);
    }
    run._autoCooldown=Infinity;
    // No pending windup may release a new cast in the drain interval.
    run._pendingAuto=null;
    stepFrames(run,195);
    assert.equal(run.snapshot().projectiles.length,0);
    assert.equal(run.snapshot().cards.zones.length,0);
  }
});

test('burst stress reaches the object ceilings, drains, and permits the next ordinary auto attack',()=>{
  for(const mod of ['linger','split']){
    const run=quietField();
    chooseBuild(run,['fan',mod]);
    // Live, separated enemy bodies. Push more releases than human input can
    // produce within one update, without increasing the normal object budget.
    for(const [x,y] of cluster)target(run,x,y,10000);
    const burst=()=>{
      for(let i=0;i<40;i++)run._releaseAuto({payload:run._payload(run.spell,++run._castSerial)});
    };
    burst();
    assert.equal(run.snapshot().projectiles.length,24);
    let peakShards=0,peakZones=0;
    for(let i=0;i<110;i++){
      run._autoCooldown=Infinity;
      if(i===30 || i===60)burst();
      run.step(dt);
      const s=run.snapshot();
      assert.ok(s.projectiles.length<=24);
      peakShards=Math.max(peakShards,s.projectiles.filter(p=>p.cardShard).length);
      peakZones=Math.max(peakZones,s.cards.zones.length);
    }
    assert.ok(peakShards<=8 && peakZones<=4);
    if(mod==='linger')assert.equal(peakZones,4);
    stepFrames(run,170);
    assert.equal(run.snapshot().cards.zones.length,0);
    assert.equal(run.snapshot().projectiles.length,0);
    assert.ok(oneVolley(run).hits.length>0);
  }
  const run=quietField();
  chooseBuild(run,['pierce','split']);
  for(const [x,y] of cluster)target(run,x,y);
  for(let cast=0;cast<6;cast++)run._releaseAuto({payload:run._payload(run.spell,++run._castSerial)});
  run._autoCooldown=Infinity;
  stepFrames(run,70);
  assert.equal(run.snapshot().cards.counters.peakShards,8);
});

test('shots already in flight and live enemies freeze at a paid level-up and resume across both menus',()=>{
  const run=quietField();
  const foe=target(run,4.6,0,1000);
  run._autoCooldown=0;
  const picks=['return','focus'];
  for(const [index,id] of picks.entries()){
    for(let i=0;i<1500;i++){
      run.step(dt);
      const shot=run.snapshot().projectiles[0];
      if(shot && (!index || (shot.cardForm==='return' && run.time-run.lastPickAt>=7)))break;
    }
    const beforeXp=run.progress.nextXp;
    run.progress.xp=beforeXp;
    run.step(dt);
    assert.equal(run.phase,'card-choice');
    const before=run.snapshot();
    assert.ok(before.projectiles.length>0 && before.enemies.some(e=>e.id===foe.id && !e.dead));
    stepFrames(run,120,{x:-1,y:.4});
    assert.deepEqual(run.snapshot().projectiles,before.projectiles);
    assert.deepEqual(run.snapshot().enemies,before.enemies);
    assert.equal(run.time,before.time);
    assert.equal(run.player.hp,before.player.hp);
    assert.equal(run.stats.actualDamage,before.stats.actualDamage);
    assert.ok(run.chooseCard(id));
    const x=run.player.x;
    stepFrames(run,25,{x:-1,y:0});
    assert.ok(run.player.x<x);
    const continued=run.snapshot().projectiles.some(p=>before.projectiles.some(old=>old.id===p.id && p.age>old.age));
    assert.ok(run.stats.actualDamage>before.stats.actualDamage || continued);
  }
});
