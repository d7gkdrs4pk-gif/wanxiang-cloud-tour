import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChapterBattle } from '../atelier/chapter-battle.js';

function firstUpgrade(battle) {
  while (battle.phase === 'play' && battle.time < 90) battle.step(.24);
  assert.equal(battle.phase, 'upgrade');
  return battle.progress.choices;
}

test('fresh research keeps chapter one in three schools and rewards a real wind-order experiment', () => {
  const battle = new ChapterBattle({ seed: 19951 });
  assert.deepEqual(battle.ownedSpells, ['ice']);
  assert.deepEqual(battle.availableSchools, ['ice', 'wind', 'fire']);
  assert.equal(battle.setSpellChain(['lightning']), false);
  assert.equal(battle.setSpellChain(['mirror']), false);
  const cards = firstUpgrade(battle);
  assert.ok(battle.chooseUpgrade(cards.find(c => c.spellId === 'wind').id));
  for (const [index, chain] of [['ice', 'wind'], ['wind', 'ice']].entries()) {
    assert.ok(battle.setSpellChain(chain));
    assert.equal(battle.experiment.current, index, 'saving the chain does not cast it');
    const limit = battle.time + 15;
    while (battle.phase === 'play' && battle.time < limit && battle.experiment.current === index) {
      battle.step(.1);
    }
    assert.equal(battle.experiment.current, index + 1);
  }
  assert.equal(battle.experiment.done, true);
  battle.retire();
  const fresh = battle.restart();
  assert.equal(fresh.chapterInfo.experiment.done, false);
  assert.deepEqual(fresh.spellChain, ['ice']);
});

test('corridor equipment and chain experiment follow the real jumped targets', () => {
  const battle = new ChapterBattle({ chapter: 2, seed: 29911 });
  assert.deepEqual(battle.ownedSpells, ['lightning']);
  assert.equal(battle.setSpellChain(['lightning', 'mirror']), false);
  const byChain = new Map();
  let best = 0;
  while (!battle.experiment.done && battle.time < 25) {
    battle.step(1 / 30, { x: Math.cos(battle.time * .8), y: Math.sin(battle.time * .8) });
    for (const e of battle.events) {
      if (e.type !== 'enemyHurt' || e.source !== 'lightning' || e.damage <= 0) continue;
      if (!byChain.has(e.sourceId)) byChain.set(e.sourceId, new Set());
      byChain.get(e.sourceId).add(e.enemyId);
      best = Math.max(best, byChain.get(e.sourceId).size);
    }
    assert.equal(battle.experiment.current, Math.min(3, best));
    if (battle.time < 1.3) assert.ok(!battle.experiment.done, 'opposite lanes have not met at the first cast');
  }
  assert.equal(battle.experiment.done, true);
  assert.ok(firstUpgrade(battle).find(c => c.spellId === 'ice' && c.kind === 'learn'));

  const mirror = new ChapterBattle({ chapter: 2, startWithMirror: true, mirrorUnlocked: true });
  assert.deepEqual(mirror.spellChain, ['lightning', 'mirror']);
  assert.equal(mirror.maxCopies('mirror'), 1);
  assert.deepEqual(new ChapterBattle({ chapter: 2, startWithMirror: true }).spellChain, ['lightning']);
  assert.equal(new ChapterBattle({ chapter: 1, lightningUnlocked: true }).availableSchools.includes('lightning'), true);
});

test('a corridor charge locks its line, allows a sidestep and clears the warning on retirement', () => {
  function run(dodge) {
    const battle = new ChapterBattle({ chapter: 2, seed: 7, obstacles: [] });
    const charger = battle.enemies[0];
    Object.assign(charger, { chapterRole: 'charger', x: battle.player.x - 2, y: battle.player.y, speed: .96 });
    assert.ok(battle._startCharge(charger));
    const warning = battle.snapshot().chapterInfo.charge;
    for (let i = 0; i < 90; i++) {
      if (dodge && i < 30) battle._move(battle.player, 0, .05);
      battle._advanceCharge(1 / 60, charger);
      if (!battle.charge) break;
    }
    assert.equal(battle.charge, null);
    assert.ok(Math.abs(charger.x - warning.toX) < .01);
    assert.equal(charger.y, warning.toY);
    return battle;
  }
  const hit = run(false);
  assert.equal(hit.player.hp, 71);
  assert.equal(run(true).player.hp, 80);
  assert.ok(hit._startCharge(hit.enemies[0]));
  assert.ok(hit.retire());
  assert.equal(hit.snapshot().chapterInfo.charge, null);
});

test('mirror-leaf guardian sheds killable reflections at distinct HP thresholds', () => {
  const battle = new ChapterBattle({ chapter: 2, seed: 7, obstacles: [] });
  assert.ok(battle._spawnElite());
  const boss = battle.enemies.find(e => e.id === battle.elite.id);
  assert.equal(boss.combatName, '镜叶园主');
  const attack = amount => battle._damageEnemy(boss, amount, 'sword', 123, battle.player);
  for (const layer of [1, 2]) {
    attack(39);
    battle._updateEnemies(1 / 60);
    const event = battle.events.filter(e => e.type === 'chapterSplit').at(-1);
    assert.equal(event.split, layer);
    assert.equal(event.spawnedIds.length, 2);
    const reflections = battle.enemies.filter(e => event.spawnedIds.includes(e.id));
    assert.ok(reflections.every(e => e.chapterRole === 'reflection' && e.hp > 0 && !e.elite));
    for (const e of reflections) battle._damageEnemy(e, 99, 'sword', 124, battle.player);
    assert.equal(battle.phase, 'play');
  }
  attack(99);
  assert.equal(battle.phase, 'won');
  assert.equal(battle.elite.defeated, true);
});
