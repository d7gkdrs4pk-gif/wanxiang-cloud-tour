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

test('glasswing queen sheds killable reflections at distinct HP thresholds', () => {
  const battle = new ChapterBattle({ chapter: 2, seed: 7, obstacles: [] });
  assert.ok(battle._spawnElite());
  const boss = battle.enemies.find(e => e.id === battle.elite.id);
  assert.equal(boss.combatName, '镜翅蛾后');
  const attack = amount => battle._damageEnemy(boss, amount, 'sword', 123, battle.player);
  for (const layer of [1, 2]) {
    attack(boss.maxHp/3 + 1);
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

test('the corridor warns before it fires, locks the position, and only hurts once on the flash', () => {
  const field = () => new ChapterBattle({ chapter: 2, seed: 7, obstacles: [] });
  const run = (dodge) => {
    const battle = field();
    battle.time = battle.nextRayAt;
    battle._updateCorridorRays(1 / 60);
    const [ray] = battle.snapshot().chapterInfo.rays;
    assert.equal(ray.phase, 'warning');
    assert.ok(ray.duration >= 1.5);
    const dx = ray.toX - ray.fromX, dy = ray.toY - ray.fromY;
    if (dodge) {
      const len = Math.hypot(dx, dy);
      battle._move(battle.player, -dy / len, dx / len);
    }
    battle._updateCorridorRays(ray.duration - .02);
    assert.equal(battle.player.hp, 80);
    assert.equal(battle.rays[0].toX, ray.toX);
    battle._updateCorridorRays(.02);
    assert.equal(battle.rays[0].phase, 'flash');
    assert.equal(battle.player.hp, dodge ? 80 : 75);
    battle.player.invulnT = 0;
    battle._updateCorridorRays(.20);
    assert.equal(battle.player.hp, dodge ? 80 : 75);
    battle.retire();
    assert.deepEqual(battle.snapshot().chapterInfo.rays, []);
  };
  run(true);
  run(false);
  for (const config of [{chapter: 1}, {chapter: 2, corridorHazards: false}]) {
    const quiet = new ChapterBattle(config);
    quiet.time = 11.1;
    quiet._updateCorridorRays(1 / 60);
    assert.deepEqual(quiet.rays, []);
  }
});

test('the queen needs line of sight and refracts into a locked cross below two thirds health', () => {
  const battle = new ChapterBattle({ chapter: 2, seed: 7, obstacles: [] });
  assert.ok(battle._spawnElite());
  const queen = battle.enemies.find(e => e.id === battle.elite.id);
  Object.assign(queen, { x: battle.player.x - 4, y: battle.player.y });
  battle.obstacles.push({x: queen.x + 2, y: queen.y, r: .5});
  battle.time = battle.nextRayAt;
  battle._updateCorridorRays(.02);
  assert.equal(battle.rays.length, 0);
  battle.obstacles.length = 0;
  battle.time = battle.nextRayAt;
  battle._updateCorridorRays(.02);
  assert.equal(battle.rays.length, 1);
  assert.equal(battle.rays[0].ownerId, queen.id);
  assert.equal(battle.rays[0].fromX, queen.x);
  battle._updateCorridorRays(1.1);
  battle._updateCorridorRays(.33);
  battle._damageEnemy(queen, queen.maxHp/3 + 1, 'lightning', 123, battle.player);
  battle.time = battle.nextRayAt;
  battle._updateCorridorRays(.02);
  assert.equal(battle.rays.length, 2);
  const [a,b] = battle.rays;
  assert.ok(Math.abs((a.toX-a.fromX)*(b.toX-b.fromX) + (a.toY-a.fromY)*(b.toY-b.fromY)) < 1e-6);
  battle.player.invulnT = 0;
  const hp = battle.player.hp;
  battle._updateCorridorRays(a.duration);
  assert.equal(battle.player.hp, hp - 11, 'both rays crossing a foot count as one damaging pulse');
});

test('keeping still at the queen’s feet cannot disable her later volleys', () => {
  const battle = new ChapterBattle({ chapter: 2, seed: 832, obstacles: [] });
  assert.ok(battle._spawnElite());
  const queen = battle.enemies.find(e => e.id === battle.elite.id);
  queen.x = battle.player.x;
  queen.y = battle.player.y;
  battle.enemies = [queen];
  const seen = new Set();
  for (let i = 0; i < 1200 && battle.phase === 'play'; i++) {
    battle.time += 1 / 60;
    battle.player.invulnT = Math.max(0, battle.player.invulnT - 1 / 60);
    battle._updateEnemies(1 / 60);
    for (const r of battle.rays) if (r.phase === 'flash') seen.add(r.id);
  }
  assert.ok(Math.hypot(queen.x-battle.player.x,queen.y-battle.player.y) >= 1.55);
  assert.ok(seen.size >= 3);
  assert.ok(battle.stats.playerDamage >= 33);
});
