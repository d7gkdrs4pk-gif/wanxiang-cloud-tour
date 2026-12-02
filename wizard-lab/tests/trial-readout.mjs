import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TrialBattle } from '../atelier/trial-battle.js';
import { compileSpellChain } from '../atelier/spells.js';
import { describeTrialSpell } from '../atelier/trial-readout.js';

function shoot(chain, targetHp = 1000) {
  const run = new TrialBattle({ seed: 19, obstacles: [] });
  run.enemies = [];
  run._spawnClock = Infinity;
  run.progress.utility.tempo = 1;
  run.ownedSpells = [...new Set(chain)];
  for (const id of run.ownedSpells) run.progress.ranks[id] = 2;
  run._updateWindRules();
  assert.ok(run.setSpellChain(chain));
  const target = run._spawnMob({ x: run.player.x, y: run.player.y + 2.4 }, 'mote');
  target.hp = target.maxHp = targetHp;
  target.speed = 0;
  const readout = describeTrialSpell(run, run.spell);
  const events = [];
  let last = 0;
  for (let tick = 0; tick < 240; tick++) {
    run.step(1 / 60);
    const fresh = run.events.filter(event => event.id > last);
    if (fresh.length) last = fresh.at(-1).id;
    events.push(...fresh);
  }
  return { readout, events };
}

test('the equipped caster’s preview matches actual primary hits and repeats at the advertised cadence', () => {
  for (const [chain, source] of [
    [['ice', 'ice'], 'sword'], [['fire', 'ice'], 'fireball'],
    [['lightning', 'ice'], 'lightning'], [['mirror'], 'mirror-bolt'],
    [['ice', 'wind'], 'orbit'], [['wind', 'ice'], 'tornado'],
    [['mirror', 'fire', 'wind'], 'tornado'], [['wind', 'fire'], 'tornado'],
  ]) {
    const { readout, events } = shoot(chain);
    const hits = events.filter(e => e.type === 'enemyHurt' && e.source === source);
    const primary = hits.find(e => e.mirrorEchoId === undefined);
    assert.ok(primary, 'missing contact with ' + chain);
    assert.ok(readout.numbers.includes(' ' + Number(primary.damage.toFixed(3)) + ' 伤害'), chain.join('>'));
    if (chain.includes('mirror')) {
      const echo = hits.find(e => e.mirrorEchoId !== undefined);
      assert.ok(echo);
      assert.ok(readout.numbers.includes('分身继承 ' + Math.round(100 * echo.damage / primary.damage) + '%'));
    }
    const casts = events.filter(e => e.type === 'spellCast' && e.mirrorEchoId === undefined);
    assert.ok(casts.length > 1);
    const seconds = Number(readout.numbers.match(/施法间隔 ([\d.]+) 秒/)[1]);
    assert.ok(Math.abs(casts[1].time - casts[0].time - seconds) < .04, chain.join('>'));
  }
});

test('a low remaining HP clips the combat hit without reducing the previewed contact damage', () => {
  const { readout, events } = shoot(['ice'], .4);
  assert.equal(events.find(e => e.type === 'enemyHurt').damage, .4);
  assert.ok(readout.numbers.includes('每柄冰剑 2.322 伤害'));
});

test('the description distinguishes the two wind trajectories and skips mirror when finding the carrier', () => {
  const run = new TrialBattle();
  Object.assign(run.progress.ranks, { wind: 1, ice: 1, mirror: 1 });
  const preview = chain => describeTrialSpell(run, compileSpellChain(chain));
  assert.match(preview(['ice', 'wind']).description, /环绕身边/);
  assert.match(preview(['wind', 'ice']).description, /追向敌群.*冻结/);
  assert.deepEqual(preview(['mirror','ice','wind']), preview(['ice','wind','mirror']));
});
