import assert from 'node:assert/strict';
import test from 'node:test';
import {createWardPractice} from '../atelier/equipment-runs.js';
import {CorridorBossPractice} from '../atelier/corridor-boss-practice.js';
import {insideCorridorRay} from '../atelier/corridor-optics.js';

const dt=1/60;
function isolatedCourt(chapter) {
  const b=createWardPractice({chapter,obstacles:[]});
  b._spawnClock=b.packClock.nextAt=b._autoCooldown=b.nextRayAt=Infinity;
  b.chimeIndex=2;
  b.enemies=b.enemies.filter(e=>e.wardId);
  return b;
}

function summit(chapter) {
  const b=isolatedCourt(chapter);
  for(const court of b.exploration.seals)for(const g of court.guardians){
    g.wardActive=true;
    b._damageEnemy(g,g.hp,'sword',1,b.player);
  }
  b._checkLevel();
  while(b.phase==='upgrade')b.chooseUpgrade(b.progress.choices[0].id);
  const altar=b.exploration.altar;
  Object.assign(b.player,{x:altar.x,y:altar.y});
  assert.ok(b.summonBoss());
  const boss=b.enemies.find(e=>e.elite);
  b.enemies=[boss];
  return {b,boss};
}

test('garden roots threaten ranged casters, lock the forecast point, and answer with a second marked bloom below half health',()=>{
  for(const reverse of [false,true]){
    const {b,boss}=summit(1);
    Object.assign(boss,{x:-4,y:0,wardReady:b.time,hp:boss.maxHp*.48});
    Object.assign(b.player,{x:0,y:0});
    b.step(dt,{y:1});
    const first=boss.wardTell;
    assert.equal(first.pattern,'root-bloom');
    assert.ok(first.fromY>b.player.y+1.8 && Math.abs(first.fromX)<.01);
    const lock=first.fromY,hp=b.player.hp;
    const move={y:reverse?-1:1};
    for(let n=0;n<100 && first.phase==='warning';n++){
      b.step(dt,move);
      assert.equal(first.fromY,lock);
    }
    assert.equal(first.phase,'strike');
    assert.equal(b.player.hp<hp,!reverse);
    for(let n=0;n<65 && first===boss.wardTell;n++)b.step(dt);
    for(let n=0;n<30 && !boss.wardTell;n++)b.step(dt);
    assert.equal(boss.wardTell.pattern,'root-echo');
    assert.ok(boss.wardTell.duration>=.9);
  }
});

test('the queen’s reflected cut crosses continued orbit and straight escape, stays fixed, then leaves a recovery window',()=>{
  for(const reverse of [false,true]){
    const b=new CorridorBossPractice({obstacles:[]}),q=b.enemies[0];
    Object.assign(q,{x:-3.5,y:0,hp:q.maxHp*.55});
    Object.assign(b.player,{x:0,y:0});
    b._autoCooldown=Infinity;
    b.nextRayAt=b.time;
    b.step(dt,{y:1});
    const [first,second]=b.rays;
    assert.ok(second.duration-first.duration>.8);
    const straight={x:0,y:1.84*b.player.speed,r:b.player.r};
    const turn=1.84*b.player.speed/3.5;
    const arc={x:-3.5+3.5*Math.cos(turn),y:3.5*Math.sin(turn),r:b.player.r};
    assert.ok(insideCorridorRay(straight,second));
    assert.ok(insideCorridorRay(arc,second));
    const lock=[second.fromX,second.fromY,second.toX,second.toY];
    const hp=b.player.hp;
    for(let n=0;n<137;n++)b.step(dt,{y:reverse?-1:1});
    assert.deepEqual([second.fromX,second.fromY,second.toX,second.toY],lock);
    assert.equal(b.player.hp<hp,!reverse);
    assert.equal(b.rays.length,0);
    assert.ok(b.nextRayAt>b.time+1);
  }
});

test('the bell king moves his second eye, damages a stationary caster on his feet and telegraphs a third beat below half health',()=>{
  const {b,boss}=summit(3);
  Object.assign(boss,{x:0,y:0,nextChime:b.time,hp:boss.maxHp*.45});
  Object.assign(b.player,{x:0,y:0});
  b.step(dt);
  const [first,second,third]=b.rings;
  assert.deepEqual(b.rings.map(r=>r.beat),[1,2,3]);
  assert.ok(Math.hypot(first.x-second.x,first.y-second.y)>1.5);
  assert.ok(first.strikeAt<second.strikeAt && second.strikeAt<third.strikeAt);
  const hp=b.player.hp,lock={x:second.x,y:second.y};
  for(let n=0;n<190;n++)b.step(dt);
  assert.deepEqual({x:second.x,y:second.y},lock);
  assert.equal(b.player.hp,hp-second.damage);
  assert.equal(second.hit,true);
  assert.equal(first.hit,false);
  assert.equal(third.hit,false);
});

test('a ward elite answers ranged harass with a locked seed burst, and can no longer be farmed from outside its court after returning',()=>{
  const b=isolatedCourt(1),site=b.exploration.seals[1],g=site.guardians[0];
  Object.assign(b.player,{x:g.x+3.8,y:g.y});
  for(let n=0;n<120 && !g.wardTell;n++)b.step(dt);
  assert.equal(g.wardTell?.pattern,'seed-burst');
  const hp=b.player.hp;
  for(let n=0;n<90;n++)b.step(dt,{y:-1});
  assert.equal(b.player.hp,hp);
  // Lose aggro outside the court. HP is preserved when the player re-engages.
  Object.assign(b.player,{x:site.x+9,y:site.y});
  for(let n=0;n<900 && g.wardMode!=='idle';n++)b.step(dt);
  assert.equal(g.wardActive,false);
  assert.equal(b._damageEnemy(g,6,'sword',1,b.player).damage,0);
  Object.assign(b.player,{x:site.x+2,y:site.y});
  b.step(dt);
  assert.ok(g.wardActive);
  assert.ok(b._damageEnemy(g,6,'sword',1,b.player).damage>0);
});
