import assert from 'node:assert/strict';
import test from 'node:test';
import { createCampaignBattle } from '../atelier/equipment-runs.js';

function newRun(chapter) {
  return createCampaignBattle({chapter,seed:15056,obstacles:[]},chapter > 1);
}

function enterCoffer(run) {
  const chest = run.exploration.shards.find(site => site.id === 'field-coffer');
  Object.assign(run.player,{x:chest.x,y:chest.y});
  run.step(1/60);
  assert.equal(run.phase,'upgrade');
  assert.equal(run.exploration.destroyed,0);
  assert.equal(run.exploration.collected,1);
  assert.equal(run.progress.choices.length,2);
  assert.deepEqual(run.progress.choices.map(c => c.id),['escape-bell','fuse-shoes']);
  return chest;
}

function quietArena(run) {
  run.enemies = [];
  run._spawnClock = 9999;
  run._autoCooldown = 9999;
  run.packClock.nextAt = 9999;
}

test('all three chapter coffers pause, offer the same two exclusive relics and reset each run', () => {
  for (const chapter of [1,2,3]) {
    const run = newRun(chapter);
    const level = run.progress.level, speed = run.player.speed, ranks = {...run.progress.ranks};
    const chest = enterCoffer(run);
    const clock = run.time;
    run.step(.1,{x:1,y:1});
    assert.equal(run.time,clock);
    assert.equal(run.chooseUpgrade('tempo'),false);
    assert.ok(run.chooseUpgrade('fuse-shoes'));
    assert.equal(run.chooseUpgrade('escape-bell'),false);
    assert.equal(run.snapshot().fieldRelic.title,'引线鞋');
    assert.equal(chest.reward,'已带上引线鞋');
    run.step(.1);
    assert.equal(run.phase,'play');
    assert.equal(run.player.speed,speed);
    assert.equal(run.progress.level,level);
    assert.deepEqual(run.progress.ranks,ranks);
    assert.equal(run.restart().fieldRelic.id,null);
    assert.equal(run.exploration.collected,0);
  }
});

test('escape bell absorbs one hit, moves nearby regular enemies and only recharges after actual travel', () => {
  const run = newRun(1);
  enterCoffer(run); run.chooseUpgrade('escape-bell');
  quietArena(run);
  const p = run.player, hp = p.hp;
  const mob = run._spawnMob({x:p.x+.5,y:p.y},'mote');
  const elite = run._spawnMob({x:p.x,y:p.y+.55},'sprout');
  elite.combatRank = 'elite';
  const initialX = mob.x, eliteY = elite.y;
  assert.ok(run._hurtPlayer(8,mob,'contact',mob.id));
  assert.equal(p.hp,hp); assert.equal(elite.y,eliteY);
  assert.ok(mob.x > initialX+1);
  assert.equal(run.fieldRelic.blocks,1);
  assert.equal(run.fieldRelic.charged,false);
  assert.equal(run._hurtPlayer(8,mob,'contact',mob.id),false);
  p.invulnT = 0;
  assert.ok(run._hurtPlayer(8,mob,'contact',mob.id));
  assert.equal(p.hp,hp-8);
  quietArena(run);
  for(let i=0;i<120;i++) run.step(1/30);
  assert.equal(run.fieldRelic.chargeDistance,0);
  for(let i=0;i<210;i++) run.step(1/30,{x:0,y:1});
  assert.equal(run.fieldRelic.charged,true);
  assert.equal(run.fieldRelic.chargeDistance,16);
  assert.equal(run.fieldRelic.blocks,1);
});

test('fuse shoe wires only touch crossing enemies, cannot stack a hit each tick and expire on standing', () => {
  const run = newRun(1);
  enterCoffer(run); run.chooseUpgrade('fuse-shoes');
  quietArena(run);
  for(let i=0;i<30;i++) run.step(1/30,{x:1,y:0});
  const wires = run.snapshot().fieldRelic.segments;
  assert.ok(wires.length >= 4);
  const wire = wires[1];
  const near = run._spawnMob({x:wire.x,y:wire.y},'sprout');
  const far = run._spawnMob({x:wire.x,y:wire.y+2},'sprout');
  for (const e of [near,far]) Object.assign(e,{hp:60,maxHp:60,speed:0,spawnT:0});
  for (let i=0;i<12;i++) run.step(1/30);
  assert.equal(near.hp,59.05);
  assert.equal(far.hp,60);
  assert.equal(run.fieldRelic.trailHits,1);
  for (let i=0;i<90;i++) run.step(1/30);
  assert.deepEqual(run.snapshot().fieldRelic.segments,[]);
  assert.ok(run.fieldRelic.trailHits >= 2);
  assert.equal(near.hp,Math.round((60-run.fieldRelic.trailDamage)*1000)/1000);
});

test('a simultaneously earned level can be chosen after a coffer without consuming a level for the relic', () => {
  const run = newRun(1);
  enterCoffer(run);
  run.progress.xp = run.progress.nextXp;
  run.chooseUpgrade('escape-bell');
  assert.equal(run.phase,'upgrade');
  assert.equal(run.progress.level,2);
  assert.ok(run.progress.choices.every(pick => pick.kind !== 'fieldRelic'));
  assert.ok(run.chooseUpgrade(run.progress.choices[0].id));
  assert.equal(run.fieldRelic.id,'escape-bell');
});
