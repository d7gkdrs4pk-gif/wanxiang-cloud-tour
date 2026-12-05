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
    assert.equal(run.enemies.length, [4,5,4][chapter-1]);
    assert.ok(run.enemies.every(e => e.bossEscort && e.packMember && !e.combatRank));
    assert.ok(run.packClock.nextAt-run.time > 5);
    if (chapter === 3) {
      // Count enough pulses to include fractional slots carried between escorts.
      const sizes = [run.enemies.length];
      for (let pulse=1;pulse<20;pulse++) {
        run.enemies=[];
        run.time=run.packClock.nextAt;
        advanceChapterPacks(run);
        sizes.push(run.enemies.length);
      }
      assert.equal(sizes.reduce((total,size)=>total+size,0),81);
      assert.ok(sizes.every(size=>size === 4 || size === 5));
    }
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

test('clock tower keeps its four flanks but sends smaller wedges around the six wardens', () => {
  for (const [chapter, expected] of [[1,[6,7,7]],[2,[7,8,8]],[3,[6,6,7]]]) {
    const run=field(chapter);
    const wardens=run.enemies.filter(e=>e.wardId);
    const sizes=[];
    for(let beat=0;beat<3;beat++) {
      // Empty each cleared rank while preserving all four courts and their physical bodies.
      run.enemies=[...wardens];
      run.time=run.packClock.nextAt;
      advanceChapterPacks(run,{x:1,y:0});
      sizes.push(run.enemies.filter(e=>e.packMember).length);
    }
    assert.deepEqual(sizes,expected);
    if(chapter!==3)continue;
    assert.equal(wardens.length,6);
    assert.equal(run.packClock.beat,3);
    assert.equal(run.rules.mobs.initialCap-2,25);
    run.exploration.destroyed=4;
    run._applyWaveRules();
    assert.equal(run.rules.mobs.initialCap-2,30);
  }
});
