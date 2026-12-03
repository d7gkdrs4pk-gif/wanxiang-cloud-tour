import { test } from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignBattle,createExplorePractice,createBridgePractice,EquipmentPractice} from '../atelier/equipment-runs.js';

test('optional corridor salvage and a coffer give distinct rewards without advancing wards',()=>{
  const run=createExplorePractice();
  const hunt=run.exploration;
  assert.equal(run.snapshot().practice,true);
  const hp=run.player.maxHp,speed=run.player.speed,cooldown=run.castInterval(run.spellChain);
  for(const id of ['prism','wheel','field-coffer']){
    const chest=hunt.shards.find(site=>site.id===id);
    Object.assign(run.player,{x:chest.x,y:chest.y});
    run.step(.02);
    assert.ok(chest.collected && chest.collectedAt>0);
    if(id==='field-coffer'){
      assert.equal(run.phase,'upgrade');
      const card=run.progress.choices.find(c=>c.kind==='fieldRelic');
      assert.ok(run.chooseUpgrade(card.id));
    }
  }
  assert.equal(run.player.maxHp,hp+4);
  assert.equal(run.clockworkLure.charges,2);
  assert.equal(run.castInterval(run.spellChain),cooldown);
  assert.equal(run.player.speed,speed);
  assert.equal(hunt.destroyed,0);
  assert.equal(hunt.collected,3);
  assert.ok(run.fieldRelic.id);
  assert.equal(run.summonQueen(),false);
  const fresh=run.restart();
  assert.equal(fresh.practice,true);
  assert.equal(fresh.chapterInfo.exploration.collected,0);
  assert.equal(fresh.fieldRelic.id,null);
  assert.equal(fresh.lure.charges,1);
});

test('a field-salvaged frog works without permanent gear and resets; a paused player cannot collect it',()=>{
  const run=createCampaignBattle({chapter:2},false);
  const wheel=run.exploration.shards.find(shard=>shard.id==='wheel');
  Object.assign(run.player,{x:wheel.x,y:wheel.y});
  assert.equal(typeof run.deployLure,'undefined');
  run.phase='upgrade';run.step(.1);
  assert.equal(run.exploration.collected,0);
  run.phase='play';run.step(.1);run.step(.1);
  assert.equal(run.clockworkLure.charges,1);
  assert.equal(run.exploration.collected,1);
  assert.ok(run.deployLure());
  run.restart();
  assert.equal(typeof run.deployLure,'undefined');
  assert.equal(run.clockworkLure.charges,0);
  assert.equal(run.exploration.collected,0);
});

test('corridor practice rooms retain their old encounter and timed boss',()=>{
  const legacy=createCampaignBattle({chapter:2,exploration:false},false);
  for(const run of [legacy,createBridgePractice(),new EquipmentPractice()]){
    assert.equal(run.snapshot().chapterInfo.exploration,undefined);
  }
  legacy.time=390;legacy.step(.1);
  assert.ok(legacy.elite.spawned);
});
