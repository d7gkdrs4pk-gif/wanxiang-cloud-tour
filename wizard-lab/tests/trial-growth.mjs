import test from 'node:test';
import assert from 'node:assert/strict';
import { TrialBattle } from '../atelier/trial-battle.js';

function utilityRun() {
  const run = new TrialBattle({ seed: 29, obstacles: [] });
  run.enemies = [];
  run._spawnClock = Infinity;
  // Isolate a completed spell build so every available passive is offered.
  run.ownedSpells = ['ice', 'wind', 'fire'];
  for (const id of run.ownedSpells) run.progress.ranks[id] = 3;
  return run;
}

function awardLevel(run) {
  run.progress.xp += run.progress.nextXp - run.progress.xp;
  run._checkLevel();
  assert.equal(run.phase, 'upgrade');
  return run.progress.choices;
}

function take(run, key) {
  const card = run.progress.choices.find(c => c.key === key);
  assert.ok(card && run.chooseUpgrade(card.id), key + ' card redeems');
  return card;
}

function contactDamage(run) {
  const target = run._spawnMob({ x: run.player.x, y: run.player.y + 2.2 }, 'mote');
  target.hp = target.maxHp = 1000;
  target.speed = 0;
  const from = run.events.at(-1)?.id ?? 0;
  for (let i = 0; i < 180; i++) {
    run.step(1 / 60);
    const hit = run.events.find(e => e.id > from && e.type === 'enemyHurt' && e.source === 'sword');
    if (hit) return hit.damage;
  }
  throw new Error('ice sword missed the stationary test enemy');
}

test('all five movement and cadence ranks have real, visible effects and cannot be rolled again at maximum', () => {
  const run = utilityRun();
  for (let rank = 1; rank <= 5; rank++) {
    awardLevel(run);
    const stride = take(run, 'stride');
    const expectedSpeed = 2.4 * (1 + .08 * rank);
    assert.equal(stride.title, '弹簧鞋跟 · ' + rank + '/5');
    assert.ok(stride.description.includes(expectedSpeed.toFixed(2)));
    const before = run.player.x;
    run.step(.25, {x: 1, y: 0});
    assert.ok(Math.abs((run.player.x - before) * 4 - expectedSpeed) < 1e-8);
    awardLevel(run);
    const tempo = take(run, 'tempo');
    assert.equal(tempo.title, '节奏齿轮 · ' + rank + '/5');
    const expectedInterval = .85 * (1 - .04 * rank);
    assert.ok(tempo.description.includes(expectedInterval.toFixed(2)));
    assert.ok(Math.abs(run.castInterval(['ice']) - expectedInterval) < 1e-8);
  }
  assert.deepEqual(awardLevel(run).map(c => c.key).sort(), ['focus', 'vitality']);
  const hp = run.player.maxHp;
  take(run, 'vitality');
  assert.equal(run.player.maxHp, hp + 8);
  const fresh = run.restart();
  assert.equal(fresh.progress.utility.stride, 0);
  assert.equal(fresh.progress.utility.tempo, 0);
});

test('every tempo rank shortens the measured time between automatic casts at a live target', () => {
  const run = utilityRun();
  const target = run._spawnMob({ x: run.player.x, y: run.player.y + 2.2 }, 'mote');
  target.hp = target.maxHp = 1000;
  target.speed = 0;
  let prior = Infinity, lastEvent = run.events.at(-1)?.id ?? 0;
  for (let rank = 0; rank <= 5; rank++) {
    if (rank) run.grantTempoTreasure();
    const casts = [];
    for (let i = 0; i < 240 && casts.length < 3; i++) {
      run.step(1 / 60);
      const events = run.events.filter(e => e.id > lastEvent);
      if (events.length) lastEvent = events.at(-1).id;
      casts.push(...events.filter(e => e.type === 'spellCast' && e.mirrorEchoId === undefined));
    }
    assert.equal(casts.length, 3);
    const spacing = casts[2].time - casts[1].time;
    assert.ok(spacing < prior);
    // The windup and the cooldown each round up to their next simulation tick.
    assert.ok(Math.abs(spacing - run.castInterval(['ice'])) <= 2 / 60 + 1e-8);
    prior = spacing;
  }
});

test('a treasure collected on the upgrade tick replaces a spent tempo card and its overflow strengthens real hits', () => {
  const run = utilityRun();
  for (let i = 0; i < 4; i++) run.grantTempoTreasure();
  const old = awardLevel(run).find(c => c.key === 'tempo');
  assert.ok(old);
  assert.match(run.grantTempoTreasure(), /5\/5/);
  assert.equal(run.chooseUpgrade(old.id), false);
  assert.equal(run.progress.utility.tempo, 5);
  take(run, 'focus');
  const clean = utilityRun();
  const base = contactDamage(clean);
  const focused = contactDamage(run);
  assert.ok(Math.abs(focused - base * 1.08) < .001);
  assert.match(run.grantTempoTreasure(), /杖芯磨砺/);
  assert.equal(run.progress.utility.tempo, 5);
  assert.equal(run.progress.utility.focus, 2);
});

test('later XP prices keep rising and a burst pays each level’s own price exactly once', () => {
  const run = utilityRun(), curve = [];
  for (let level = 1; level <= 32; level++) {
    curve.push(run.progress.nextXp);
    if (level > 1) assert.ok(curve[level - 1] > curve[level - 2]);
    awardLevel(run);
    take(run, 'vitality');
  }
  assert.deepEqual([1, 5, 8, 10, 15, 20, 30].map(level => curve[level - 1]), [19, 47, 78, 104, 187, 294, 584]);
  run.restart();
  run.progress.xp = curve[0] + curve[1] + 7;
  run._checkLevel();
  while (run.phase === 'upgrade') assert.ok(run.chooseUpgrade(run.progress.choices[0].id));
  assert.equal(run.progress.level, 3);
  assert.equal(run.progress.xp, 7);
  assert.equal(run.progress.nextXp, curve[2]);
});
