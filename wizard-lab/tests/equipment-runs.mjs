import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCampaignBattle, EquipmentPractice } from '../atelier/equipment-runs.js';
import { describeTrialSpell } from '../atelier/trial-readout.js';
import { BATTLE_OBSTACLES } from '../atelier/rules.js';

test('practice starts with the same real enemies for either tip, and its readout uses actual first-contact damage', () => {
  const plain = new EquipmentPractice({staffTip:'plain', obstacles:BATTLE_OBSTACLES});
  const fork = new EquipmentPractice({obstacles:BATTLE_OBSTACLES});
  const lineup = run => run.enemies.map(({id,x,y,hp,type}) => ({id,x,y,hp,type}));
  const opening = lineup(plain);
  assert.equal(opening.length, 6);
  assert.deepEqual(lineup(fork), opening);
  for (const [run,expected,targets] of [[plain,2.3,3],[fork,1.955,4]]) {
    assert.equal(run.snapshot().practice, true);
    assert.ok(describeTrialSpell(run,run.spell).numbers.includes(String(expected)));
    for (let i=0;i<60;i++) run.step(1/60);
    const hits = run.events.filter(e=>e.type==='chainHit');
    assert.equal(new Set(hits.map(e=>e.enemyId)).size, targets);
    for (const hit of hits) assert.ok(Math.abs(hit.damage-expected)<1e-9);
    assert.ok(run.deployLure());
    run.restart();
    assert.equal(run.snapshot().lure.charges, 1);
    assert.deepEqual(lineup(run), opening);
  }
});

test('formal loadouts follow the actual unlock and keep the tower start intact', () => {
  for(const chapter of [1,2,3]) {
    const options = {chapter,seed:109,staffTip:'fork',obstacles:BATTLE_OBSTACLES};
    const old = createCampaignBattle(options,false), equipped = createCampaignBattle(options,true);
    assert.equal(typeof old.deployLure, 'undefined');
    assert.equal(equipped.snapshot().staffTip, 'fork');
    assert.deepEqual(equipped.spellChain,old.spellChain);
    assert.ok(equipped.deployLure());
    assert.deepEqual(equipped.snapshot().chapterInfo.number,chapter);
  }
});
