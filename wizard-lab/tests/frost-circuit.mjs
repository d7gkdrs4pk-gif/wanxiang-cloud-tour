import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WindChapterBattle } from '../atelier/wind-battle.js';
import { MirrorChapterBattle } from '../atelier/mirror-chapter.js';
import { frostOrder } from '../atelier/ice-lightning.js';

const shellRecipe = ['ice', 'lightning'];
const lockRecipe = ['lightning', 'ice'];
const at = (sim, type) => sim.events.filter(event => event.type === type);
const runSteps = (sim, seconds) => {
  for (let frame=0; frame < Math.ceil(seconds*60); frame++) sim.step(1/60);
};

function scene(nodes = shellRecipe, obstacles = []) {
  const sim = new WindChapterBattle({ seed: 16039, chapter: 2, obstacles, mirrorUnlocked:true, comboAwakened:true, corridorHazards:false });
  sim.enemies = [];
  sim._spawnClock = Infinity;
  sim._autoCooldown = Infinity;
  sim.ownedSpells = [...new Set(nodes)];
  for (const id of nodes) sim.progress.ranks[id] = nodes.filter(node => node === id).length;
  assert.ok(sim.setSpellChain(nodes));
  return sim;
}

function mob(sim, x, y = 2.3, hp = 50, speed = 0) {
  const enemy = sim._spawnMob({x,y}, 'mote');
  assert.ok(enemy);
  enemy.hp = enemy.maxHp = hp;
  enemy.speed = speed;
  return enemy;
}

function cast(sim) {
  const release = sim._releaseAuto({ payload:sim._payload(sim.spell,++sim._castSerial) });
  assert.ok(release);
  sim._autoCooldown = Infinity;
}

test('ice first plants on the real impact even when lethal, discharging only after a new pursuer arrives', () => {
  const sim = scene(), host = mob(sim,2.6,2.3,1), bystander = mob(sim,3.35), arrival = mob(sim,5.0);
  cast(sim);
  runSteps(sim,.8);
  assert.ok(host.dead);
  assert.equal(at(sim,'chainHit').length,0);
  assert.equal(sim.frostTotals.shellsPlanted,1);
  assert.equal(sim.frostTotals.shellBursts,0);
  const shell = sim.snapshot().frostCircuit.shells[0];
  assert.equal(shell.hostId,host.id);
  assert.equal(shell.x,host.x);
  const before = [bystander.hp,arrival.hp];
  arrival.speed = 1.8;
  runSteps(sim,1.05);
  const [burst] = at(sim,'frostShellBurst');
  assert.equal(burst.triggerId,arrival.id);
  assert.deepEqual(new Set(burst.hitIds), new Set([arrival.id,bystander.id]));
  assert.deepEqual(burst.targets.map(target => target.damage),[2.6,2.6]);
  assert.ok(Math.abs(before[0]-bystander.hp-2.6)<1e-6);
  assert.ok(Math.abs(before[1]-arrival.hp-2.6)<1e-6);
  assert.equal(sim.frostTotals.bestShellHits,2);
  assert.equal(sim.frostShells.length,0);
});

test('lightning first freezes only the chain endpoint, then the real barrier stops a pursuing body', () => {
  const sim = scene(lockRecipe), first = mob(sim,1.5), middle = mob(sim,2.65), last = mob(sim,3.85);
  cast(sim);
  runSteps(sim,.2);
  assert.deepEqual(at(sim,'chainHit').map(hit=>hit.enemyId),[first.id,middle.id,last.id]);
  assert.equal(first.frozenT,0);
  assert.equal(middle.frozenT,0);
  assert.ok(last.frozenT>1.6);
  const [lock] = sim.snapshot().frostCircuit.locks;
  assert.equal(lock.x,last.x);
  assert.equal(lock.dx,1);
  const pursuer = mob(sim,5.45,2.3,50,1.6);
  runSteps(sim,.92);
  assert.ok(pursuer.x>=last.x+lock.r+pursuer.r-.04);
  assert.equal(sim.frostTotals.bestBlocked,1);
  assert.equal(at(sim,'frostBlock').filter(e=>e.enemyId===pursuer.id).length,1);
  last.dead=true;
  runSteps(sim,1.45);
  assert.equal(sim.frostLocks.length,0);
  assert.ok(pursuer.x < lock.x+lock.r);
});

