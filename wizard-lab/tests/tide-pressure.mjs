import assert from 'node:assert/strict';
import test from 'node:test';
import {createExplorePractice, createBridgePractice} from '../atelier/equipment-runs.js';

function advanceOptics(battle, seconds, input = {}) {
  for (let t = 0; t < seconds; t += 1 / 60) {
    const dt = 1 / 60;
    battle.time += dt;
    battle.player.invulnT = Math.max(0, battle.player.invulnT - dt);
    battle._move(battle.player, (input.x ?? 0) * battle.player.speed * dt, (input.y ?? 0) * battle.player.speed * dt);
    battle._updateCorridorRays(dt);
  }
}

test('both locked sluice strips warn, fire once on separate beats, and can be sidestepped', () => {
  for (const sidestep of [false, true]) {
    const battle = createExplorePractice({obstacles: []});
    battle.time = battle.nextRayAt;
    battle._updateCorridorRays(0);
    assert.equal(battle.rays.length, 1, 'learn one strip before the first crossfire');
    advanceOptics(battle, 2);
    battle.time = battle.nextRayAt;
    battle._updateCorridorRays(0);
    const lines = battle.rays.map(r => ({...r}));
    assert.equal(lines.length, 2);
    assert.ok(Math.abs(lines[1].duration - lines[0].duration - .9) < 1e-8);
    assert.ok(battle.events.at(-1).staggered);
    const hp = battle.player.hp;
    advanceOptics(battle, 1, sidestep ? {y: 1} : {});
    assert.equal(battle.player.hp, hp);
    assert.ok(battle.rays.every((r, i) => lines[i].toX === r.toX && lines[i].toY === r.toY));
    advanceOptics(battle, .53);
    assert.equal(battle.player.hp, hp - (sidestep ? 0 : 7));
    advanceOptics(battle, .95);
    assert.equal(battle.player.hp, hp - (sidestep ? 0 : 14));
    assert.equal(battle.rays.length, 0);
    assert.ok(battle.nextRayAt - battle.time > 7, 'an aisle stays open between volleys');
  }
  assert.equal(createBridgePractice().exploration, undefined);
});

test('hunt flanks enter as distinct ranks with an exit, and their population stays inside the batched model pool', () => {
  const battle = createExplorePractice({obstacles: [], seed: 29911});
  const first = new Set();
  let firstAngle, secondAngle, peak = 0;
  while (battle.time < 14 && ['play', 'upgrade'].includes(battle.phase)) {
    if (battle.phase === 'upgrade') {
      battle.chooseUpgrade(battle.progress.choices[0].id);
      continue;
    }
    battle.step(.1);
    const alive = battle.enemies.filter(e => !e.dead);
    peak = Math.max(peak, alive.length);
    const ranks = alive.filter(e => e.packMember && e.spawnT > .15 && !first.has(e.id));
    if (!ranks.length) continue;
    ranks.forEach(e => first.add(e.id));
    const mid = ranks.reduce((point, e) => ({x:point.x + e.x, y:point.y + e.y}), {x:0, y:0});
    const angle = Math.atan2(mid.y / ranks.length - battle.player.y, mid.x / ranks.length - battle.player.x);
    if (firstAngle === undefined) firstAngle = angle;
    else if (secondAngle === undefined) secondAngle = angle;
  }
  const delta = Math.acos(Math.cos(firstAngle - secondAngle));
  assert.ok(delta > Math.PI / 2 && delta < Math.PI * .8);
  assert.ok(peak >= 25 && peak <= 32);
});
