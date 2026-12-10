import test from 'node:test';
import assert from 'node:assert/strict';
import {createGrimoireMastery} from '../atelier/grimoire-mastery.js';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';
import {BATTLE_OBSTACLES} from '../atelier/rules.js';

function store() {
  const values=new Map();
  return {values,writes:0,reads:0,
    getItem(k){this.reads++;return values.get(k)??null;},
    setItem(k,v){this.writes++;values.set(k,v);}};
}

test('ordinary wind/fire encounters award two marginal stamps without rewriting old pages or recording repeated hits',()=>{
  const disk=store(),old='wanxiang.wizard.grimoire.v1.spells.fire';
  disk.values.set(old,'1');
  const mastery=createGrimoireMastery(disk);
  const run=createGrimoireBattle({routeEncounter:true,refinedIce:true,knownSpells:['fire','wind'],obstacles:BATTLE_OBSTACLES});
  assert.ok(run.setSpellChain(['fire','wind']));
  let reversed=false;
  const awards=[];
  for(let i=0;i<3600 && run.grimoireEncounter.stage!=='complete';i++){
    if(run.phase==='upgrade'){assert.ok(run.chooseUpgrade(run.progress.choices[0].id));continue;}
    assert.equal(run.phase,'play');
    const encounter=run.grimoireEncounter;
    if(!reversed && encounter.stage==='walk'){assert.ok(run.setSpellChain(['wind','fire']));reversed=true;}
    const dx=encounter.target.x-run.player.x,dy=encounter.target.y-run.player.y;
    const d=Math.hypot(dx,dy);
    const move=reversed && d>.07?{x:dx/d,y:dy/d}:{x:0,y:0};
    run.step(1/60,move);
    awards.push(...mastery.update(encounter));
  }
  assert.equal(run.grimoireEncounter.stage,'complete');
  assert.deepEqual(awards,['pursuit','crossfire']);
  assert.deepEqual(mastery.view().progress,{pursuit:2,crossfire:3});
  assert.equal(disk.writes,2);
  assert.equal(disk.values.get(old),'1');
  const reads=disk.reads;
  for(let i=0;i<600;i++)mastery.update(run.grimoireEncounter);
  assert.equal(disk.reads,reads);
  assert.equal(disk.writes,2);
  mastery.beginRun();
  assert.deepEqual(mastery.view(),{earned:awards,newInRun:[],progress:{pursuit:0,crossfire:0},persistent:true});
  assert.deepEqual(createGrimoireMastery(disk).view(),mastery.view());
});

test('unfinished challenges, borrowed stamps, denied storage and concurrent shelves stay independent',()=>{
  const disk=store(),a=createGrimoireMastery(disk),b=createGrimoireMastery(disk),trial=createGrimoireMastery(null);
  assert.deepEqual(a.update({vortexBest:1,streamBest:2}),[]);
  assert.deepEqual(trial.update({vortexMastered:true,vortexBest:2}),['pursuit']);
  assert.deepEqual(createGrimoireMastery(disk).view().earned,[]);
  b.update({mastered:true,streamBest:3});
  a.update({vortexMastered:true,vortexBest:2,mastered:true,streamBest:4});
  assert.deepEqual(a.view().newInRun,['pursuit']);
  assert.equal(disk.writes,2);
  assert.equal(a.view().progress.crossfire,3);
  assert.equal(trial.view().persistent,false);
  assert.deepEqual(trial.view().earned,['pursuit']);
  const denied=store(),restore=denied.setItem;
  denied.setItem=()=>{throw Error('storage disabled');};
  const book=createGrimoireMastery(denied);
  assert.deepEqual(book.update({mastered:true,streamBest:3}),['crossfire']);
  assert.equal(book.view().persistent,false);
  assert.deepEqual(book.view().newInRun,['crossfire']);
  denied.setItem=restore;book.beginRun();
  assert.equal(book.view().persistent,true);
  assert.deepEqual(createGrimoireMastery(denied).view().earned,['crossfire']);
});
