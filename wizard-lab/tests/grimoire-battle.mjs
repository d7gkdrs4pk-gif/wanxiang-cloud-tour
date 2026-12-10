import assert from 'node:assert/strict';
import test from 'node:test';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';

const frame=1/60;
const fresh=options=>createGrimoireBattle({obstacles:[],...options});
function walk(run,where) {
  for(let i=0;i<220 && run.phase==='play';i++) {
    const dx=where.x-run.player.x,dy=where.y-run.player.y,d=Math.hypot(dx,dy);
    if (d<.08) break;
    run.step(frame,{x:dx/d,y:dy/d});
  }
}
function elite(run,index) {
  const guard=run.exploration.seals[index].guardians[0];
  guard.wardActive=true;
  assert.ok(run._damageEnemy(guard,guard.hp,'sword',guard.id,run.player).killed);
  return guard;
}
function collect(run,page) {
  Object.assign(run.player,{x:page.x,y:page.y});
  for(let i=0;i<30;i++) {
    if (run.phase==='upgrade') run.chooseUpgrade(run.progress.choices[0].id);
    run.step(frame);
  }
}

test('only walking into the folio opens a page choice; only the second ward teaches the reserve element',()=>{
  const run=fresh();
  run.time=40;
  run.step(frame);
  assert.equal(run.phase,'play');
  assert.equal(run.bookChest.opened,false);
  walk(run,run.bookChest);
  assert.deepEqual(run.progress.choices.map(c=>c.id),['school:fire','school:wind']);
  const frozen=run.time;
  run.step(1,{x:1,y:0});
  assert.equal(run.time,frozen);
  assert.ok(run.chooseUpgrade('school:wind'));
  assert.deepEqual(run.spellChain,['ice','wind']);
  assert.equal(run.chooseUpgrade('school:fire'),false);
  elite(run,0);run.step(frame);
  assert.deepEqual(run.ownedSpells,['ice','wind']);
  elite(run,1);run.step(frame);
  assert.deepEqual(run.ownedSpells,['ice','wind','fire']);
  assert.deepEqual(run.spellChain,['ice','wind']);
  assert.equal(run.setSpellChain(['ice','wind','fire']),false);
});

test('actual elite kills leave distinct pages at their feet until touched; later pickups respect the equipped slot',()=>{
  const run=fresh();
  const guard=elite(run,0),first=run.bookLoot[0];
  assert.equal(first.sourceWard,guard.wardId);
  assert.ok(Math.hypot(first.x-guard.x,first.y-guard.y)<.01);
  assert.deepEqual(run.bookRules,[]);
  const stillFresh=run._damageEnemy(guard,999,'sword',guard.id,run.player);
  assert.equal(stillFresh.killed,false);
  assert.equal(run.bookLoot.length,1);
  collect(run,first);
  assert.equal(run.glassRule,first.ruleId);
  assert.equal(run.equipBookRule('unknown'),false);
  assert.ok(run.equipBookRule(null));
  elite(run,1);elite(run,2);elite(run,3);
  const onGround=[...run.bookLoot];
  assert.equal(onGround.length,2);
  for (const page of onGround) collect(run,page);
  assert.deepEqual([...run.bookRules].sort(),['pull','split','trace']);
  assert.equal(run.glassRule,null,'deliberately keeping the slot empty should be respected');
  assert.equal(run.bookLoot.length,0);
});

test('a new visit can equip the permanent library; experience trains owned pages and uncapped attributes',()=>{
  const run=fresh({knownSpells:['fire','wind','unknown'],knownRules:['trace','pull','unknown']});
  assert.deepEqual(run.spellChain,['ice']);assert.ok(run.bookChest.skipped);
  assert.deepEqual(run.bookRules,['trace','pull']);
  assert.ok(run.setSpellChain(['wind','fire']));assert.ok(run.equipBookRule('trace'));
  run.progress.utility.tempo=run.progress.utility.stride=5;
  for(let i=0;i<15;i++) {
    run.time+=4;
    run.progress.xp=run.progress.nextXp;
    run._checkLevel();
    assert.ok(run.progress.choices.every(c=>['train','utility'].includes(c.kind)));
    assert.ok(run.progress.choices.every(c=>!['stride','tempo'].includes(c.key)));
    const choice=run.progress.choices.find(c=>c.kind==='train')??run.progress.choices[0];
    assert.ok(run.chooseUpgrade(choice.id));
  }
  assert.ok(run.progress.ranks.wind>1);
  assert.equal(run.progress.ranks.wind,2,'before the champion, rank 2 is the cap');
  const reset=run.restart();
  assert.deepEqual(reset.spellChain,['ice']);
  assert.equal(reset.progress.ranks.wind,1);
  assert.equal(reset.progress.level,1);
  assert.deepEqual(reset.grimoire.knownRules,['trace','pull']);
});

test('one windup, two overlapping wind shapes and a glass field keep their own rules when the book changes',()=>{
  const run=fresh({knownSpells:['fire','wind'],knownRules:['trace','split']});
  run.player.x=run.player.y=0;
  run.enemies=[];
  for (const [x,y] of [[1.4,.1],[1.9,.2],[2.2,-.4]]) {
    const target=run._spawnMob({x,y},'mote');
    Object.assign(target,{hp:100,maxHp:100,speed:0,spawnT:0});
  }
  run.setSpellChain(['ice','fire']);run.equipBookRule('trace');
  assert.ok(run._beginAuto());
  const windup=run._pendingAuto,cd=run._autoCooldown;
  run.setSpellChain(['wind','ice']);run.equipBookRule('split');
  assert.equal(run._pendingAuto,windup);assert.equal(run._autoCooldown,cd);
  for(let i=0;i<40 && !run.glassFields.length;i++)run.step(frame);
  const oldField=run.glassFields[0];assert.ok(oldField,'the sword begun with trace must place its field');
  const launch=()=>run._releaseAuto({payload:run._payload(run.spell,++run._castSerial)});
  assert.ok(launch());
  const front=run.areas.at(-1);assert.equal(front.kind,'frost-front');
  run.setSpellChain(['ice','wind']);assert.ok(launch());
  const orbit=run.areas.at(-1);assert.equal(orbit.kind,'orbit');
  run.setSpellChain(['fire','ice']);
  const x=front.x,y=front.y,rotation=orbit.rotation;
  for(let i=0;i<16;i++)run.step(frame);
  assert.ok(Math.hypot(front.x-x,front.y-y)>0);
  assert.ok(orbit.rotation>rotation && orbit.blades.length>0);
  assert.ok(run.glassFields.includes(oldField));
  assert.ok(run.stats.configChanges>=4);
});
