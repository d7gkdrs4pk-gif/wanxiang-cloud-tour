import assert from 'node:assert/strict';
import test from 'node:test';
import {createGlassBattle} from '../atelier/glass-battle.js';
import {createChapterJournal} from '../atelier/chapter-journal.js';
import {createCampaignBattle} from '../atelier/equipment-runs.js';

const frame = 1 / 60;

function nextDraft(run, expected) {
  for (let i = 0; i < 60 * 35; i++) {
    if (run.phase === 'upgrade') {
      if (run.progress.choices.some(choice => expected.includes(choice.id))) {
        return run.progress.choices.map(choice => choice.id);
      }
      assert.ok(run.chooseUpgrade(run.progress.choices[0].id));
    }
    assert.equal(run.phase, 'play');
    const angle = run.time * .56;
    run.step(frame, {x:Math.cos(angle), y:Math.sin(angle)});
  }
  assert.fail('Did not reach draft '+expected.join('/'));
}

function build(run, school, rule) {
  nextDraft(run, ['school:'+school]);
  assert.ok(run.chooseUpgrade('school:'+school));
  nextDraft(run, ['rule:'+rule]);
  assert.ok(run.chooseUpgrade('rule:'+rule));
}

test('a page unlocks a reversible combination; a single rule survives reordering and never occupies a page slot', () => {
  const run = createGlassBattle();
  assert.deepEqual(run.spellChain, ['ice']);
  assert.equal(run.snapshot().spellSlots, 2);
  assert.equal(run.summonBoss(), false);
  assert.deepEqual(nextDraft(run,['school:fire']), ['school:fire','school:wind']);
  const before = run.snapshot();
  run.step(.2, {x:1,y:1});
  const after = run.snapshot();
  assert.equal(before.time, after.time);
  assert.deepEqual(before.player, after.player);
  assert.deepEqual(before.enemies, after.enemies);
  assert.deepEqual(before.projectiles, after.projectiles);
  assert.equal(run.chooseUpgrade('rule:trace'), false);
  assert.ok(run.chooseUpgrade('school:fire'));
  assert.deepEqual(run.spellChain, ['ice','fire']);
  assert.ok(run.setSpellChain(['fire','ice']));
  assert.equal(run.setSpellChain(['fire','wind']), false);

  const options = nextDraft(run, ['rule:split']);
  assert.deepEqual(new Set(options),new Set(['rule:trace','rule:split','rule:pull']));
  assert.equal(run.chooseUpgrade('school:wind'), false);
  assert.ok(run.chooseUpgrade('rule:split'));
  assert.equal(run.chooseUpgrade('rule:pull'), false);
  assert.deepEqual(run.spellChain, ['fire','ice']);
  assert.ok(run.setSpellChain(['ice','fire']));
  assert.equal(run.snapshot().gardenTrial.rule,'split');
  assert.equal(run.setSpellChain(['ice','fire','ice']), false);
});

// Hold the cast origin, ranks and enemy formation fixed. The real chapter hit and
// freeze pipeline runs in these fixtures; wave pressure is covered separately.
function firstImpact(school, rule, reverse) {
  const run = createGlassBattle({obstacles:[]});
  build(run, school, rule);
  run.player.x = run.player.y = 0;
  run.enemies = [];
  run._spawnClock = Infinity;
  run.packClock.nextAt = Infinity;
  const chain = reverse ? [school,'ice'] : ['ice',school];
  assert.ok(run.setSpellChain(chain));
  const offsets = [[1.4,.1],[2,.56],[2.15,-.5],[2.9,.1],[3.4,1.1],[3.7,-1]];
  const targets = offsets.map(([x,y]) => {
    const foe = run._spawnMob({x,y},'mote');
    foe.hp = foe.maxHp = 100;
    foe.speed = 0;
    foe.spawnT = 0;
    return foe;
  });
  const payload = run._payload(run.spell, ++run._castSerial);
  assert.ok(run._releaseAuto({payload}));
  run._autoCooldown = Infinity;
  const result = {
    shots:run.projectiles.map(p=>p.kind), areas:run.areas.map(a=>a.kind), events:[], peakFields:0,
    targets, offsets, run
  };
  let lastId = 0;
  for (let i=0; i<150; i++) {
    for (const event of run.events) {
      if (event.id <= lastId) continue;
      lastId = event.id;
      if (event.type.startsWith('garden')) result.events.push(event);
    }
    result.peakFields = Math.max(result.peakFields, run.snapshot().gardenTrial.fields.length);
    run.step(frame);
  }
  assert.ok(targets.some(e=>e.hp<100));
  return result;
}

