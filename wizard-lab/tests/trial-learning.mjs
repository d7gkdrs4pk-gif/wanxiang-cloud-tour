import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TrialBattle } from '../atelier/trial-battle.js';

// Supply just the experience for the next level to isolate the card rules.
// Picking a card, equipping a chain and applying hits still use the trial.
function nextCards(trial) {
  trial.progress.xp = trial.progress.nextXp;
  trial.step(.02);
  assert.equal(trial.phase, 'upgrade');
  const cards = trial.progress.choices;
  assert.equal(new Set(cards.map(card => card.id)).size, 3);
  return cards;
}

function learn(trial) {
  const card = nextCards(trial).find(option => option.kind === 'learn');
  assert.ok(card && trial.chooseUpgrade(card.id));
}

function enterWave(trial, at) {
  trial.time = at - .01;
  trial.step(.02);
}

test('the early pool permits every other school as a first choice for both starters', () => {
  for (const starter of ['fire', 'ice']) {
    const seen = new Set();
    for (let i = 1; i <= 32; i++) {
      const trial = new TrialBattle({ seed: i * 65537, starter });
      seen.add(nextCards(trial).find(card => card.kind === 'learn').spellId);
    }
    assert.deepEqual([...seen].sort(), ['fire','ice','lightning','mirror','wind'].filter(id => id !== starter).sort());
  }
});

test('defeating the champion opens a fourth school at the next choice; seeing or hitting it does not', () => {
  const trial = new TrialBattle();
  learn(trial); learn(trial);
  enterWave(trial, 75);
  const champion = trial._spawnMob();
  assert.equal(champion.combatRank, 'elite');
  const hit = amount => trial._damageEnemy(champion, amount, 'sword', 1, trial.player);
  hit(1);
  assert.equal(trial.learningLimit(), 3);
  assert.match(trial.learningHint(), /晶冠菇卫/);
  hit(champion.hp);
  assert.equal(trial.progress.championDefeated, true);
  assert.equal(trial.learningLimit(), 4);
  assert.equal(trial.ownedSpells.length, 3);
  learn(trial);
  assert.match(trial.learningHint(), /3:45/);
  assert.equal(nextCards(trial).some(card => card.kind === 'learn'), false);
  trial.restart();
  assert.equal(trial.learningLimit(), 3);
  assert.equal(trial.progress.championDefeated, false);
  assert.equal(trial.ownedSpells.length, 1);
});

test('wave milestones expand future choices, preserve free composition, and never grant a school automatically', () => {
  const trial = new TrialBattle();
  learn(trial); learn(trial);
  const firstThree = [...trial.ownedSpells];
  assert.ok(trial.setSpellChain(firstThree));
  for (const id of firstThree) trial.progress.ranks[id] = 3;
  const cards = nextCards(trial);
  assert.deepEqual(cards.map(card => card.kind), ['utility','utility','utility']);
  assert.ok(trial.chooseUpgrade(cards[0].id));

  enterWave(trial, 75);
  enterWave(trial, 155);
  assert.equal(trial.learningLimit(), 4);
  assert.deepEqual(trial.ownedSpells, firstThree);
  learn(trial);
  assert.deepEqual(trial.spellChain, firstThree);
  enterWave(trial, 225);
  assert.equal(trial.learningLimit(), 5);
  assert.equal(trial.ownedSpells.length, 4);
  learn(trial);
  assert.equal(trial.ownedSpells.length, 5);
  assert.equal(trial.learningHint(), '');
});
