import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withClockworkLure } from '../atelier/clockwork-lure.js';
import { WindChapterBattle } from '../atelier/wind-battle.js';
import { MirrorChapterBattle } from '../atelier/mirror-chapter.js';

const Equipped = withClockworkLure(WindChapterBattle);

function quietField(options = {}) {
  const field = new Equipped({chapter: 2, seed: 23, obstacles: [], ...options});
  field.enemies = [];
  field._spawnClock = field._autoCooldown = Infinity;
  field.player.dirX = 1;
  field.player.dirY = 0;
  return field;
}

function grow(field, x, y) {
  const enemy = field._spawnMob({x, y: field.player.y + y}, 'mote');
  assert.ok(enemy);
  return enemy;
}

test('one frog changes nearby ordinary movement; chiefs, reflections, distant and frozen mobs keep their rules', () => {
  const field = quietField();
  const near = grow(field, .75, 1.1);
  const chief = grow(field, .8, -1.2);
  Object.assign(chief, {chapterRole:'summoner', combatRank:'elite', nextAction:Infinity});
  const distant = grow(field, -6.2, 0);
  const frozen = grow(field, .6, 2.1);
  frozen.frozenT = .7;
  const reflection = grow(field, .8, -2.4);
  reflection.chapterRole = 'reflection';
  assert.ok(field.deployLure());
  assert.equal(field.deployLure(), false);
  for (let i=0; i<15; i++) field.step(1/60);
  const active = field.snapshot().lure.active;
  assert.deepEqual(active.targetIds, [near.id]);
  assert.ok(near.x > .82 && near.dirX > 0, 'the ordinary moth walks toward the frog across the player line');
  assert.ok(chief.dirX < 0 && reflection.dirX < 0 && distant.dirX > 0);
  assert.equal(frozen.x, .6);
  assert.deepEqual(field.events.filter(e => e.type==='lureAttracted').map(e => [e.lureId,e.enemyId]), [[active.id, near.id]]);
  for (let i=0; i<178; i++) field.step(1/30);
  const after = field.snapshot().lure;
  assert.equal(after.active, null);
  assert.equal(after.charges, 0);
  assert.ok(after.attractedCount >= 2, 'the thawed ordinary enemy joined while the frog was still dancing');
  assert.ok(near.dirX < 0 && near.x < active.x, 'ordinary pursuit resumes after five seconds');
  assert.ok(field.events.some(e => e.type==='lureExpired' && e.lureId===active.id));
});

test('deployment respects the near face of a sluice and a diverted enemy can still hit the real player', () => {
  const field = quietField({obstacles:[{id:'pier',x:.90,y:2.3,r:.42}]});
  const hidden = grow(field, 2.2, 0);
  const inContact = grow(field, -.23, 0);
  inContact.spawnT = 0;
  const before = field.player.hp;
  assert.ok(field.deployLure());
  field.step(1/60);
  const frog = field.snapshot().lure.active;
  assert.ok(frog.x < .90 - .42 && field.terrainLegal(frog.x, frog.y, .18));
  assert.ok(!frog.targetIds.includes(hidden.id));
  assert.ok(frog.targetIds.includes(inContact.id));
  assert.ok(field.player.hp < before, 'deploying the item does not grant invulnerability');
  assert.equal(field.events.filter(e => e.type==='playerHurt').at(-1).sourceId, inContact.id);
});

test('equipment charge and timer respect upgrade, settlement, replay and the locked loadout', () => {
  const field = quietField();
  field.progress.xp = field.progress.nextXp;
  field._checkLevel();
  assert.equal(field.phase, 'upgrade');
  assert.equal(field.deployLure(), false);
  assert.equal(field.snapshot().lure.charges, 1);
  field.chooseUpgrade(field.progress.choices[0].id);
  assert.ok(field.deployLure());
  field.progress.xp = field.progress.nextXp;
  field._checkLevel();
  const frozenClock = field.snapshot().lure.active;
  for (let i=0;i<27;i++) field.step(.25);
  assert.deepEqual(field.snapshot().lure.active, frozenClock);
  field.chooseUpgrade(field.progress.choices[0].id);
  field.retire();
  assert.equal(field.snapshot().lure.active, null);
  assert.equal(field.deployLure(), false);
  assert.equal(field.restart().lure.charges, 1);
  assert.equal(field.snapshot().lure.attractedCount, 0);
  const without = quietField({lureEnabled:false});
  assert.equal(without.deployLure(), false);
  assert.equal(without.restart().lure.enabled, false);
  const tower = new (withClockworkLure(MirrorChapterBattle))({seed:23});
  assert.ok(tower.deployLure());
  assert.equal(tower.restart().lure.charges, 1);
  assert.deepEqual(tower.snapshot().spellChain, ['ice','mirror']);
});

test('a spare frog can be used after the first expires, and cannot replace an active lure', () => {
  const field = quietField();
  field.clockworkLure.charges++;
  assert.equal(field.snapshot().lure.charges, 2);
  assert.ok(field.deployLure());
  const first = field.snapshot().lure;
  assert.equal(first.charges, 1);
  assert.equal(field.deployLure(), false);
  assert.equal(field.snapshot().lure.active.id, first.active.id);
  for (let i = 0; i < 152; i++) field.step(1 / 30);
  assert.ok(field.deployLure());
  const second = field.snapshot().lure;
  assert.notEqual(second.active.id, first.active.id);
  assert.equal(second.charges, 0);
  assert.equal(second.deployed, 2);
  assert.equal(field.restart().lure.deployed, 0);
});
