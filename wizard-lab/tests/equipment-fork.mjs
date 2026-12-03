import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withForkedTip } from '../atelier/equipment-battle.js';
import { WindChapterBattle } from '../atelier/wind-battle.js';
import { MirrorChapterBattle } from '../atelier/mirror-chapter.js';

const EquippedCorridor = withForkedTip(WindChapterBattle);
const lanes = [[-2.5,-2],[-3.65,-2],[2.5,-2],[3.65,-2]];
const row = [[1.8,-1],[2.8,-1],[3.8,-1],[4.8,-1]];
const hits = run => run.events.filter(e => e.type === 'chainHit' && e.damage > 0);

function advance(run, frames) {
  for (let frame=0; frame<frames; frame++) run.step(1/60);
}

function oneCast(positions, staffTip, nodes = ['lightning'], Battle = EquippedCorridor) {
  const run = new Battle({ seed: 659, chapter: 2, obstacles: [], staffTip });
  run.enemies = [];
  run._spawnClock = Infinity;
  const mobs = positions.map(([dx, dy]) => {
    const enemy = run._spawnMob({ x:run.player.x+dx, y:run.player.y+dy }, 'mote');
    enemy.hp = enemy.maxHp = 50;
    enemy.speed = 0;
    return enemy;
  });
  run.ownedSpells = [...new Set(nodes)];
  for (const id of nodes) run.progress.ranks[id] = nodes.filter(n => n === id).length;
  assert.equal(run.setSpellChain(nodes), true);
  run._autoCooldown = 0;
  advance(run, 24);
  run._autoCooldown = Infinity;
  advance(run, 55);
  return { run, mobs };
}

test('fork starts two simultaneous real discharges and freezes the actual end of each prong', () => {
  const plain = oneCast(lanes, 'plain', ['lightning','ice']);
  const { run, mobs } = oneCast(lanes, 'fork', ['lightning','ice']);
  const first = hits(run).filter(hit => hit.index === 0);
  const all = hits(run);
  assert.deepEqual(first.map(e => e.forkBranch), [0,1]);
  assert.equal(first[0].time, first[1].time);
  assert.equal(first[0].castId, first[1].castId);
  assert.notEqual(first[0].sourceId, first[1].sourceId);
  assert.ok(first.every(e => e.fromCaster && e.fromX === run.player.x && e.fromY === run.player.y));
  assert.ok(all.filter(e => e.index > 0).every(e => !e.fromCaster));
  assert.deepEqual(new Set(all.map(e => e.enemyId)), new Set(mobs.map(e => e.id)));
  assert.ok(all.every(e => e.forkTip && Math.abs(e.damage-1.955) < 1e-6));
  assert.ok(mobs.every(e => e.hp === 48.045));
  assert.equal(run.stats.freezes, 2);
  assert.deepEqual(run.events.filter(e => e.type === 'frostLock').map(e => e.enemyId), [mobs[1].id,mobs[3].id]);
  assert.equal(run.snapshot().chapterInfo.experiment.done, true);
  assert.deepEqual(run.snapshot().equipmentFork,{casts:1, splitCasts:1, branchHits:4});
  assert.deepEqual(run.forkProfile(),{damageScale:.85,maxTargetsPerBranch:2});
  assert.deepEqual(hits(plain.run).map(e => e.enemyId), plain.mobs.slice(0,2).map(e => e.id));
});

test('a single-file pack and an isolated target favour the normal long arc', () => {
  const plain = oneCast(row, 'plain').run, fork = oneCast(row, 'fork').run;
  assert.equal(hits(plain).length, 3);
  assert.equal(hits(fork).length, 2);
  assert.equal(fork.experiment.done, false);
  assert.equal(plain.experiment.done, true);
  const singlePlain = oneCast([[3,0]], 'plain').run;
  const singleFork = oneCast([[3,0]], 'fork').run;
  assert.equal(hits(singleFork).length, 1);
  assert.ok(Math.abs(hits(singleFork)[0].damage/hits(singlePlain)[0].damage-.85) < 1e-8);
  assert.equal(singlePlain.forkProfile(), null);
  const twoRunes = oneCast(row,'fork',['lightning','lightning']).run;
  assert.equal(twoRunes.forkProfile().maxTargetsPerBranch,3);
  assert.equal(hits(twoRunes).length, 3);
});

test('a physical fork never reapplies direct lightning to a body when its two branches reconverge', () => {
  const {run} = oneCast([[-1.35,-.55],[1.35,-.55],[0,-1.6],[0,-2.6]],'fork');
  const ids = hits(run).map(e => e.enemyId);
  assert.equal(run.equipmentFork.splitCasts, 1);
  assert.equal(ids.length, new Set(ids).size);
});

test('lightning echoes use their own targeting origin, hit budget and cast identity, including in the tower', () => {
  const { run } = oneCast(lanes,'fork',['mirror','lightning'],withForkedTip(MirrorChapterBattle));
  const player = hits(run).filter(e => e.mirrorEchoId === undefined);
  const echo = hits(run).filter(e => e.mirrorEchoId !== undefined);
  assert.equal(player.length, 4);
  assert.equal(echo.length, 4);
  assert.equal(new Set(echo.map(e => e.enemyId)).size, echo.length);
  assert.equal(run.stats.mirrorEchoCasts, 1);
  assert.equal(run.equipmentFork.splitCasts, 2);
  assert.ok(echo.every(e => e.sourceCastId === player[0].castId && e.castId !== player[0].castId));
  assert.ok(echo.filter(e => e.index === 0).every(e =>
    e.fromCaster && e.fromX === e.originX && e.fromY === e.originY && e.fromX !== run.player.x));
  assert.ok(echo.every(e => Math.abs(e.damage/player[0].damage-.4) < 1e-6));
  const restarted = run.restart();
  assert.equal(restarted.staffTip, 'fork');
  assert.deepEqual(restarted.equipmentFork, {casts:0, splitCasts:0, branchHits:0});
});

test('the tip respects the chosen carrier and the real wind forms', () => {
  for (const nodes of [['ice','lightning'],['wind','lightning'],['lightning','wind']]) {
    const fork = oneCast(row,'fork',nodes).run;
    const plain = oneCast(row,'plain',nodes).run;
    assert.equal(fork.forkProfile(), null);
    assert.equal(fork.equipmentFork.casts, 0);
    assert.deepEqual(hits(fork), hits(plain));
    assert.deepEqual(fork.areas.map(a => a.kind), plain.areas.map(a => a.kind));
  }
});
