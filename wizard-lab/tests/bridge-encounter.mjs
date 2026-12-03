import assert from 'node:assert/strict';
import test from 'node:test';
import { createCampaignBattle, createBridgePractice } from '../atelier/equipment-runs.js';
import { bridgePiers } from '../atelier/corridor-bridges.js';
import { createChapterJournal } from '../atelier/chapter-journal.js';

test('both bridge rehearsals face the same legal formations, score real kills and end at the bridge', () => {
  const arrivals = [];
  for (const lead of ['ice','lightning']) {
    const b = createBridgePractice({lead});
    const initial = b.snapshot();
    assert.deepEqual(initial.spellChain, lead === 'ice' ? ['ice','lightning'] : ['lightning','ice']);
    const positions = initial.enemies.map(e=>[e.x,e.y,e.maxHp,e.type]);
    const groups = [];
    let last = 0;
    for (let tick=0; tick<550 && b.phase==='play'; tick++) {
      for (const e of b.events) {
        if (e.id<=last) continue;
        last=e.id;
        if (e.type==='bridgeArrival') groups.push(e.enemyIds.length);
      }
      b.step(.1);
    }
    const s=b.snapshot(), bridge=s.chapterInfo.bridge;
    assert.deepEqual(groups,[4,10]);
    arrivals.push(positions);
    assert.equal(s.phase,'won');
    assert.equal(s.practice,true);
    assert.equal(s.progress.level,1);
    assert.equal(bridge.phase,'cleared');
    assert.equal(bridge.kills,14);
    assert.equal(s.stats.kills,14);
    assert.equal(s.elite.defeated,false);
    const journal=createChapterJournal(null);
    assert.deepEqual(journal.settle('test-bridge',s).completedChapters,[]);
    const f=s.frostCircuit.totals;
    assert.ok(lead==='ice' ? f.bestShellHits>=3 : f.bestBlocked>=2);
    assert.ok(lead==='ice' ? f.frostLocks===0 : f.shellsPlanted===0);
    assert.deepEqual(b.restart().enemies.map(e=>[e.x,e.y,e.maxHp,e.type]),positions);
  }
  assert.deepEqual(...arrivals);
});

test('the true corridor bridge has two impassable piers, a traversable middle and legal lure placement', () => {
  const b=createBridgePractice();
  const {x,y} = b.bridge;
  const piers=bridgePiers.filter(p=>Math.abs(p.x-x)<.01&&Math.abs(p.y-y)<2);
  assert.equal(piers.length,2);
  for (const p of piers) assert.equal(b.terrainLegal(p.x,p.y,b.player.r),false);
  assert.ok(b.terrainLegal(x,y,b.player.r));
  for(let i=0;i<22;i++) b.step(.1,{x:1,y:0});
  assert.ok(b.player.x>x+1);
  assert.ok(b.deployLure());
  assert.equal(b.deployLure(),false);
  for(let i=0;i<15;i++) b.step(.1);
  assert.ok(b.snapshot().lure.attractedCount>0);
});

test('a regular corridor approach gets its two waves while retaining earned schools and normal progression', () => {
  const b=createCampaignBattle({chapter:2,seed:29911},true);
  assert.deepEqual(b.spellChain,['lightning']);
  for(let i=0;i<450 && b.bridge.groups<2;i++) {
    if (b.phase==='upgrade') {
      const card=b.progress.choices.find(c=>c.kind==='train')??b.progress.choices[0];
      assert.ok(b.chooseUpgrade(card.id));
    }
    b.step(.1);
  }
  assert.equal(b.bridge.groups,2);
  assert.notEqual(b.snapshot().practice,true);
  assert.deepEqual(b.ownedSpells,['lightning']);
  assert.ok(b.bridge.arrived>=4);
  assert.equal(b.restart().chapterInfo.bridge.phase,'waiting');
  assert.equal(createCampaignBattle({chapter:1},false).snapshot().chapterInfo.bridge,undefined);
});
