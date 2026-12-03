import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WindChapterBattle } from '../atelier/wind-battle.js';
import { compileSpellChain } from '../atelier/spells.js';
import { windSpellName, describeWindSpell } from '../atelier/wind-readout.js';

test('the six wind pair previews give distinct names and the damage of their actual contacts', () => {
  const names = new Set();
  for (const [first, second, source] of [
    ['ice', 'wind', 'orbit'], ['wind', 'ice', 'frost-front'],
    ['fire', 'wind', 'tornado'], ['wind', 'fire', 'ember-stream'],
    ['lightning', 'wind', 'lightning'], ['wind', 'lightning', 'lightning'],
  ]) {
    const run = new WindChapterBattle({ seed: 19, chapter: 2, obstacles: [] });
    run.enemies = [];
    run._spawnClock = Infinity;
    const chain = [first, second];
    run.ownedSpells = chain;
    run.progress.ranks[first] = 2;
    run.progress.ranks[second] = 2;
    run._updateWindRules();
    assert.ok(run.setSpellChain(chain));
    const target = run._spawnMob({ x: run.player.x, y: run.player.y + 2.4 }, 'sprout');
    target.hp = target.maxHp = 1000;
    target.speed = 0;
    const preview = describeWindSpell(run, run.spell);
    names.add(windSpellName(run.spell));
    let contact;
    for (let tick = 0; tick < 240 && !contact; tick++) {
      run.step(1 / 60);
      contact = run.events.find(e => e.type === 'enemyHurt' && e.enemyId === target.id && e.source === source);
    }
    assert.ok(contact, chain.join('>'));
    assert.ok(preview.numbers.includes(' ' + Number(contact.damage.toFixed(3)) + ' 伤害'), preview.numbers);
  }
  assert.equal(names.size, 6);
});

test('the wind preview follows the first added element and counts mirrors in any slot', () => {
  const run = new WindChapterBattle({ chapter: 2, mirrorUnlocked: true });
  Object.assign(run.progress.ranks, { fire: 1, ice: 1, wind: 1, mirror: 2 });
  const frostLead = compileSpellChain(['wind', 'ice', 'fire']);
  const fireLead = compileSpellChain(['wind', 'fire', 'ice']);
  assert.match(describeWindSpell(run, frostLead).description, /向前扫.*爆燃/);
  assert.match(describeWindSpell(run, fireLead).description, /火线.*冻结/);
  const mirrored = [
    ['wind', 'ice', 'mirror'], ['mirror', 'wind', 'ice'], ['wind', 'mirror', 'ice'],
  ].map(compileSpellChain);
  const frostName = windSpellName(compileSpellChain(['wind', 'ice']));
  for (const spell of mirrored) {
    assert.equal(windSpellName(spell), '分身复咒·' + frostName);
    const preview = describeWindSpell(run, spell);
    assert.match(preview.description, /两位分身/);
    assert.match(preview.numbers, /每位分身继承 26%/);
  }
});

test('ice and lightning show the correct field effect in either order, including a mirrored pair', () => {
  const run = new WindChapterBattle({ chapter: 2, mirrorUnlocked: true });
  Object.assign(run.progress.ranks, { ice: 2, lightning: 2, mirror: 1 });
  const trap = compileSpellChain(['ice', 'lightning']);
  const lock = compileSpellChain(['lightning', 'ice']);
  assert.equal(windSpellName(trap), '伏雷冰壳');
  assert.match(describeWindSpell(run, trap).numbers, /放电每只 3.614 伤害，最多 8 只/);
  assert.equal(windSpellName(lock), '霜锁雷链');
  assert.match(describeWindSpell(run, lock).numbers, /冰堤拦截普通怪 1.8 秒/);
  const echo = compileSpellChain(['mirror', 'lightning', 'ice']);
  assert.equal(windSpellName(echo), '分身复咒·霜锁雷链');
  assert.match(describeWindSpell(run, echo).numbers, /每位分身继承 40%/);
});
