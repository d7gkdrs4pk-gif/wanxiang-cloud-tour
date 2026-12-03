import test from 'node:test';
import assert from 'node:assert/strict';
import {createWardPractice} from '../atelier/equipment-runs.js';

const dt=1/60, distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function court(chapter,index) {
  const battle=createWardPractice({chapter,obstacles:[]});
  const seal=battle.exploration.seals[index];
  // Only isolate other encounters. Guardian attacks, player speed and all
  // the plinths and guard bodies use campaign rules.
  battle.enemies=seal.guardians.slice();
  battle._spawnClock=battle.packClock.nextAt=battle._autoCooldown=battle.nextRayAt=Infinity;
  battle.chimeIndex=2;
  return {battle,seal,guard:seal.guardians[0]};
}
function until(battle,condition,seconds=8,move={}) {
  for(let n=0;n<seconds/dt && !condition();n++)battle.step(dt,move);
  assert.ok(condition(),'timed out at '+battle.time.toFixed(2));
}

test('a wounded lone sentinel once shortens its recovery and gives a complete warning before the return strike',()=>{
  for (const [chapter,index] of [[1,1],[2,1],[3,2]]) {
    const {battle,seal,guard}=court(chapter,index);
    const side=Math.sign(guard.x-seal.x);
    Object.assign(battle.player,{x:guard.x+side*3.5,y:guard.y});
    until(battle,()=>guard.wardTell?.phase==='warning');
    assert.ok(battle._damageEnemy(guard,guard.maxHp*.51,'ice',1,battle.player).damage>0);
    const first=guard.wardTell;
    until(battle,()=>!guard.wardTell);
    const at=battle.time;
    until(battle,()=>guard.wardTell?.phase==='warning',1.5,{y:1});
    assert.ok(battle.time-at>=.61 && battle.time-at<.72);
    assert.notEqual(guard.wardTell,first);
    assert.ok(guard.wardTell.duration>=.9);
    until(battle,()=>!guard.wardTell);
    assert.ok(guard.wardReady-battle.time>=3,'leave time to punish after the reprise');
    assert.ok(guard.rallied);
  }
});

test('copper bell answers a summon with a locked, dodgeable area instead of a second group',()=>{
  for(const dodge of [false,true]){
    const {battle,seal,guard}=court(2,0);
    Object.assign(battle.player,{x:guard.x-3.4,y:guard.y});
    until(battle,()=>guard.wardTell?.phase==='strike');
    assert.equal(guard.wardTell.pattern,undefined);
    assert.ok(battle.enemies.some(e=>!e.wardId));
    until(battle,()=>guard.wardTell?.pattern==='bell-reply');
    const tell=guard.wardTell, pos=[tell.fromX,tell.fromY], prior=battle.stats.playerHits;
    const population=battle.enemies.length;
    assert.ok(tell.duration>1 && tell.radius===1.32);
    assert.ok(distance(seal,battle.player)<7);
    until(battle,()=>tell.phase==='strike',2,dodge?{y:-1}:{});
    assert.equal(battle.enemies.length,population);
    assert.deepEqual([tell.fromX,tell.fromY],pos);
    const hurt=battle.events.find(e=>e.type==='playerHurt' && e.source==='ward-resonance' && e.sourceId===guard.id);
    assert.equal(Boolean(hurt),!dodge);
    if(!dodge)assert.ok(battle.stats.playerHits>prior && hurt.damage===9);
  }
});

test('the tower’s bell threatens a far approach but its marked center never follows a sidestep; a partner waits for the ring to pass',()=>{
  const {battle,seal,guard}=court(3,3), partner=seal.guardians[1];
  // Start on the far side of the court, beyond the W.17 bell reach.
  Object.assign(battle.player,{x:guard.x+6.0,y:guard.y+.45});
  until(battle,()=>battle.rings.some(r=>r.ownerId===guard.id));
  const ring=battle.rings.find(r=>r.ownerId===guard.id),pos=[ring.x,ring.y];
  assert.ok(distance(guard,battle.player)>5);
  assert.ok(Math.hypot(ring.x-guard.x,ring.y-guard.y)>1.5);
  assert.ok(Math.hypot(ring.x-battle.player.x,ring.y-battle.player.y)<ring.maxRadius);
  assert.ok(ring.strikeAt-battle.time>=1);
  while(battle.rings.includes(ring)){
    assert.ok(!partner.wardTell);
    assert.deepEqual([ring.x,ring.y],pos);
    battle.step(dt,{x:1});
  }
  assert.equal(ring.hit,false);
  Object.assign(battle.player,{x:seal.x+2,y:seal.y+2.8});
  until(battle,()=>partner.wardTell);
  assert.ok(partner.wardTell.duration>=.9);
});
