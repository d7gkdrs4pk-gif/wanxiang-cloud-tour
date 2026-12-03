import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignBattle, EquipmentPractice } from '../atelier/equipment-runs.js';
import { advanceChapterPacks } from '../atelier/chapter-packs.js';

test('each chapter admits real, killable cohorts from one sector with a clear approach', () => {
  for (const chapter of [1, 2, 3]) {
    const run = createCampaignBattle({ chapter, seed: 29911 }, false);
    // The awakened tower's ice-lightning shell can clear this entire cohort
    // in its spawn tick. Use a single starting rune to inspect the formation.
    assert.ok(run.setSpellChain([run.ownedSpells[0]]));
    for (let i = 0; i < 27; i++) run.step(.1);
    const pack = run.enemies.filter(e => e.packMember);
    assert.ok(pack.length >= 3, 'chapter ' + chapter);
    const direction = pack[0];
    for (const enemy of pack) {
      const dx = enemy.x - run.player.x, dy = enemy.y - run.player.y;
      assert.ok(Math.hypot(dx, dy) > 3.45);
      assert.ok(dx * (direction.x - run.player.x) + dy * (direction.y - run.player.y) > 0);
      assert.ok(run.terrainLegal(enemy.x, enemy.y, enemy.r));
      assert.equal(enemy.elite, false);
    }
    const { totalXp } = run.progress, { kills } = run.stats;
    assert.ok(run._damageEnemy(pack[0], 1.8, 'sword', 1, run.player).killed);
    assert.equal(run.stats.kills, kills + 1);
    assert.equal(run.progress.totalXp, totalXp + 1);
  }
});

test('formations respect arena boundaries, leave a rest beat and stop before the boss', () => {
  const run = new EquipmentPractice({ obstacles: [] });
  run.enemies = [];
  run.player.x = run.bounds.maxX - run.player.r;
  run.player.y = run.bounds.minY + run.player.r;
  for (let beat = 0; beat < 3; beat++) {
    run.time = run.packClock.nextAt;
    advanceChapterPacks(run);
  }
  assert.ok(run.enemies.length >= 4);
  assert.ok(run.packClock.nextAt - run.time > 6);
  for (const monster of run.enemies) {
    assert.ok(run.terrainLegal(monster.x, monster.y, monster.r));
    assert.ok(Math.hypot(monster.x - run.player.x, monster.y - run.player.y) > 3.5);
  }
  const count = run.enemies.length;
  run.time = run.rules.elite.at - 12;
  advanceChapterPacks(run);
  assert.equal(run.enemies.length, count);
  run.restart();
  assert.deepEqual(run.packClock, { nextAt: 2.6, beat: 0, cycle: 0 });
});
