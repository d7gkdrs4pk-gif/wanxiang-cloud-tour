import test from 'node:test';
import assert from 'node:assert/strict';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';
import {BATTLE_OBSTACLES} from '../atelier/rules.js';

const vortex=['fire','wind'],stream=['wind','fire'],ice=['ice'];
function crossGarden(first,second,showcase=true) {
  const run=createGrimoireBattle({refinedIce:true,knownSpells:['wind','fire'],obstacles:BATTLE_OBSTACLES,
    routeEncounter:true,encounterShowcase:showcase});
  assert.ok(run.setSpellChain(first));
  const events=[];
  const at={},positions={};
  let lastId=0,switched=false;
  for (let i=0;i<60*60 && !['lost','won'].includes(run.phase);i++) {
    if (run.phase==='upgrade') {assert.ok(run.chooseUpgrade(run.progress.choices[0].id));continue;}
    const road=run.grimoireEncounter;
    if (at[road.stage]===undefined) {
      at[road.stage]=run.time;
      positions[road.stage]=run.enemies.filter(e=>e.grimoireRank).map(e=>({x:e.x,y:e.y}));
    }
    if (road.stage==='complete') break;
    if (road.stage==='walk' && !switched) {assert.ok(run.setSpellChain(second));switched=true;}
    const dx=.45-run.player.x,dy=7.6-run.player.y,d=Math.hypot(dx,dy);
    const moving=d>.07 && (road.stage==='walk'||road.stage==='lane');
    run.step(1/60,moving?{x:dx/d,y:dy/d}:{});
    for(const event of run.events)if(event.id>lastId){events.push(event);lastId=event.id;}
  }
  return {run,events,at,positions};
}

test('a real descending garden route resolves both tactical stamps, then wins only the dedicated showcase',()=>{
  const {run,at,positions,events}=crossGarden(vortex,stream);
  const road=run.snapshot().grimoireEncounter;
  assert.equal(run.phase,'won');
  assert.equal(run.elite.defeated,false);
  assert.deepEqual([road.stage,road.shooters.kills,road.pursuers.kills],['complete',2,5]);
  assert.equal(road.vortexBest,2);
  assert.equal(road.streamBest,5);
  assert.ok(road.vortexMastered && road.mastered);
  assert.equal(events.filter(e=>e.type==='grimoireCourtyardMastered').length,1);
  assert.equal(events.filter(e=>e.type==='grimoireLaneMastered').length,1);
  assert.ok(events.some(e=>e.type==='casterShot'),'a shooter fired an actual interceptable bolt');
  assert.equal(positions.courtyard.length,2);
  assert.ok(Math.abs(positions.courtyard[0].x-positions.courtyard[1].x)>5);
  assert.equal(positions.lane.length,5);
  assert.ok(Math.max(...positions.lane.map(p=>p.x))-Math.min(...positions.lane.map(p=>p.x))<.3);
  const reversed=crossGarden(stream,vortex);
  assert.equal(reversed.run.phase,'won','both stages remain playable in opposite order');
  assert.ok(reversed.at.walk>at.walk,'separated, side-stepping shooters favour the tracking vortex');
  assert.ok(reversed.run.time-reversed.at.lane>run.time-at.lane,'single-file pursuers favour the straight stream');
  assert.equal(reversed.run.grimoireEncounter.mastered,false);
  assert.equal(reversed.run.grimoireEncounter.vortexMastered,false);
  const restarted=run.restart({obstacles:BATTLE_OBSTACLES});
  assert.equal(restarted.grimoireEncounter.stage,'locked');
  assert.equal(restarted.grimoireEncounter.streamBest,0);
  assert.equal(restarted.grimoireEncounter.vortexBest,0);
});

test('basic ice completes the quick duel and a regular garden with both pages continues to its four wards',()=>{
  const alternate=crossGarden(ice,ice).run;
  assert.equal(alternate.phase,'won');
  assert.equal(alternate.grimoireEncounter.streamBest,0);
  assert.equal(alternate.grimoireEncounter.vortexBest,0);
  const ordinary=crossGarden(vortex,stream,false).run;
  assert.equal(ordinary.grimoireEncounter.stage,'complete');
  assert.equal(ordinary.phase,'play');
  assert.equal(ordinary.exploration.required,4);
  assert.equal(ordinary.elite.spawned,false);
});

test('a fresh regular book has no scripted squad until both elements are owned; the old edition has no route',()=>{
  const old=createGrimoireBattle({knownSpells:['wind','fire']});
  assert.equal(old.snapshot().grimoireEncounter,undefined);
  const fresh=createGrimoireBattle({routeEncounter:true,obstacles:BATTLE_OBSTACLES});
  for(let i=0;i<180;i++) fresh.step(1/60,{});
  assert.equal(fresh.grimoireEncounter.stage,'locked');
  assert.equal(fresh.grimoireEncounter.shooters.spawned,0);
  assert.equal(fresh.grimoireEncounter.pursuers.spawned,0);
  assert.equal(fresh.enemies.filter(e=>e.grimoireRank).length,0);
});
