import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChapterBattle } from '../atelier/chapter-battle.js';
import { WindChapterBattle } from '../atelier/wind-battle.js';
import { windFormFor, windProfile } from '../atelier/wind-forms.js';

function fixture(nodes, offsets, Battle = WindChapterBattle) {
  const battle = new Battle({ seed: 3473, chapter: 2, comboAwakened:true, obstacles: [] });
  battle.enemies = [];
  battle._spawnClock = Infinity;
  const targets = offsets.map(([dx, dy]) => {
    const enemy = battle._spawnMob({ x: battle.player.x + dx, y: battle.player.y + dy }, 'mote');
    enemy.hp = enemy.maxHp = 45;
    enemy.speed = 0;
    return enemy;
  });
  battle.ownedSpells = [...new Set(nodes)];
  for (const id of new Set(nodes)) battle.progress.ranks[id] = nodes.filter(x => x === id).length;
  assert.equal(battle.setSpellChain(nodes), true);
  for (let frames = 0; !battle.areas.length && frames < 80; frames++) battle.step(1 / 60);
  assert.equal(battle.areas.length, 1);
  battle._autoCooldown = Infinity; // Observe just this physical cast.
  return { battle, area: battle.areas[0], targets };
}
function step(battle, seconds, motion = {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++) battle.step(1 / 60, motion);
}
const hits = battle => battle.events.filter(e => e.type === 'enemyHurt' && e.damage > 0);

test('physical wind grammar follows the first element after wind and resolves mirrors', () => {
  for (const [chain, form] of [
    [['ice','wind'], 'sword-wheel'], [['wind','ice'],'frost-front'],
    [['lightning','wind'],'gale-lance'], [['wind','lightning'],'storm-cloud'],
    [['fire','wind'],'fire-vortex'], [['wind','fire'],'ember-stream'],
    [['wind','ice','fire'],'frost-front'], [['wind','fire','ice'],'ember-stream'],
    [['mirror','wind','ice'],'frost-front'], [['wind','mirror'],null],
  ]) assert.equal(windFormFor(chain), form);
  const old = fixture(['lightning','wind'], [[3,0]], ChapterBattle);
  assert.equal(old.area.kind, 'tornado');
  const { battle, area } = fixture(['ice','wind'], [[3,0]]);
  step(battle, .35, { x: 0, y: 1 });
  assert.equal(area.kind, 'orbit'); assert.equal(area.blades.length, 5);
  assert.equal(area.y, battle.player.y);
  assert.equal(fixture(['fire','wind'], [[3,0]]).area.kind, 'tornado');
  assert.equal(battle.restart().version, 'W.07.1');
});

test('the launched frost crescent hits its flanks once, freezes, and leaves the outer lane clear', () => {
  const { battle, area, targets } = fixture(['wind','ice'], [[2,0],[3.4,1.65],[3.4,2.6]]);
  step(battle, 1.28, { x: 0, y: 1 });
  assert.equal(area.kind, 'frost-front');
  assert.ok(area.x - area.fromX > 6);
  assert.equal(area.y, area.fromY);
  assert.ok(area.halfWidth >= 2);
  assert.deepEqual(hits(battle).map(e => e.enemyId), [targets[0].id, targets[1].id]);
  assert.equal(hits(battle)[0].damage, windProfile(['wind','ice']).baseDamage);
  assert.deepEqual(battle.events.filter(e => e.type === 'freeze').map(e => e.enemyId), [targets[0].id, targets[1].id]);
});

test('a wind-carried lance pierces in line without leaping sideways or through a solid planter', () => {
  const { battle, area, targets } = fixture(['lightning','wind'], [[1.2,0],[2.6,.18],[4,0],[3,1],[5.4,.02],[6,.03]]);
  step(battle, .65);
  const expected = [targets[0], targets[1], targets[2], targets[4]].map(e => e.id);
  assert.deepEqual(hits(battle).map(e => e.enemyId), expected);
  assert.ok(hits(battle).every(e => e.source === 'lightning' && e.sourceId === area.id));
  assert.equal(battle.snapshot().chapterInfo.experiment.done, true);
  const blocked = fixture(['lightning','wind'], [[2.3,0]]);
  blocked.battle.obstacles.push({ x: blocked.area.fromX + 1.2, y: blocked.area.fromY, r: .31 });
  step(blocked.battle, .65);
  assert.equal(hits(blocked.battle).length, 0);
});

test('a storm holds its chosen ground and pulses distinct chains, independent of caster motion', () => {
  const { battle, area, targets } = fixture(['wind','lightning'], [[2.2,0],[3.4,0],[5.1,0]]);
  const impact = { x: area.x, y: area.y };
  step(battle, 1.88, { x: 0, y: 1 });
  assert.equal(area.x, impact.x); assert.equal(area.y, impact.y);
  const damage = hits(battle), sources = new Set(damage.map(e => e.sourceId));
  assert.equal(sources.size, 3); assert.equal(damage.length, 6);
  assert.ok(damage.every(e => e.areaId === area.id && e.source === 'lightning'));
  assert.deepEqual(new Set(damage.map(e => e.enemyId)), new Set(targets.slice(0,2).map(e => e.id)));
  assert.equal(battle.experiment.current, 2);
});

test('a moving ember wake burns only the path and respects the burst budget for three runes', () => {
  const { battle, area, targets } = fixture(['wind','fire','ice'], [[2.2,0],[3.7,.33],[3.9,2.3]]);
  step(battle, 1.55);
  assert.equal(area.kind, 'ember-stream'); assert.equal(area.trailLength, 2.25);
  const direct = hits(battle).filter(e => e.source === area.kind);
  for (const enemy of targets.slice(0,2)) {
    assert.equal(direct.filter(e => e.enemyId === enemy.id).length, 2);
    assert.ok(battle.events.some(e => e.type === 'freeze' && e.enemyId === enemy.id));
  }
  assert.equal(hits(battle).some(e => e.enemyId === targets[2].id), false);
  assert.equal(battle.stats.fireBursts, 1);
});

test('mirror copies the actual moving form with its own source, share and origin, and resets cleanly', () => {
  const { battle, area } = fixture(['wind','ice','mirror'], [[2.6,0]]);
  step(battle, .36);
  const echo = battle.areas.find(a => a.mirrorEchoId !== undefined);
  assert.ok(echo);
  assert.equal(echo.kind, area.kind); assert.notEqual(echo.id, area.id);
  assert.equal(echo.sourceCastId, area.castId); assert.notEqual(echo.fromX, area.fromX);
  step(battle, .68);
  const original = hits(battle).find(e => e.sourceId === area.id);
  const echoed = hits(battle).find(e => e.sourceId === echo.id);
  assert.ok(original && echoed);
  assert.ok(Math.abs(echoed.damage - original.damage * .4) < 1e-6);
  assert.equal(battle.setSpellChain(['ice']), true);
  assert.deepEqual(battle.areas, []); assert.deepEqual(battle.mirrorEchoes, []);
});
