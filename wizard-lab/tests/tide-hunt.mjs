import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignBattle, createExplorePractice, createBridgePractice, EquipmentPractice } from '../atelier/equipment-runs.js';
import { createChapterJournal } from '../atelier/chapter-journal.js';

function drive(battle, x, y) {
  for (let frame = 0; frame < 360; frame++) {
    if (battle.phase === 'upgrade') {
      const card = battle.progress.choices.find(c => c.kind === 'train' && c.spellId === 'lightning') ??
        battle.progress.choices.find(c => c.key === 'vitality') ?? battle.progress.choices[0];
      assert.ok(battle.chooseUpgrade(card.id));
    }
    assert.equal(battle.phase, 'play');
    const dx = x - battle.player.x, dy = y - battle.player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < .13) return;
    battle.step(1 / 30, {x: dx / distance, y: dy / distance});
  }
  assert.fail('Unreachable map point ' + [x, y]);
}

test('touching the three landmarks grants distinct rewards; a return and an explicit summon start the full queen', () => {
  const run = createExplorePractice();
  const snap = () => run.snapshot().chapterInfo.exploration;
  const maxHp = run.player.maxHp, interval = run.castInterval(run.spellChain);
  assert.equal(run.summonQueen(), false);
  assert.equal(run.snapshot().practice, true);
  drive(run, 1.2, 0);
  drive(run, 8.8, -3.6);
  assert.equal(snap().collected, 1);
  assert.equal(run.player.maxHp, maxHp + 4);
  assert.equal(run.player.hp, run.player.maxHp);
  assert.equal(run.events.filter(e => e.type === 'tideShard').length, 1);
  assert.ok(run.events.some(e => e.shardId === 'prism' && Number.isInteger(e.id)));
  drive(run, 9.8, -13.8);
  assert.equal(run.progress.utility.tempo, 1);
  assert.ok(run.castInterval(run.spellChain) < interval);
  for (const [x, y] of [[6,-13], [5.8,-7], [4.7,-2], [-.4,3.4], [-7,8], [-10.5,13]]) drive(run,x,y);
  assert.equal(run.clockworkLure.charges, 2);
  assert.equal(snap().collected, 3);
  assert.ok(snap().shards.every(s => s.collected && s.collectedAt > 0));
  assert.equal(snap().nearAltar, false);
  assert.equal(run.summonQueen(), false);
  drive(run,-6.2,8);
  drive(run,0,-.3);
  assert.equal(snap().canSummon, true);
  assert.equal(run.elite.spawned, false);
  assert.equal(run.summonQueen(), true);
  assert.equal(run.summonQueen(), false);
  const queen = run.enemies.find(e => e.id === run.elite.id);
  assert.equal(queen.chapterRole, 'warden');
  assert.equal(queen.hp, 115);
  assert.equal(queen.maxHp, queen.hp);
  assert.equal(snap().summonedAt, run.elite.spawnedAt);
  const fresh = run.restart();
  assert.equal(fresh.practice, true);
  assert.equal(fresh.chapterInfo.exploration.collected, 0);
  assert.equal(fresh.elite.spawned, false);
  assert.equal(fresh.lure.charges, 1);
  assert.equal(fresh.progress.utility.tempo, 0);
  assert.equal(fresh.player.maxHp, maxHp);
});

test('waiting at the old boss clock never completes exploration, and old practice and earlier chapters retain their objectives', () => {
  const formal = createCampaignBattle({chapter: 2, seed: 91}, true);
  formal.time = 390;
  formal.step(.1);
  assert.equal(formal.elite.spawned, false);
  assert.equal(formal.snapshot().chapterInfo.exploration.collected, 0);
  assert.notEqual(formal.snapshot().practice, true);
  for (const run of [createCampaignBattle({chapter: 2, exploration: false}, false),
    createBridgePractice(), new EquipmentPractice(), createCampaignBattle({chapter: 1}, false), createCampaignBattle({chapter: 3}, true)]) {
    assert.equal(run.snapshot().chapterInfo.exploration, undefined);
  }
  const legacy = createCampaignBattle({chapter: 2, exploration: false}, false);
  legacy.time = 390;
  legacy.step(.1);
  assert.ok(legacy.elite.spawned);
});

test('a field-salvaged frog works without permanent gear and resets; no pickup can repeat across paused frames', () => {
  const run = createCampaignBattle({chapter: 2}, false);
  const wheel = run.exploration.shards.find(shard => shard.id === 'wheel');
  Object.assign(run.player, {x: wheel.x, y: wheel.y});
  assert.equal(typeof run.deployLure, 'undefined');
  run.phase = 'upgrade';
  run.step(.1);
  assert.equal(run.exploration.collected, 0);
  run.phase = 'play';
  run.step(.1);
  run.step(.1);
  assert.equal(run.clockworkLure.charges, 1);
  assert.equal(run.exploration.collected, 1);
  assert.ok(run.deployLure());
  run.restart();
  assert.equal(typeof run.deployLure, 'undefined');
  assert.equal(run.clockworkLure.charges, 0);
  assert.equal(run.exploration.collected, 0);
});

test('a real campaign queen victory awards the mirror page, while the same practice result cannot enter the journal', () => {
  const journal = createChapterJournal(null);
  const garden = createCampaignBattle({chapter: 1}, false);
  garden._spawnElite();
  const finishQueen = run => {
    const queen = run.enemies.find(e => e.elite);
    run._damageEnemy(queen, queen.maxHp, 'lightning', 1, run.player);
    assert.equal(run.phase, 'won');
  };
  finishQueen(garden);
  assert.equal(journal.settle('garden', garden.snapshot()).lightningUnlocked, true);
  for (const [run, practice] of [[createExplorePractice(), true], [createCampaignBattle({chapter: 2}, true), false]]) {
    for (const site of run.exploration.shards) {
      Object.assign(run.player, {x: site.x, y: site.y});
      run.step(.05);
    }
    Object.assign(run.player, {x: run.exploration.altar.x, y: run.exploration.altar.y});
    assert.ok(run.summonQueen());
    finishQueen(run);
    assert.equal(journal.settle(practice ? 'rehearsal' : 'corridor', run.snapshot()).mirrorUnlocked, !practice);
  }
});
