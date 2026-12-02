import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MirrorChapterBattle } from '../atelier/mirror-chapter.js';

function tower(seed = 3) {
  return new MirrorChapterBattle({ seed, obstacles: [] });
}

function reachKeeper(battle) {
  battle.time = 180;
  battle._spawnKeeper();
  return battle.enemies.find(enemy => enemy.chapterRole === 'bell-keeper');
}

function defeatKeeper(battle) {
  const keeper = reachKeeper(battle);
  battle._damageEnemy(keeper, keeper.maxHp, 'sword', 17, battle.player);
  battle.step(1 / 60);
  return keeper;
}

test('a fresh tower run starts with an equipped mirror, and only distinct damaging echoes count', () => {
  const run = tower();
  assert.deepEqual(run.spellChain, ['ice', 'mirror']);
  assert.equal(run.snapshot().chapterInfo.number, 3);
  assert.equal(run.setSpellChain(['fire']), false);
  const echoIds = new Set();
  for (let frame = 0; frame < 1200 && !run.experiment.done; frame++) {
    run.step(1 / 60);
    for (const e of run.events) if (e.type === 'enemyHurt' && e.mirrorEchoId !== undefined && e.damage > 0) echoIds.add(e.mirrorEchoId);
    assert.equal(run.experiment.current, Math.min(3, echoIds.size));
  }
  assert.equal(run.experiment.done, true);
  assert.equal(run.restart().chapterInfo.experiment.current, 0);
  assert.equal(run.snapshot().chapterInfo.number, 3);
});

test('the opening bell locks its centre, grants the forecast interval, has a safe eye and a dodgeable front', () => {
  function chime(action) {
    const b = tower();
    b.enemies = [];
    b._spawnClock = 50;
    b.time = 8;
    b._updateEnemies(0);
    const mark = b.snapshot().chapterInfo.tower.rings[0];
    assert.equal(mark.phase, 'warning');
    for (let i = 0; i < 55; i++) b.step(1 / 60, action);
    assert.equal(b.player.hp, 80);
    const live = b.snapshot().chapterInfo.tower.rings[0];
    assert.deepEqual([live.x, live.y], [mark.x, mark.y]);
    for (let i = 0; i < 100; i++) b.step(1 / 60, action);
    return b;
  }
  assert.equal(chime({ x: -1, y: 0 }).player.hp, 80);
  const hit = chime({ x: 0, y: 0 });
  assert.equal(hit.player.hp, 76);
  assert.equal(hit.events.filter(e => e.type === 'playerHurt' && e.source === 'bell-wave').length, 1);
  const center = tower();
  center._scheduleChime(0, center.player, 3.4, 4);
  for (let i = 0; i < 150; i++) { center.time += 1 / 60; center._updateChimes(); }
  assert.equal(center.player.hp, 80);
  assert.deepEqual(center.rings, []);
});

test('the midway relic requires defeating the keeper, pauses combat, and retains a simultaneous level up', () => {
  const b = tower();
  assert.equal(b.chooseUpgrade('prism'), false);
  const keeper = reachKeeper(b);
  assert.equal(keeper.combatRank, 'elite');
  b.progress.xp = b.progress.nextXp - 1;
  b._damageEnemy(keeper, keeper.maxHp, 'sword', 17, b.player);
  b.step(1 / 60);
  assert.equal(b.phase, 'upgrade');
  assert.equal(b.elite.defeated, false);
  assert.equal(b.champions[0].defeated, true);
  assert.deepEqual(b.progress.choices.map(c => c.id), ['prism', 'pendulum']);
  const at = b.time;
  b.step(.25, { x: 1, y: 0 });
  assert.equal(b.time, at);
  assert.equal(b.chooseUpgrade('unknown'), false);
  assert.equal(b.chooseUpgrade('prism'), true);
  assert.equal(b.phase, 'upgrade');
  assert.ok(b.progress.choices.every(c => c.kind !== 'relic'));
  assert.equal(b.chooseUpgrade('pendulum'), false);
  b.chooseUpgrade(b.progress.choices[0].id);
  assert.equal(b.phase, 'play');
  assert.equal(b.restart().chapterInfo.tower.relic, null);
});

test('the prism increases only the physical echo damage, and the pendulum is earned, spent and rearmed by real contact', () => {
  function equipped(relic) {
    const run = tower();
    defeatKeeper(run); assert.ok(run.chooseUpgrade(relic));
    return run;
  }
  const plain = tower(), prism = equipped('prism'), shield = equipped('pendulum');
  function hit(run, isEcho) {
    const target = run.enemies.find(e => !e.dead);
    target.hp = target.maxHp = 60;
    const fields = run.castModifiers(run.spell);
    if (isEcho) fields.mirrorEchoId = 8;
    return run._damageEnemy(target, 2, 'sword', 34, run.player, 'spellHit', fields).damage;
  }
  assert.equal(hit(plain, false), hit(prism, false));
  assert.ok(Math.abs(hit(plain, true) * 1.35 - hit(prism, true)) < 1e-8);
  hit(shield, false); assert.equal(shield.shield, false);
  hit(shield, true); assert.equal(shield.snapshot().chapterInfo.tower.shield, true);
  const hp = shield.player.hp;
  assert.equal(shield._hurtPlayer(7, shield.player, 'bell-wave', 43), true);
  assert.equal(shield.shield, false); assert.equal(shield.player.hp, hp);
  hit(shield, true); assert.equal(shield.shield, false);
  shield.time = shield.rearmAt;
  hit(shield, true); assert.equal(shield.shield, true);
  assert.ok(shield.retire());
  assert.equal(shield.snapshot().chapterInfo.tower.shield, false);
});

test('the bell king requires the midway reward, warns two distinct beats and only settles on the final defeat', () => {
  const b = tower();
  assert.equal(b._spawnElite(), false);
  defeatKeeper(b); b.chooseUpgrade('prism');
  b.time = 490; assert.equal(b._spawnElite(), true);
  const king = b.enemies.find(e => e.elite && !e.dead);
  assert.equal(king.chapterRole, 'bell-king');
  b.player.x = king.x + 2.6; b.player.y = king.y;
  const beats = [];
  for (let i = 0; i < 250; i++) {
    b.time += 1 / 60;
    b._updateEnemies(1 / 60);
    for (const ev of b.events) if (ev.type === 'bellStrike' && ev.ownerId === king.id && !beats.some(beat => beat.beat === ev.beat)) beats.push(ev);
  }
  assert.deepEqual(beats.map(e => e.beat), [1, 2]);
  assert.ok(beats[1].time - beats[0].time > 1);
  b._damageEnemy(king, king.maxHp, 'sword', 51, b.player);
  assert.equal(b.phase, 'won');
  assert.equal(b.elite.defeated, true);
  assert.deepEqual(b.snapshot().chapterInfo.tower.rings, []);
});
