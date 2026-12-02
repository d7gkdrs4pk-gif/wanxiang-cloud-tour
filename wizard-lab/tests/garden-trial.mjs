// Run from the repository root with `node --test wizard-lab/tests/garden-trial.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TrialBattle } from '../atelier/trial-battle.js';
import { WizardBattle } from '../atelier/simulation.js';
import { createTrialJournal } from '../atelier/trial-journal.js';

test('learning a spell takes kills, preserves the current build, and only actual casts enter the journal', () => {
  const trial = new TrialBattle({ seed: 19951 });
  assert.deepEqual(trial.ownedSpells, ['ice']);
  assert.equal(trial.setSpellChain(['ice', 'ice']), false);

  while (trial.phase === 'play' && trial.time < 90) trial.step(.2);
  assert.equal(trial.phase, 'upgrade');
  assert.ok(trial.stats.kills > 0);
  const atChoice = trial.snapshot();
  trial.step(.25, { x: 1, y: 1 });
  assert.deepEqual(trial.snapshot(), atChoice);
  assert.equal(trial.progress.choices.length, 3);
  const choice = trial.progress.choices.find(card => card.kind === 'learn');
  assert.ok(choice);
  assert.equal(trial.chooseUpgrade(choice.id), true);
  assert.deepEqual(trial.spellChain, ['ice']);

  const combo = ['ice', choice.spellId];
  assert.equal(trial.setSpellChain(combo), true);
  const used = () => trial.progress.usedChains.some(chain => chain.join('>') === combo.join('>'));
  assert.equal(used(), false);
  const deadline = trial.time + 12;
  while (!used() && trial.time < deadline && trial.phase === 'play') trial.step(.1);
  assert.equal(used(), true);
  assert.equal(trial.retire(), true);
  const journal = createTrialJournal(null);
  const result = journal.settle('trial-a', trial.snapshot(), 'retired');
  assert.equal(result.wins, 0);
  assert.equal(result.runs, 1);
  assert.equal(result.totalKills, trial.stats.kills);
  assert.deepEqual(result.knownChains, trial.progress.usedChains);
  assert.deepEqual(journal.settle('trial-a', trial.snapshot(), 'retired'), result);

  trial.restart();
  assert.deepEqual(trial.ownedSpells, ['ice']);
  assert.equal(trial.progress.level, 1);
  assert.equal(trial.progress.usedChains.length, 0);
});

test('the original sandbox still accepts an unearned three-spell experiment immediately', () => {
  const sandbox = new WizardBattle();
  assert.equal(sandbox.setSpellChain(['fire', 'wind', 'mirror']), true);
  assert.deepEqual(sandbox.spellChain, ['fire', 'wind', 'mirror']);
});
