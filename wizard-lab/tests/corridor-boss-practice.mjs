import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CorridorBossPractice } from '../atelier/corridor-boss-practice.js';
import { WindChapterBattle } from '../atelier/wind-battle.js?v=w081';
import { createChapterJournal } from '../atelier/chapter-journal.js';

test('the optional queen practice starts a full-health chapter-two boss at 00:00 and resets its kit', () => {
  const normal = new WindChapterBattle({ chapter: 2, seed: 832 });
  assert.equal(normal.elite.spawned, false);
  assert.deepEqual(normal.spellChain, ['lightning']);
  const battle = new CorridorBossPractice();
  const state = battle.snapshot();
  assert.equal(state.time, 0);
  assert.equal(state.practice, true);
  assert.equal(state.elite.spawnedAt, 0);
  assert.deepEqual(state.enemies.map(e => e.chapterRole), ['warden']);
  assert.equal(state.enemies[0].hp, normal.rules.elite.hp);
  assert.equal(state.enemies[0].maxHp, normal.rules.elite.hp);
  assert.equal(state.enemies[0].combatName, normal.snapshot().chapterInfo.bossName);
  assert.deepEqual(state.spellChain, ['lightning', 'ice']);
  assert.equal(state.progress.ranks.lightning, 3);
  assert.equal(state.progress.ranks.ice, 2);
  assert.ok(battle.setSpellChain(['ice', 'lightning']));
  assert.ok(battle.retire());
  const fresh = battle.restart();
  assert.equal(fresh.time, 0);
  assert.deepEqual(fresh.enemies, state.enemies);
  assert.deepEqual(fresh.spellChain, state.spellChain);
});

test('actual spell hits trigger queen reflections and crossed rays; victory cannot award a chapter receipt', () => {
  const battle = new CorridorBossPractice();
  const events = [];
  let lastId = 0;
  while (battle.phase === 'play' && battle.time < 120) {
    // Move across the first locked ray. At a cross, take the diagonal gap.
    const [ray, crossing] = battle.rays;
    let x = 0, y = 0;
    if (ray?.phase === 'warning') {
      const dx = ray.toX - ray.fromX, dy = ray.toY - ray.fromY;
      const length = Math.hypot(dx, dy);
      x = (-dy + (crossing ? dx : 0)) / length;
      y = (dx + (crossing ? dy : 0)) / length;
    }
    battle.step(1 / 30, { x, y });
    for (const event of battle.events) {
      if (event.id <= lastId) continue;
      lastId = event.id;
      events.push(event);
    }
  }
  assert.equal(battle.phase, 'won');
  const dealt = events.filter(e => e.type === 'enemyHurt' && e.enemyId === battle.elite.id)
    .reduce((sum, e) => sum + e.damage, 0);
  assert.ok(Math.abs(dealt - battle.rules.elite.hp) < 1e-6);
  assert.deepEqual(events.filter(e => e.type === 'chapterSplit').map(e => e.split), [1, 2]);
  assert.ok(events.some(e => e.type === 'corridorRayWarn' && e.twin));
  assert.ok(events.some(e => e.type === 'corridorRayFire'));
  const journal = createChapterJournal(null);
  const story = { chapterInfo: { number: 1 }, phase: 'won', elite: { defeated: true } };
  const firstClear = journal.settle('first', story);
  assert.equal(firstClear.unlockedChapter, 2);
  assert.deepEqual(journal.settle('practice', battle.snapshot()), firstClear);
});
