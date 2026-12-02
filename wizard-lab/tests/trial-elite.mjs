import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TrialBattle } from '../atelier/trial-battle.js';

test('the second wave includes one non-terminal elite, while only the guardian ends the trial', () => {
  const trial = new TrialBattle({ seed: 19951 });
  const seenElites = new Set();
  const lastHits = {};
  let lastEventId = 0;
  while (trial.phase !== 'won' && trial.phase !== 'lost' && trial.time < 400) {
    if (trial.phase === 'upgrade') {
      const options = trial.progress.choices;
      const choice = options.find(card => card.kind === 'train') ??
        options.find(card => card.key === 'vitality') ?? options.find(card => card.kind === 'utility');
      assert.ok(trial.chooseUpgrade(choice.id));
      continue;
    }
    trial.step(.2, { x: Math.cos(trial.time * .9), y: Math.sin(trial.time * .9) });
    assert.ok(trial.enemies.filter(enemy => !enemy.elite && !enemy.dead).length <= trial.rules.mobs.initialCap - 1);
    for (const enemy of trial.enemies) {
      if (enemy.combatRank !== 'elite' || seenElites.has(enemy.id)) continue;
      assert.ok(trial.time >= 75 && trial.time < 77);
      assert.ok(trial.terrainLegal(enemy.x, enemy.y, enemy.r));
      assert.equal(enemy.type, 'sprout');
      assert.equal(enemy.combatName, '晶冠菇卫');
      assert.equal(enemy.maxHp, 24);
      assert.equal(enemy.elite, false);
      seenElites.add(enemy.id);
    }
    for (const event of trial.events) {
      if (event.id <= lastEventId) continue;
      lastEventId = event.id;
      if (event.type !== 'enemyHurt' || !event.combatRank || event.hp !== 0) continue;
      assert.ok(event.damage > 0);
      lastHits[event.combatRank] = event;
      if (event.combatRank === 'elite') {
        assert.ok(seenElites.has(event.enemyId));
        assert.equal(trial.elite.defeated, false);
        assert.equal(trial.result, null);
      }
    }
  }
  assert.equal(seenElites.size, 1);
  assert.equal(lastHits.elite.maxHp, 24);
  assert.equal(lastHits.boss.combatName, '花园守卫');
  assert.equal(lastHits.boss.maxHp, 100);
  assert.equal(lastHits.boss.enemyId, trial.elite.id);
  assert.ok(trial.elite.spawnedAt >= 254.99);
  assert.equal(trial.phase, 'won');
  trial.restart();
  assert.equal(trial.championSpawned, false);
  assert.equal(trial.elite.spawned, false);
});
