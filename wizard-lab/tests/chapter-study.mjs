import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCampaignBattle, EquipmentPractice } from '../atelier/equipment-runs.js';

function upgrade(run) {
  run.progress.xp = run.progress.nextXp;
  run._checkLevel();
  assert.equal(run.phase, 'upgrade');
  const cards = run.progress.choices;
  assert.equal(new Set(cards.map(card => card.id)).size, 3);
  return cards;
}

function take(run, cards, kind, spell) {
  const pick = cards.find(c => c.kind === kind && (!spell || c.spellId === spell));
  assert.ok(pick && run.chooseUpgrade(pick.id));
}

test('a new gardener can choose either partner or focus on the starter at the first real level', () => {
  for (const choice of ['wind', 'fire', 'ice']) {
    const run = createCampaignBattle({ seed: 83, chapter: 1 }, false);
    while (run.phase === 'play' && run.time < 90) run.step(.1);
    assert.equal(run.phase, 'upgrade');
    assert.deepEqual(run.progress.choices.map(c => c.spellId), ['wind', 'fire', 'ice']);
    take(run, run.progress.choices, choice === 'ice' ? 'train' : 'learn', choice);
    if (choice === 'ice') {
      assert.deepEqual(run.ownedSpells, ['ice']);
      assert.ok(run.setSpellChain(['ice', 'ice']));
    } else {
      assert.ok(run.setSpellChain(['ice', choice]));
      assert.ok(run.setSpellChain([choice, 'ice']));
    }
  }
});

test('even with all permanent pages the garden has two schools per run and the real elite opens rank three', () => {
  const run = createCampaignBattle({ seed: 72, chapter: 1, lightningUnlocked: true, mirrorUnlocked: true }, true);
  assert.equal(run.availableSchools.length, 5);
  take(run, upgrade(run), 'learn', 'wind');
  const power1 = run.castModifiers(run.spell).trialPower;
  take(run, upgrade(run), 'train', 'ice');
  const power2 = run.castModifiers(run.spell).trialPower;
  assert.ok(power2 > power1);
  for (let i = 0; i < 8; i++) {
    const cards = upgrade(run);
    assert.ok(cards.every(c => c.kind !== 'learn' && c.spellId !== 'ice'));
    take(run, cards, 'utility');
  }
  run.waveIndex = 1;
  run._applyWaveRules();
  const champion = run._spawnMob();
  assert.equal(champion.combatName, '晶冠菇卫');
  run._damageEnemy(champion, 1, 'sword', 7, run.player);
  assert.equal(run.studyProgress().maxRank, 2);
  run._damageEnemy(champion, champion.hp, 'sword', 8, run.player);
  run._checkLevel();
  assert.equal(run.phase, 'upgrade', 'finishing the champion immediately earned an upgrade');
  assert.ok(run.progress.choices.every(c => c.kind !== 'learn'));
  take(run, run.progress.choices, 'train', 'ice');
  assert.ok(run.castModifiers(run.spell).trialPower > power2);
  assert.ok(run.setSpellChain(['ice','ice','ice']));
  assert.ok(!run.setSpellChain(['mirror']));
  assert.equal(run.snapshot().chapterInfo.study.limit, 2);
});

test('regular corridor and equipment practice require the summoner for the third school and stop there', () => {
  const returning = createCampaignBattle({ chapter: 2, seed: 17, mirrorUnlocked: true, startWithMirror: true }, true);
  const practice = new EquipmentPractice();
  take(practice, upgrade(practice), 'learn', 'ice');
  for (const run of [practice, returning]) {
    assert.equal(run.studyProgress().schools, 2);
    for (let i = 0; i < 5; i++) {
      const cards = upgrade(run);
      assert.ok(cards.every(c => c.kind !== 'learn'));
      take(run, cards, 'utility');
    }
    run.time = 68;
    run._spawnChief();
    const chief = run.enemies.find(e => e.chapterRole === 'summoner');
    run._damageEnemy(chief, chief.hp, 'lightning', 37, run.player);
    run._checkLevel();
    assert.equal(run.phase, 'upgrade');
    take(run, run.progress.choices, 'learn');
    assert.equal(run.ownedSpells.length, 3);
    assert.ok(run.setSpellChain(run.ownedSpells));
    const cards = upgrade(run);
    assert.ok(cards.every(c => c.kind !== 'learn'));
  }
});

test('the tower retains the double-echo lesson and a distinct relic choice before its third school', () => {
  const run = createCampaignBattle({ chapter: 3, seed: 71 }, true);
  const firstChoice = upgrade(run);
  assert.ok(!firstChoice.some(c => c.kind === 'learn'));
  take(run, firstChoice, 'train', 'mirror');
  assert.equal(run.castModifiers(run.spell).echoCount, 2);
  assert.equal(run.studyProgress().limit, 2);
  run.time = 180;
  run._spawnKeeper();
  const chief = run.enemies.find(e => e.chapterRole === 'bell-keeper');
  run._damageEnemy(chief, chief.hp, 'sword', 13, run.player);
  run._checkLevel();
  take(run, run.progress.choices, 'relic');
  const cards = upgrade(run);
  assert.ok(cards.some(c => c.kind === 'learn'));
  take(run, cards, 'learn');
  assert.equal(run.studyProgress().limit, 3);
  assert.ok(!upgrade(run).some(c => c.kind === 'learn'));
});

test('moving close to the study elite focuses the cast without extending its range or taking boss priority', () => {
  const run = createCampaignBattle({ chapter: 2, seed: 6, obstacles: [] }, false);
  run.enemies = [];
  const player = run.player;
  const minion = run._spawnMob({x:player.x + 1, y:player.y}, 'mote');
  run.time = 68;
  run._spawnChief();
  const chief = run.enemies.find(e => e.chapterRole === 'summoner');
  Object.assign(chief, {x:player.x + 3.8, y:player.y});
  assert.equal(run._targets()[0], minion);
  chief.x -= .4;
  assert.equal(run._targets()[0], chief);
  assert.equal(run._targets(player, 2)[0], minion);
  run._spawnElite();
  const queen = run.enemies.find(e => e.elite);
  Object.assign(queen, {x:player.x + 4, y:player.y});
  assert.equal(run._targets()[0], queen);
});