test('shell bounds, pause, expiry and equipment changes preserve only actual results', () => {
  const sim = scene(), host=mob(sim,2.4);
  cast(sim);runSteps(sim,.45);
  assert.equal(sim.frostShells.length,1);
  const expiry=sim.frostShells[0].expiresAt;
  sim.phase='upgrade';runSteps(sim,2);sim.phase='play';
  assert.equal(sim.frostShells[0].expiresAt,expiry);
  runSteps(sim,4.1);
  assert.equal(sim.frostShells.length,0);
  assert.equal(sim.frostTotals.shellBursts,0);
  for(let i=0;i<6;i++){cast(sim);runSteps(sim,.25);}
  assert.equal(sim.frostShells.length,1);
  assert.equal(sim.frostTotals.shellsPlanted,2);
  assert.ok(host.hp>0);
  assert.ok(sim.setSpellChain(lockRecipe));
  assert.equal(sim.frostShells.length,0);
  assert.equal(sim.snapshot().frostCircuit.totals.shellsPlanted,2);
  assert.ok(sim.setSpellChain(shellRecipe));
  cast(sim);runSteps(sim,.5);
  assert.equal(sim.frostShells.length,0); // re-equipping cannot refill the shell
  runSteps(sim,3);
  cast(sim);runSteps(sim,.35);
  assert.equal(sim.frostShells.length,1);
  const restarted=sim.restart();
  assert.equal(restarted.frostCircuit.totals.shellsPlanted,0);
  assert.deepEqual(restarted.frostCircuit.locks,[]);
});

test('waiting behind a solid prop cannot trigger a shell or take its radial damage', () => {
  const sim=scene(shellRecipe,[{x:3.18,y:2.3,r:.22}]);
  mob(sim,2.55);
  cast(sim);runSteps(sim,.65);
  const screened=mob(sim,3.8);
  runSteps(sim,.32);
  assert.equal(sim.frostTotals.shellBursts,0);
  const entrant=mob(sim,2.15,1.5);
  runSteps(sim,.05);
  const [burst]=at(sim,'frostShellBurst');
  assert.equal(burst.triggerId,entrant.id);
  assert.ok(!burst.hitIds.includes(screened.id));
  assert.equal(screened.hp,50);
});

test('duplicate or unrelated third runes retain established casts; the mirror keeps its own shell and power', () => {
  for(const nodes of [['ice','lightning','fire'],['lightning','ice','ice'],['wind','ice','lightning']])
    assert.equal(frostOrder(nodes),null);
  const sim=scene(['mirror','ice','lightning']);
  mob(sim,3.3);
  cast(sim);runSteps(sim,1.15);
  assert.equal(sim.frostTotals.shellsPlanted,2);
  assert.equal(new Set(at(sim,'frostShellPlant').map(e=>e.castId)).size,2);
  mob(sim,3.2,1.4);
  runSteps(sim,.1);
  const bursts=at(sim,'frostShellBurst');
  const echo=bursts.find(e=>e.mirrorEchoId!==undefined), player=bursts.find(e=>e.mirrorEchoId===undefined);
  assert.ok(echo && player);
  assert.equal(echo.sourceCastId,player.castId);
  assert.ok(Math.abs(echo.targets[0].damage/player.targets[0].damage-.4)<1e-6);
});


test('clock tower shares combat state with the corridor and resets previously placed shells', () => {
  const sim = new MirrorChapterBattle({seed:119, obstacles:[]});
  sim.enemies = [];
  sim._spawnClock = Infinity;
  sim.progress.ranks.lightning = 1;
  sim.ownedSpells.push('lightning');
  assert.ok(sim.setSpellChain(shellRecipe));
  mob(sim,2.8);
  cast(sim);runSteps(sim,.6);
  const state = sim.snapshot();
  assert.equal(state.chapterInfo.number,3);
  assert.equal(state.frostCircuit.shells.length,1);
  assert.ok(state.chapterInfo.tower);
  assert.equal(sim.restart().frostCircuit.totals.shellsPlanted,0);
});
