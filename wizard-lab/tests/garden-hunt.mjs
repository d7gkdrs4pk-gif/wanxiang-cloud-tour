import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignBattle, createGardenPractice} from '../atelier/equipment-runs.js';
import {createChapterJournal} from '../atelier/chapter-journal.js';

function walk(run, x, y) {
  for (let tick = 0; tick < 480; tick++) {
    if (run.phase === 'upgrade') {
      const pick = run.progress.choices.find(c => c.kind === 'train' && c.spellId === 'ice') ??
        run.progress.choices.find(c => c.key === 'vitality') ?? run.progress.choices[0];
      assert.ok(run.chooseUpgrade(pick.id));
    }
    assert.equal(run.phase, 'play');
    const dx = x-run.player.x, dy = y-run.player.y, d = Math.hypot(dx,dy);
    if (d < .13) return;
    run.step(1/30, {x:dx/d, y:dy/d});
  }
  assert.fail('Unreachable garden site '+[x,y]);
}

test('optional greenhouse chests affect actual speed and casting without ringing either bell', () => {
  const run = createGardenPractice(), hunt = run.exploration;
  const speed = run.player.speed, interval = run.castInterval(run.spellChain);
  assert.ok(run.snapshot().practice);
  walk(run,1,-1); walk(run,3.8,-1.2);
  assert.ok(run.player.speed > speed);
  assert.equal(hunt.collected,1);
  const at = hunt.shards[0].collectedAt;
  run.step(.1);
  assert.equal(hunt.shards[0].collectedAt,at);
  walk(run,1,-1); walk(run,-2,-3); walk(run,-9.2,-2.3);
  assert.ok(run.castInterval(run.spellChain) < interval);
  assert.equal(hunt.collected,2);
  assert.equal(hunt.awakened,0);
  assert.equal(run.summonGuardian(),false);
  assert.equal(hunt.summoned,false);
  assert.equal(run.snapshot().chapterInfo.exploration.shards[1].reward,hunt.shards[1].reward);
  const fresh = run.restart();
  assert.equal(fresh.chapterInfo.exploration.collected,0);
  assert.equal(fresh.player.speed,speed);
  assert.equal(run.castInterval(run.spellChain),interval);
});

test('both bell paths work without a chest and require a deliberate summon at the dais', () => {
  for (const practice of [true,false]) {
    const run = practice ? createGardenPractice() : createCampaignBattle({chapter:1,seed:14021},false);
    const hunt = run.exploration, snap = () => run.snapshot().chapterInfo.exploration;
    walk(run,4.2,5.4); assert.equal(hunt.awakened,1);
    walk(run,.1,2); walk(run,-4,1); walk(run,-8.1,-7);
    assert.equal(hunt.awakened,2); assert.equal(hunt.collected,0);
    assert.equal(run.summonGuardian(),false);
    assert.ok(snap().bells.every(bell => bell.activated && bell.activatedAt>0));
    walk(run,-4,1); walk(run,0,-.55);
    assert.equal(snap().canSummon,true);
    assert.equal(hunt.summoned,false);
    assert.ok(run.summonGuardian());
    const boss = run.enemies.find(e => e.elite);
    assert.equal(boss.combatName,'花园守卫');
    assert.equal(boss.hp,100); assert.equal(boss.hp,boss.maxHp);
    assert.equal(run.summonGuardian(),false);
    assert.equal(run.events.filter(e=>e.type==='gardenSummoned').length,1);
    if (practice) {
      run.waveIndex = 1;
      run.enemies = [boss];
      const reinforcement = run._spawnMob({x:3.1,y:2.5},'mote');
      assert.ok(reinforcement);
      assert.notEqual(reinforcement.combatRank,'elite');
      assert.equal(run.champions[0].spawned,false);
    }
    run._damageEnemy(boss,boss.hp,'sword',1,run.player);
    assert.equal(run.phase,'won');
    const view = createChapterJournal(null).settle('greenhouse',run.snapshot());
    assert.equal(view.lightningUnlocked,!practice);
    assert.equal(view.equipmentUnlocked,!practice);
    assert.equal(run.restart().chapterInfo.exploration.awakened,0);
  }
});

test('greenhouse waits past the old 4:15 spawn and late players can still defeat the crystal champion', () => {
  const run = createCampaignBattle({chapter:1,seed:34},true);
  run.time=255;
  run.step(.1);
  assert.equal(run.elite.spawned,false);
  assert.equal(run.exploration.awakened,0);
  run._spawnMob({x:3.1,y:2.5},'sprout');
  const champion=run.enemies.find(e=>e.combatName==='晶冠菇卫');
  assert.ok(champion);
  run._damageEnemy(champion,champion.maxHp,'fire',1,run.player);
  assert.ok(run.studyProgress().advanced);
  const equipped=run.restart({staffTip:'fork'});
  assert.equal(equipped.staffTip,'fork'); assert.equal(equipped.lure.charges,1);
  const legacy=createCampaignBattle({chapter:1,exploration:false},false);
  assert.equal(legacy.snapshot().chapterInfo.exploration,undefined);
  legacy.time=255; legacy.step(.1); assert.ok(legacy.elite.spawned);
});

test('a capped garden chest shows its replacement before opening and grants actual damage instead of a sixth rank', () => {
  for (const passive of ['stride','tempo']) {
    const run = createGardenPractice();
    const measureStrike = battle => {
      battle.enemies = [];
      battle._spawnClock = Infinity;
      const target = battle._spawnMob({x:battle.player.x,y:battle.player.y + 2},'mote');
      target.hp = target.maxHp = 64;
      target.speed = 0;
      const previous = battle.events.at(-1)?.id ?? 0;
      for (let frame=0;frame<180;frame++) {
        battle.step(1/60);
        const hit = battle.events.find(e => e.id > previous && e.enemyId === target.id && e.type === 'enemyHurt' && e.source === 'sword');
        if (hit) return hit.damage;
      }
      assert.fail('Missing automatic sword contact');
    };
    for (let i=0;i<5;i++) run.grantPassiveTreasure(passive);
    const before = measureStrike(createGardenPractice()), speed = run.player.speed, interval = run.castInterval(run.spellChain);
    const chest = run.snapshot().chapterInfo.exploration.shards.find(s=>s.id===passive);
    assert.match(chest.reward,/已满.*杖芯.*8%/);
    Object.assign(run.player,{x:chest.x,y:chest.y});
    run.step(1/60);
    const event = run.events.find(e=>e.type==='gardenTreasure');
    assert.equal(event.reward,chest.reward);
    assert.equal(run.progress.utility[passive],5);
    assert.equal(run.progress.utility.focus,1);
    assert.equal(run.player.speed,speed);
    assert.equal(run.castInterval(run.spellChain),interval);
    assert.equal(run.exploration.awakened,0);
    assert.ok(Math.abs(measureStrike(run)-before*1.08)<.001);
  }
});
