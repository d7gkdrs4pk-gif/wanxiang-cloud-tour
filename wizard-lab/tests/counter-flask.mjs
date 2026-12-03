import assert from 'node:assert/strict';
import test from 'node:test';
import {createWardPractice} from '../atelier/equipment-runs.js';

function room(chapter) {
  const run=createWardPractice({chapter,obstacles:[]});
  run.enemies=run.enemies.filter(e=>e.wardId);
  run._spawnClock=Infinity;
  run._autoCooldown=Infinity;
  run.packClock.nextAt=Infinity;
  run.nextRayAt=Infinity;
  return run;
}
function dropBottle(run) {
  const point={x:run.player.x+2,y:run.player.y};
  const e=run._spawnMob(point,'mote');
  e.rangedCaster=true;
  run._damageEnemy(e,20,'ice',10,run.player);
  assert.equal(run.flask.drops.length,1);
  return point;
}
test('three chapters drop a collectible on ranged kill, capped at one carried charge, local to the run',()=>{
  for (const chapter of [1,2,3]) {
    const r=room(chapter), pt=dropBottle(r);
    assert.equal(r.flask.charged,false);
    r.step(.1);
    assert.equal(r.flask.picked,0);
    Object.assign(r.player,pt);
    r.step(.1);
    assert.equal(r.flask.charged,true);
    const second=dropBottle(r);
    Object.assign(r.player,second);r.step(.1);
    assert.equal(r.flask.drops.length,1);
    const snap=r.snapshot().flask;
    snap.drops[0].x=300;
    assert.notEqual(r.flask.drops[0].x,300);
    assert.ok(r.releaseFlask());assert.equal(r.releaseFlask(),false);
    r.step(.1);assert.equal(r.flask.picked,2);
    assert.equal(r.restart().flask.charged,false);
    dropBottle(r);
    r.flask.drops[0].expires=r.time+.05;
    r.step(.1);assert.equal(r.flask.drops.length,0);
  }
});
test('a burst clears nearby real flight and repels ordinary foes, preserving distant shots, boss telegraphs and wards',()=>{
  const r=room(2), p=r.player;
  Object.assign(p,dropBottle(r));r.step(.1);
  const add=(x,y)=>r._spawnMob({x,y},'sprout');
  const mob=add(p.x+1,p.y), distant=add(p.x+4,p.y), guard=r.enemies.find(e=>e.wardId);
  mob.spawnT=0;
  const guardHP=guard.hp, hp=mob.hp, farHp=distant.hp, before=mob.x;
  r.rangedShots=[{id:1,phase:'flight',radius:.11,x:p.x-.9,y:p.y},{id:2,phase:'flight',radius:.11,x:p.x+4,y:p.y},
    {id:3,phase:'aim',x:p.x,y:p.y,ownerId:distant.id}];
  assert.ok(r.releaseFlask());
  assert.deepEqual(r.rangedShots.map(s=>s.id),[2,3]);
  assert.ok(mob.hp<hp && mob.x>before+.6);assert.equal(distant.hp,farHp);
  assert.equal(guard.hp,guardHP);assert.equal(r.exploration.destroyed,0);
  assert.equal(r.flask.cleared,1);assert.equal(r.flask.used,1);
});