test('changing the lead page changes the real carrier, while the same impact rule still resolves', () => {
  const ice = firstImpact('fire','split',false);
  const fire = firstImpact('fire','split',true);
  assert.deepEqual(ice.shots, ['sword','sword']);
  assert.equal(fire.shots.length,1);
  assert.notEqual(fire.shots[0],ice.shots[0]);
  for (const result of [ice,fire]) {
    const split = result.events.filter(e=>e.type==='gardenRefract');
    assert.equal(split.length,1,'one refraction per cast, including burst damage');
    assert.ok(split[0].targets.length>0 && split[0].targets.length<=2);
  }
});

test('paired wind forms can leave the same bounded two-pulse field', () => {
  const wheel = firstImpact('wind','trace',false);
  const front = firstImpact('wind','trace',true);
  assert.deepEqual(wheel.areas, ['orbit']);
  assert.deepEqual(front.areas, ['frost-front']);
  for(const result of [wheel,front]) {
    assert.equal(result.peakFields,1);
    assert.equal(result.events.filter(e=>e.type==='gardenTrace').length,1);
    const pulses = result.events.filter(e=>e.type==='gardenTracePulse');
    assert.equal(pulses.length,2);
    assert.ok(pulses.every(pulse=>pulse.targets.length<=3));
    assert.equal(result.run.snapshot().gardenTrial.fields.length,0);
  }
});

test('the gather rule selects at most three nearby ordinary enemies per release', () => {
  for(const reverse of [true,false]) {
    const result=firstImpact('fire','pull',reverse);
    const gathered=result.events.filter(e=>e.type==='gardenGather');
    assert.equal(gathered.length,1);
    assert.ok(gathered[0].targets.length>0 && gathered[0].targets.length<=3);
  }
});

test('retiring, restarting and trying the sample cannot alter an awakened chapter journal', () => {
  const receipts = new Map([1,2].map(n=>['wanxiang.wizard.chapters.v1.run.old'+n,
    JSON.stringify({chapter:n,outcome:'won',experiment:false})]));
  const storage={
    get length(){return receipts.size;}, key(i){return [...receipts.keys()][i]??null;},
    getItem(k){return receipts.get(k)??null;}, setItem(k,v){receipts.set(k,String(v));}
  };
  const journal=createChapterJournal(storage), before=journal.view(), bytes=[...receipts];
  assert.equal(before.comboAwakened,true);
  const run=createGlassBattle();
  build(run,'fire','trace');
  assert.equal(run.snapshot().practice,true);
  run.retire();
  assert.equal(run.snapshot().phase,'retired');
  assert.deepEqual(journal.settle('g1-retired',run.snapshot()),before);
  const fresh=run.restart();
  assert.deepEqual(fresh.spellChain,['ice']);
  assert.equal(fresh.spellSlots,2);
  assert.equal(fresh.gardenTrial.rule,null);
  assert.deepEqual(fresh.gardenTrial.fields,[]);
  assert.equal(fresh.chapterInfo.exploration.destroyed,0);
  assert.deepEqual([...receipts],bytes);
  for (const chapter of [1,2,3]) {
    const normal=createCampaignBattle({chapter,comboAwakened:true},chapter>1).snapshot();
    assert.equal('gardenTrial' in normal,false);
    assert.equal(normal.chapterInfo.exploration.seals.length,4);
  }
});

test('two broken wards grant the reserve without changing the equipped order, and four are required for the altar', () => {
  const run=createGlassBattle({obstacles:[]});
  build(run,'wind','pull');
  assert.ok(run.setSpellChain(['wind','ice']));
  function clear(seal) {
    const guard=seal.guardians[0];
    Object.assign(run.player,{x:guard.x+.7,y:guard.y});
    run.step(frame);
    assert.ok(guard.wardActive);
    for(const defender of seal.guardians) {
      run._damageEnemy(defender,defender.hp+1,'test-clear',null,run.player);
    }
    run.step(frame);
    assert.ok(seal.destroyed);
    if(run.phase==='upgrade')run.chooseUpgrade(run.progress.choices[0].id);
  }
  const seal=run.exploration.seals;
  clear(seal[0]);
  assert.deepEqual(run.ownedSpells,['ice','wind']);
  clear(seal[1]);
  assert.deepEqual(run.ownedSpells,['ice','wind','fire']);
  assert.deepEqual(run.spellChain,['wind','ice']);
  assert.equal(run.snapshot().gardenTrial.reserveSchool,'fire');
  assert.equal(run.setSpellChain(['ice','fire','wind']),false);
  assert.ok(run.setSpellChain(['fire','wind']));
  assert.ok(run.setSpellChain(['wind','fire']));
  assert.equal(run.snapshot().gardenTrial.rule,'pull');
  Object.assign(run.player,{x:run.exploration.altar.x,y:run.exploration.altar.y});
  assert.equal(run.summonBoss(),false);
  clear(seal[2]);
  clear(seal[3]);
  assert.equal(run.summonBoss(),false);
  Object.assign(run.player,{x:run.exploration.altar.x,y:run.exploration.altar.y});
  assert.equal(run.summonBoss(),true);
  assert.equal(run.summonBoss(),false);
  assert.deepEqual(run.ownedSpells,['ice','wind','fire']);
  assert.ok(run.enemies.some(enemy=>enemy.combatRank==='boss' && enemy.hp>0));
});

