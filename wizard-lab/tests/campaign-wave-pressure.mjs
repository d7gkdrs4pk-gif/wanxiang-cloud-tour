import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceChapterPacks } from '../atelier/chapter-packs.js';
import { createCampaignBattle } from '../atelier/equipment-runs.js';

function field(chapter) {
  return createCampaignBattle({chapter, seed: 17016, obstacles: []}, false);
}

test('walking into a new court meets staggered ranks ahead and an open side', () => {
  for (const chapter of [1, 2, 3]) {
    const run = field(chapter);
    run.enemies = []; // Inspect the two ranks in isolation from starting visitors.
    run.player.moving = true;
    const seen = new Set();
    const sides = [];
    for (let beat = 0; beat < 2; beat++) {
      run.time = run.packClock.nextAt;
      advanceChapterPacks(run, {x:1, y:0});
      const arrivals = run.enemies.filter(e => !seen.has(e.id));
      assert.ok(arrivals.length >= 5);
      assert.ok(arrivals.every(e => e.x > run.player.x && Math.hypot(e.x-run.player.x,e.y-run.player.y) >= 3.9));
      assert.ok(arrivals.every(e => run.terrainLegal(e.x,e.y,e.r)));
      sides.push(Math.sign(arrivals.reduce((n,e)=>n+e.y-run.player.y,0)));
      for (const e of arrivals) seen.add(e.id);
    }
    assert.deepEqual(sides, [-1, 1]);
  }
});

test('all three boss courts admit pulsed escorts after the entry and give floor strikes priority', () => {
  for (const chapter of [1, 2, 3]) {
    const run = field(chapter);
    run.enemies = [];
    run.elite = {spawned:true, spawnedAt:0, id:812, defeated:false};
    run.time = run.packClock.nextAt;
    advanceChapterPacks(run);
    assert.equal(run.enemies.length, 0);
    run.time = run.packClock.nextAt;
    assert.equal(run.time, 3);
    run.rays = [{phase:'warning', remaining:.2}];
    advanceChapterPacks(run);
    assert.equal(run.enemies.length, 0);
    run.rays = [];
    run.time = run.packClock.nextAt;
    advanceChapterPacks(run);
    assert.equal(run.enemies.length, 3+chapter);
    assert.ok(run.enemies.every(e => e.bossEscort && e.packMember && !e.combatRank));
    assert.ok(run.packClock.nextAt-run.time > 5);
    assert.equal(run._spawnMob(), false);
    assert.equal(run._damageEnemy(run.enemies[0], 99, 'sword', 1,run.player).killed, true);
  }
});

test('destroyed wards increase the budget inside the existing 48-model crowd pool', () => {
  for (const chapter of [1,2,3]) {
    const run = field(chapter);
    const initial = run.rules.mobs.initialCap;
    run.exploration.destroyed = 4;
    run._applyWaveRules();
    assert.ok(run.rules.mobs.initialCap > initial);
    assert.ok(run.rules.mobs.initialCap <= 48);
    const guardIds = new Set(run.enemies.filter(e=>e.wardId).map(e=>e.id));
    if (chapter === 3) Object.assign(run.champions[0], {spawned:true,defeated:false});
    for (let i=0;i<4;i++) {
      run.time = run.packClock.nextAt;
      advanceChapterPacks(run, {x:0, y:0});
    }
    assert.ok(run.enemies.length > 16);
    assert.ok([...guardIds].every(id=>run.enemies.some(e=>e.id===id)));
    assert.ok(run.enemies.length <= run.rules.mobs.initialCap);
  }
});
