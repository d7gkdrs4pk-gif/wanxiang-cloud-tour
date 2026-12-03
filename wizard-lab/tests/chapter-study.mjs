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
  const run = createCampaignBattle({ seed: 72, chapter: 1, lightningUnlocked: true, mirrorUnlocked: true, comboAwakened: true }, true);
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
  const ward = run.exploration.seals.find(s=>s.guardians.some(g=>g.combatName==='晶冠菇卫'));
  Object.assign(run.player, {x:ward.x, y:ward.y+2});
  run._updateEnemies(1/60);
  const champion = ward.guardians[0];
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

test('the default corridor learns a reserve school early but only casts an ordered pair', () => {
  const run = createCampaignBattle({chapter: 2, seed: 17}, true);
  assert.equal(run.spellSlots, 2);
  take(run, upgrade(run), 'learn', 'ice');
  take(run, upgrade(run), 'learn');
  const [first, second, reserve] = run.ownedSpells;
  assert.equal(run.champions[0].spawned, false);
  assert.ok(!upgrade(run).some(card => card.kind === 'learn'));
  take(run, run.progress.choices, 'train', first);
  assert.ok(run.setSpellChain([reserve, second]));
  assert.ok(run.setSpellChain([second, reserve]));
  assert.ok(run.setSpellChain([first, first]));
  const version = run.configVersion;
  for (const chain of [[first,second,reserve], [first,first,reserve]]) {
    assert.equal(run.setSpellChain(chain), false);
    assert.equal(run.lastRejectReason, 'locked-slot');
  }
  assert.deepEqual(run.spellChain, [first,first]);
  assert.equal(run.configVersion, version);
  assert.equal(run.restart().spellSlots, 2);
});

test('the original equipment rehearsal still requires the summoner to learn its third school', () => {
  const run = new EquipmentPractice({comboAwakened:true});
  take(run, upgrade(run), 'learn', 'ice');
  const cards = upgrade(run);
  assert.ok(cards.every(c => c.kind !== 'learn'));
  take(run, cards, 'utility');
  run.time = 68;
  run._spawnChief();
  const chief = run.enemies.find(e => e.chapterRole === 'summoner');
  run._damageEnemy(chief, chief.hp, 'lightning', 37, run.player);
  run._checkLevel();
  take(run, run.progress.choices, 'learn');
  assert.ok(run.setSpellChain(run.ownedSpells));
  assert.ok(!upgrade(run).some(c => c.kind === 'learn'));
});

test('the awakened tower starts with a working three-rune cast and unlocks a fourth reserve after the keeper', () => {
  const run = createCampaignBattle({ chapter: 3, seed: 71, comboAwakened: true }, true);
  assert.deepEqual(run.spellChain, ['ice', 'mirror', 'lightning']);
  const opening = [...run.spellChain];
  while (run.phase === 'play' && run.time < 12 && !run.events.some(e => e.type === 'spellCast')) run.step(1/60);
  assert.deepEqual(run.events.find(e => e.type === 'spellCast').chain, opening);
  assert.ok(run.setSpellChain(['lightning', 'ice']));
  assert.ok(run.setSpellChain(['ice', 'lightning', 'mirror']));
  const firstChoice = upgrade(run);
  assert.ok(!firstChoice.some(c => c.kind === 'learn'));
  take(run, firstChoice, 'train', 'mirror');
  assert.ok(run.setSpellChain(['ice', 'mirror', 'mirror']));
  assert.equal(run.castModifiers(run.spell).echoCount, 2);
  assert.equal(run.studyProgress().limit, 3);
  const ward = run.exploration.seals.find(s=>s.guardians.some(g=>g.combatName==='双面司钟'));
  Object.assign(run.player,{x:ward.x,y:ward.y+2});
  run._updateEnemies(1/60);
  const chief = run.enemies.find(e => e.chapterRole === 'bell-keeper');
  run._damageEnemy(chief, chief.hp, 'sword', 13, run.player);
  run._checkLevel();
  take(run, run.progress.choices, 'relic');
  take(run, upgrade(run), 'learn');
  assert.equal(run.studyProgress().limit, 4);
  assert.ok(!run.setSpellChain(run.ownedSpells));
  assert.ok(run.setSpellChain([run.ownedSpells[3], 'mirror', 'ice']));
  assert.ok(!upgrade(run).some(c => c.kind === 'learn'));
  assert.deepEqual(run.restart().spellChain, opening);
  const rehearsal = createCampaignBattle({chapter: 3, exploration:false}, false);
  assert.deepEqual(rehearsal.snapshot().spellChain, ['ice', 'mirror']);
  assert.equal(rehearsal.studyProgress().limit, 2);
});

test('moving close to the study elite focuses the cast without extending its range or taking boss priority', () => {
  const run = createCampaignBattle({ chapter: 2, seed: 6, obstacles: [] }, false);
  const ward = run.exploration.seals[0];
  const player = run.player;
  Object.assign(player,{x:ward.x,y:ward.y+2});
  run._updateEnemies(1/60);
  const chief = ward.guardians[0];
  run.enemies = [chief];
  const minion = run._spawnMob({x:player.x + 1,y:player.y},'mote');
  Object.assign(chief,{x:player.x + 4.1,y:player.y});
  assert.equal(run._targets()[0],minion);
  chief.x -= .6;
  assert.equal(run._targets()[0],chief);
  assert.equal(run._targets(player,2)[0],minion);
  // A minion standing next to the player must not take priority from a live boss.
  minion.elite=true;
  assert.equal(run._targets()[0],minion);
});