test('separate impact tickets cap live field count, single-page casts do not invoke the paired rule', () => {
  const run=createGlassBattle({obstacles:[]});
  build(run,'fire','trace');
  run.enemies=[];
  const target=run._spawnMob({x:1,y:2.3},'mote');
  target.hp=target.maxHp=1000;
  function strike() {
    const origin={x:0,y:2.3};
    const payload=run._payload(run.spell,++run._castSerial);
    // Simulate the contact stage of two swords belonging to the same cast.
    for(let i=0;i<2;i++)run._resolveHit(target,'sword',i,origin,payload,1,{},false,false);
  }
  assert.ok(run.setSpellChain(['ice']));
  strike();
  assert.equal(run.snapshot().gardenTrial.fields.length,0);
  assert.ok(run.setSpellChain(['ice','fire']));
  const before=run.snapshot().gardenTrial.counters.procs;
  for(let i=0;i<9;i++)strike();
  const state=run.snapshot().gardenTrial;
  assert.equal(state.counters.procs-before,9);
  assert.equal(state.counters.peakFields,4);
  assert.equal(state.fields.length,4);
  assert.ok(run.setSpellChain(['fire','ice']));
  assert.equal(run.snapshot().gardenTrial.fields.length,0);
  assert.equal(run.snapshot().gardenTrial.rule,'trace');
});

test('a root cannot pull an elite or a creature screened by a planter', () => {
  const run=createGlassBattle({obstacles:[]});
  build(run,'fire','pull');
  run.enemies=[];
  const mob=(x,y,rank) => {
    const enemy=run._spawnMob({x,y},'mote');
    Object.assign(enemy,{hp:100,maxHp:100,speed:0,spawnT:0,combatRank:rank});
    return enemy;
  };
  const host=mob(0,0), normal=mob(0,1), elite=mob(0,-1,'elite'), hidden=mob(2,0);
  run.obstacles.push({id:'fixture-planter',x:1,y:0,r:.3});
  run._resolveHit(host,'sword',20,{x:-1,y:0},run._payload(run.spell,++run._castSerial),1,{},false,false);
  const gather=run.events.findLast(e=>e.type==='gardenGather');
  assert.deepEqual(gather.targets.map(t=>t.id),[normal.id]);
  assert.ok(normal.y<1);
  assert.deepEqual([elite.x,elite.y],[0,-1]);
  assert.deepEqual([hidden.x,hidden.y],[2,0]);
});

test('fallback drafts count toward real level rewards and overflow XP never sticks at a full bar', () => {
  const run=createGlassBattle({obstacles:[]});
  // Make both timed offers before earning any XP.
  run.time=8;
  run.step(frame);
  assert.ok(run.chooseUpgrade('school:fire'));
  run.time=25;
  run.step(frame);
  assert.ok(run.chooseUpgrade('rule:split'));
  assert.equal(run.progress.level,1);
  run.progress.xp=19+24;
  run._checkLevel();
  assert.equal(run.progress.level,3);
  assert.equal(run.progress.xp,0);
  assert.equal(run.progress.nextXp,56);
  run.time+=8;
  run.step(frame);
  assert.equal(run.phase,'play','already claimed both level rewards through the safe windows');

  const thirdThreshold=run.progress.nextXp;
  run.progress.xp+=thirdThreshold+9;
  run._checkLevel();
  assert.equal(run.phase,'upgrade');
  assert.equal(run.progress.level,4);
  assert.equal(run.progress.xp,9);
  assert.ok(run.progress.choices.every(c=>c.kind!=='learn' && !['school-page','rule-card'].includes(c.kind)));
  assert.ok(run.chooseUpgrade(run.progress.choices[0].id));
  assert.equal(run.phase,'play');
});

test('the optional coffer waits for both choices and for the player to step off its tile', () => {
  const run=createGlassBattle({obstacles:[]});
  const original=createCampaignBattle({chapter:1,seed:run.seed,obstacles:[]},false);
  const site=original.exploration.shards.find(s=>s.id==='field-coffer');
  assert.ok(site);
  assert.equal(run.exploration.shards.length,0);
  build(run,'fire','trace');
  const pickedAt=run.time;
  Object.assign(run.player,{x:site.x,y:site.y});
  for(let i=0;i<60*4;i++)run.step(frame);
  assert.ok(run.time>pickedAt+3);
  assert.equal(run.exploration.shards.length,0);
  Object.assign(run.player,{x:site.x+3,y:site.y});
  run.step(frame);
  assert.ok(run.exploration.shards.some(chest=>chest.id===site.id));
  assert.equal(run.exploration.collected,0);
});
