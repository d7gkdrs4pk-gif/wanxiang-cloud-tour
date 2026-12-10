// Two optional fights on the existing crossroad and its southbound stone path.
import {WizardBattle} from './simulation.js?v=w13';
import {armRangedCaster} from './ranged-pressure.js?v=g24';

const courtyard=Object.freeze({x:0,y:2.3});
const lane=Object.freeze({x:.45,y:7.6});
const shooterSites=[{x:-2.8,y:2.55},{x:2.9,y:3.3}];
const laneSites=Array.from({length:5},(_,i)=>({x:.45+(i%2?.09:-.09),y:10.05+i*.69}));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function createRoadEncounter(battle,showcase) {
  if (showcase) {
    // Keep all authored wardens in place. The dedicated sample replaces only
    // ordinary background arrivals, which could otherwise obscure either group.
    battle.enemies=battle.enemies.filter(e=>e.wardId || e.combatRank || e.elite);
    battle._spawnClock=Infinity;
    battle.packClock.nextAt=Infinity;
    battle.rangedClock.recruitAt=Infinity;
  }
  return {showcase,stage:'locked',target:courtyard,
    shooters:{kills:0,total:shooterSites.length,spawned:0},
    pursuers:{kills:0,total:laneSites.length,spawned:0},
    vortexBest:0,vortexMastered:false,streamBest:0,mastered:false,damageAtStart:null,cleanClear:false};
}

function spawnRank(battle,group) {
  const state=battle.grimoireEncounter,progress=state[group];
  const sites=group==='shooters'?shooterSites:laneSites;
  // Use the normal actor cap and retry any outstanding slots on a later tick.
  // A scripted ordinary soldier must never consume the campaign champion slot.
  for (let i=progress.spawned;i<sites.length;i++) {
    const enemy=WizardBattle.prototype._spawnMob.call(battle,sites[i],group==='shooters'?'sprout':'mote');
    if (!enemy) break;
    enemy.grimoireRank=group;
    if (group==='shooters') {
      if (state.damageAtStart===null)state.damageAtStart=battle.stats.playerHits;
      armRangedCaster(battle,enemy);
      // The two marksmen change firing perches across the player's axis.
      // Their real aim still roots them until the telegraphed shot is released.
      enemy.grimoirePerch={x:sites[i].x,y:i===0?4.15:1.65};
      enemy.speed=1.78;
    }
    else Object.assign(enemy,{hp:4.25,maxHp:4.25,speed:.70,damage:2});
    progress.spawned++;
  }
}

function nearby(battle,stage,center,radius) {
  const state=battle.grimoireEncounter;
  if (state.stage!==stage || distance(battle.player,center)>radius) return false;
  // Give the formations room during the first moments. This does not delay
  // any existing projectile, living enemy or ward/boss objective.
  battle.packClock.nextAt=Math.max(battle.packClock.nextAt,battle.time+4);
  battle._spawnClock=Math.max(battle._spawnClock,4);
  return true;
}

export function advanceRoadEncounter(battle) {
  const state=battle.grimoireEncounter;
  if (battle.elite.spawned || state.stage==='complete')return;
  if (state.stage==='locked') {
    if (!battle.ownedSpells.includes('fire') || !battle.ownedSpells.includes('wind'))return;
    state.stage='courtyard';
  }
  if (state.stage==='courtyard') {
    if (state.shooters.kills===state.shooters.total) {
      state.stage='walk';
      state.target=lane;
      battle._event('grimoirePathOpened',lane,.9);
    } else if (state.shooters.spawned<state.shooters.total && nearby(battle,'courtyard',courtyard,1.85)) {
      spawnRank(battle,'shooters');
    }
  }
  if (state.stage==='walk' && nearby(battle,'walk',lane,1.5)) {
    state.stage='lane';
    battle._event('grimoireColumnArrived',lane,.9);
  }
  if (state.stage==='lane') {
    if (state.pursuers.spawned<state.pursuers.total)spawnRank(battle,'pursuers');
    if (state.pursuers.kills===state.pursuers.total) {
      state.stage='complete';
      state.cleanClear=state.damageAtStart===battle.stats.playerHits;
      battle._event('grimoirePathCleared',lane,1.0);
      if (state.showcase)battle._finish('won');
    }
  }
}

export function shooterPerch(enemy,regularTarget) {
  if (!enemy.grimoirePerch || regularTarget!==enemy || enemy.rangedAiming)return regularTarget;
  const target=enemy.grimoirePerch;
  if (distance(enemy,target)<.16)target.y=target.y>3?1.65:4.15;
  return target;
}

export function recordRoadHit(battle,enemy,hit,source,sourceId,fields) {
  const state=battle.grimoireEncounter,group=enemy.grimoireRank;
  if (!group || !hit.damage)return;
  if (hit.killed)state[group].kills++;
  if (group==='shooters' && source==='tornado' && fields?.windForm==='fire-vortex' && !enemy.grimoireVortexHit) {
    enemy.grimoireVortexHit=true;
    state.vortexBest++;
    if (state.vortexBest===state.shooters.total) {
      state.vortexMastered=true;
      battle._event('grimoireCourtyardMastered',{sourceId,x:enemy.x,y:enemy.y},.9);
    }
  }
  if (group==='pursuers' && source==='ember-stream' && fields?.windForm==='ember-stream') {
    const area=battle.areas.find(area=>area.id===sourceId);
    if (!area)return;
    // The ticket dies with its physical stream. Repeated pulses against the
    // same target and secondary explosion hits cannot inflate the stamp.
    area.grimoireTargets??=[];
    if (area.grimoireTargets.includes(enemy.id))return;
    area.grimoireTargets.push(enemy.id);
    state.streamBest=Math.max(state.streamBest,area.grimoireTargets.length);
    if (!state.mastered && state.streamBest>=3) {
      state.mastered=true;
      battle._event('grimoireLaneMastered',{sourceId,targets:area.grimoireTargets.length,x:enemy.x,y:enemy.y},.9);
    }
  }
}

export function snapshotRoadEncounter(state) {
  return {...state,target:{...state.target},shooters:{...state.shooters},pursuers:{...state.pursuers}};
}
