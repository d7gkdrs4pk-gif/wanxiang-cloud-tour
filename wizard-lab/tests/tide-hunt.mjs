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

test('the three optional chests grant distinct rewards without advancing the seal objective', () => {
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
  assert.equal(snap().destroyed,0);
  assert.equal(snap().canSummon,false);
  assert.equal(run.summonQueen(),false);
  assert.equal(run.elite.spawned,false);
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
    breakSealsWithAuto(run);
    assert.equal(run.snapshot().chapterInfo.exploration.collected,0);
    Object.assign(run.player,{x:run.exploration.altar.x,y:run.exploration.altar.y});
    assert.ok(run.summonQueen());
    assert.equal(run.summonQueen(),false);
    const queen = run.enemies.find(e=>e.id===run.elite.id);
    assert.equal(queen.maxHp,115);
    assert.equal(queen.hp,queen.maxHp);
    assert.equal(run.exploration.summonedAt,run.elite.spawnedAt);
    finishQueen(run);
    assert.equal(journal.settle(practice ? 'rehearsal' : 'corridor', run.snapshot()).mirrorUnlocked, !practice);
  }
});

function isolatedField(run) {
  run.enemies.length = 0;
  run._spawnClock = Infinity;
  run.nextRayAt = Infinity;
  run.packClock.nextAt = Infinity;
  run.bridge.nextTry = Infinity;
}

function breakSealsWithAuto(run) {
  isolatedField(run);
  const ids = new Set();
  for (const target of run.exploration.seals) {
    Object.assign(run.player, {x:target.x, y:target.y+1.2});
    for (let i=0; i<140 && !target.dead; i++) {
      run.step(.1);
      for (const e of run.events) if (e.type==='tideSealHit' && e.sealId===target.sealId) ids.add(e.id);
    }
    assert.ok(target.dead, target.name+' should be broken by real auto casts');
    assert.ok(target.destroyedAt >= target.lastHitAt);
  }
  assert.ok(ids.size >= 6,'expect more than one hit per target');
  assert.equal(run.stats.kills,0);
  assert.equal(run.progress.totalXp,0);
  assert.equal(run.experiment.current,0);
  assert.equal(run.bridge.kills,0);
}

test('seal contact, pause and time cannot break a seal; regular attacks can, across spell carriers', () => {
  for (const chain of [['lightning'],['ice'],['fire'],['wind'],['mirror'],['ice','wind'],['lightning','wind'],['wind','fire']]) {
    const run=createExplorePractice({obstacles:[]});
    isolatedField(run);
    assert.ok(!run.enemies.some(e=>e.destructible));
    const seal=run.exploration.seals[1], hp=seal.hp;
    Object.assign(run.player,{x:seal.x,y:seal.y+2.35});
    run._autoCooldown=Infinity;
    for (let i=0;i<10;i++)run.step(.1);
    assert.equal(seal.hp,hp);
    run.phase='upgrade';run.step(.2);assert.equal(seal.hp,hp);run.phase='play';
    run.ownedSpells=[...new Set(chain)];for (const k of chain)run.progress.ranks[k]=1;
    run._autoCooldown=0;
    assert.ok(run.setSpellChain(chain), chain.join('>'));
    for (let i=0;i<160 && !seal.dead;i++)run.step(.1);
    assert.equal(seal.hp,0,chain.join('>'));
    assert.equal(run.exploration.destroyed,1);
    assert.equal(run.stats.kills,0);
    assert.equal(run.progress.xp,0);
    const e=run.events.find(e=>e.type==='tideSealBreak');
    assert.ok(e&&e.sealId===seal.sealId&&e.hp===0);
    assert.equal(run.snapshot().enemies.length,0);
    const fresh=run.restart();
    assert.equal(fresh.chapterInfo.exploration.destroyed,0);
    assert.ok(fresh.chapterInfo.exploration.seals.every(s=>!s.destroyed && s.hp===s.maxHp));
  }
});

test('the optional bell chest shows and grants spell power when tempo is already full', () => {
  const run = createExplorePractice();
  run.progress.utility.tempo=5;
  const preview=run.snapshot().chapterInfo.exploration.shards.find(s => s.id==='bell');
  assert.match(preview.reward,/杖芯磨砺/);
  const interval=run.castInterval(run.spellChain), power=run.castModifiers(run.spell).trialPower;
  Object.assign(run.player,{x:preview.x,y:preview.y});
  run.step(.02);
  assert.equal(run.progress.utility.tempo,5);
  assert.equal(run.progress.utility.focus,1);
  assert.equal(run.castInterval(run.spellChain),interval);
  assert.ok(run.castModifiers(run.spell).trialPower>=power*1.08);
  assert.equal(run.exploration.destroyed,0);
  assert.equal(run.events.find(e=>e.type==='tideShard')?.reward,preview.reward);
});
