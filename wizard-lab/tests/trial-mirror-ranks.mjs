import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TrialBattle } from '../atelier/trial-battle.js';
import { describeTrialSpell } from '../atelier/trial-readout.js';

function arena(nodes, mirrorRank, tempo = 0) {
  const run = new TrialBattle({ seed: 19, obstacles: [] });
  run.enemies = [];
  run._spawnClock = Infinity;
  run.ownedSpells = [...new Set(nodes)];
  for (const id of nodes) run.progress.ranks[id] = id === 'mirror' ? mirrorRank : 3;
  run.progress.utility.tempo = tempo;
  assert.ok(run.setSpellChain(nodes));
  const target = run._spawnMob({ x: run.player.x, y: run.player.y + 2.2 }, 'mote');
  target.speed = 0;
  target.hp = target.maxHp = 10000;
  return run;
}

function play(run, seconds) {
  const events = [];
  let lastId = run.events.at(-1)?.id || 0;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    run.step(1 / 60);
    const fresh = run.events.filter(event => event.id > lastId);
    events.push(...fresh);
    if (fresh.length) lastId = fresh.at(-1).id;
    assert.ok(run.mirrorEchoes.length <= 2);
  }
  return events;
}

test('training mirror during a windup summons two separate casters on the next release with one rune', () => {
  const chain = ['ice', 'fire', 'mirror'];
  const run = arena(chain, 1);
  while (!run._pendingAuto) run.step(1 / 60);
  const castId = run._pendingAuto.payload.castId;
  run.progress.xp = run.progress.nextXp;
  run._checkLevel();
  const train = run.progress.choices.find(c => c.kind === 'train' && c.spellId === 'mirror');
  assert.ok(train);
  assert.ok(run.chooseUpgrade(train.id));
  assert.deepEqual(run.spellChain, chain);
  const preview = describeTrialSpell(run, run.spell);
  assert.match(preview.description, /两位分身/);
  assert.match(preview.numbers, /每位分身继承 26%/);

  const events = play(run, 2);
  const first = events.find(e => e.type === 'spellCast' && e.castId === castId);
  const summons = events.filter(e => e.type === 'mirrorWindup' && e.sourceCastId === castId);
  assert.equal(summons.length, 2);
  assert.notEqual(summons[0].mirrorEchoId, summons[1].mirrorEchoId);
  assert.ok(summons[0].x < run.player.x && summons[1].x > run.player.x);
  for (const [i, summon] of summons.entries()) {
    const echo = events.find(e => e.type === 'spellCast' && e.castId === summon.castId);
    assert.equal(echo.sourceCastId, first.castId);
    assert.ok(Math.abs(echo.time - first.time - [.35, .65][i]) < 1 / 60 + 1e-9);
    assert.deepEqual(echo.chain, chain);
    const damage = events.filter(e => e.type === 'enemyHurt' && e.castId === summon.castId);
    for (const source of ['sword','fire-burst']) {
      const primary = events.find(e => e.type === 'enemyHurt' && e.castId === first.castId && e.source === source);
      const mirrored = damage.find(e => e.source === source);
      assert.ok(primary && mirrored);
      assert.ok(Math.abs(mirrored.damage / primary.damage - .26) < 1e-8);
    }
    assert.ok(!events.some(e => e.type === 'mirrorWindup' && e.sourceCastId === summon.castId));
  }
  assert.deepEqual(run.progress.usedChains, [chain]);
});

test('mirror ranks change actual count and damage while a second socket retains its own budget', () => {
  for (const [rank, copies, count, share] of [
    [1, 1, 1, .40], [2, 1, 2, .26], [3, 1, 2, .32],
    [2, 2, 2, .52], [3, 2, 2, .64], [3, 0, 0, 0],
  ]) {
    const run = arena(['lightning', ...Array(copies).fill('mirror')], rank);
    run.progress.ranks.mirror = rank;
    const events = play(run, 2);
    const hero = events.find(e => e.type === 'spellCast' && e.mirrorEchoId === undefined);
    const echoes = events.filter(e => e.type === 'spellCast' && e.sourceCastId === hero.castId);
    assert.equal(echoes.length, count);
    const hit = events.find(e => e.type === 'enemyHurt' && e.castId === hero.castId);
    for (const echo of echoes) {
      const copy = events.find(e => e.type === 'enemyHurt' && e.castId === echo.castId);
      assert.ok(Math.abs(copy.damage / hit.damage - share) < 1e-8);
    }
  }
});

test('a ghost already summoned before the upgrade finishes its original spell once', () => {
  const run = arena(['ice', 'mirror'], 1);
  while (!run.mirrorEchoes.length) run.step(1 / 60);
  const previous = run.mirrorEchoes[0];
  run.progress.xp = run.progress.nextXp;
  run._checkLevel();
  const choice = run.progress.choices.find(c => c.kind === 'train' && c.spellId === 'mirror');
  assert.ok(run.chooseUpgrade(choice.id));
  const events = play(run, 2.1);
  const casts = events.filter(e => e.type === 'spellCast');
  const oldEchoes = casts.filter(e => e.sourceCastId === previous.sourceCastId);
  assert.equal(oldEchoes.length, 1);
  assert.equal(oldEchoes[0].echoShare, .4);
  const next = casts.find(e => e.mirrorEchoId === undefined);
  assert.deepEqual(casts.filter(e => e.sourceCastId === next.castId).map(e => e.echoShare), [.26, .26]);
});

test('two ghosts release on each fast pure-mirror cast before their pool slots are reused', () => {
  const run = arena(['mirror'], 2, 100);
  const events = play(run, 10);
  const heroes = events.filter(e => e.type === 'spellCast' && e.mirrorEchoId === undefined && e.time < run.time - .67);
  assert.ok(heroes.length > 10);
  for (const hero of heroes) {
    assert.equal(events.filter(e => e.type === 'spellCast' && e.sourceCastId === hero.castId).length, 2);
  }
  assert.equal(run.stats.mirrorSkipped, 0);
  assert.equal(run.stats.maxMirrorEchoes, 2);
});
