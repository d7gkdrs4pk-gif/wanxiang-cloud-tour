import assert from 'node:assert/strict';
import test from 'node:test';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';

const dt=1/60;
function setup({refinedIce=true,rank=2,chain=['ice'],boss=false,knownSpells=['wind','fire']}={}) {
  const run=createGrimoireBattle({obstacles:[],knownSpells,refinedIce});
  const guard=run.exploration.seals[0].guardians[0];
  run.enemies=[guard];
  Object.assign(run.player,{x:0,y:0});
  Object.assign(guard,{x:3,y:0,wardActive:true});
  let first=guard;
  if (boss) {
    assert.ok(run._beginWardBoss());
    first=run.enemies.find(e=>e.elite);
    Object.assign(first,{x:3,y:0});
    guard.wardActive=false;
    run.enemies=[first];
  }
  const mob=run._spawnMob({x:0,y:2},'mote');
  run.progress.ranks.ice=rank;
  assert.ok(run.setSpellChain(chain));
  return {run,first,mob};
}

function windup(run) {
  assert.ok(run._beginAuto());
  return run._pendingAuto;
}

function release(run,ticket=windup(run)) {
  run._pendingAuto=null;
  assert.ok(run._releaseAuto(ticket));
  return run.projectiles;
}

function land(run) {
  for(let frame=0;frame<120 && run.projectiles.length;frame++) run._updateProjectiles(dt);
  assert.equal(run.projectiles.length,0);
  return run.events.filter(e=>e.type==='spellHit');
}

test('refined pure rank II concentrates the original two blades on the selected active seal sentinel',()=>{
  for(const refinedIce of [false,true]) {
    const {run,first,mob}=setup({refinedIce});
    const shots=release(run);
    assert.deepEqual(shots.map(p=>p.targetId),[first.id,refinedIce?first.id:mob.id]);
    assert.deepEqual(shots.map(p=>p.iceRank),Array(2).fill(refinedIce?2:undefined));
    const hits=land(run);
    assert.deepEqual(hits.map(h=>h.enemyId).sort((a,b)=>a-b),[first.id,refinedIce?first.id:mob.id].sort((a,b)=>a-b));
    for(const hit of hits) {
      const enemy=run.enemies.find(e=>e.id===hit.enemyId);
      assert.ok(Math.abs(Math.hypot(hit.impactX-enemy.x,hit.impactY-enemy.y)-(enemy.r+shots[0].r))<1e-6);
      assert.equal(hit.iceRank,refinedIce?2:undefined);
    }
  }
});

test('rank I, mixed spells, a dormant sentinel and a lower-priority elite do not create a focus shot',()=>{
  for(const config of [{rank:1},{chain:['ice','fire']}]) {
    const {run,first,mob}=setup(config);
    assert.deepEqual(release(run).map(p=>p.targetId),[first.id,mob.id]);
  }
  const {run,first,mob}=setup();
  first.wardActive=false;
  assert.deepEqual(release(run).map(p=>p.targetId),[mob.id,mob.id]);
  run.projectiles=[];
  first.wardActive=true;first.x=5;
  assert.deepEqual(release(run).map(p=>p.targetId),[mob.id,first.id]);
});

test('queued casts retain rank, focus and chain through a book swap even against the summoned boss',()=>{
  for(const boss of [false,true]) {
    for(const initialPure of [false,true]) {
      const mixed=['ice','fire'],pure=['ice'];
      const {run,first,mob}=setup({boss,chain:initialPure?pure:mixed});
      const ticket=windup(run);
      assert.ok(run.setSpellChain(initialPure?mixed:pure));
      run.progress.ranks.ice=3;
      const shots=release(run,ticket);
      assert.deepEqual(shots.map(p=>p.targetId),[first.id,initialPure?first.id:mob.id]);
      assert.ok(shots.every(p=>p.iceRank===2));
      const hits=land(run),bursts=run.events.filter(e=>e.type==='fireBurst');
      assert.equal(hits.length,2);
      assert.ok(hits.every(h=>h.iceRank===2));
      assert.equal(bursts.length,initialPure?0:2);
      for(const burst of bursts) {
        const hit=hits.find(h=>h.projectileId===burst.sourceId);
        assert.ok(hit);
        assert.equal(burst.castId,hit.castId);
        assert.deepEqual([burst.x,burst.y],[hit.x,hit.y]);
      }
    }
  }
});

test('the actual swept hit can differ from the aimed sentinel; a blocked sword and an orbit never signal sword contact',()=>{
  const {run,first,mob}=setup();
  const shots=release(run);
  Object.assign(mob,{x:1.5,y:0,hp:100,maxHp:100});
  assert.ok(shots.every(p=>p.targetId===first.id));
  const hits=land(run);
  assert.equal(hits.length,2);
  assert.ok(hits.every(h=>h.enemyId===mob.id));
  const rock=setup({chain:['ice','fire']}).run;
  rock.obstacles.push({x:0,y:0,r:.2});
  release(rock);
  assert.equal(land(rock).length,0);
  const blocks=rock.events.filter(e=>e.type==='spellBlocked');
  assert.equal(blocks.length,2);
  for(const e of blocks) assert.ok(rock.events.some(b=>b.type==='fireBurst' && b.sourceId===e.projectileId));
  const wind=setup({chain:['ice','wind']}).run;
  assert.equal(release(wind).length,0);
  assert.equal(wind.areas[0].kind,'orbit');
});

test('the two shots survive the folio pause, resume from their real positions and disappear on restart',()=>{
  const {run}=setup({knownSpells:[]});
  const shots=release(run);
  run._updateProjectiles(dt);
  run._openFolio();
  const before=shots.map(p=>[p.id,p.x,p.y,p.age]);
  const time=run.time;
  run.step(.2,{x:1,y:0});
  assert.equal(run.time,time);
  assert.deepEqual(run.projectiles.map(p=>[p.id,p.x,p.y,p.age]),before);
  assert.ok(run.chooseUpgrade('school:fire'));
  run._updateProjectiles(dt);
  assert.equal(run.projectiles[0].id,before[0][0]);
  assert.ok(run.projectiles[0].age>before[0][3]);
  run.restart();
  assert.equal(run.projectiles.length,0);
  assert.equal(run.refinedIce,true);
  assert.equal(run._payload().iceRank,1);
});
