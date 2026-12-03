import { defendedCrossings } from './corridor-bridges.js?v=w11';

const practiceCrossing = defendedCrossings.find(bridge => bridge.row === 4.25 && bridge.side === 1);
const formations = [
  // Forward shell, two conductors on the crest, then flying pursuers arriving around its sides.
  [[0, 0], [1.47, -.48], [2.55, -.27], [2.64, .48]],
  [[1.72, -1.48], [2.25, 1.35], [2.99, -1.43], [3.17, 1.33], [3.72, -.64], [3.84, .35], [4.78, -1.05], [5.16, 1.12], [5.95, -.55], [6.18, .48]],
];

function legalWaves(battle, x, y, side) {
  return formations.every(group => group.every(([ahead, cross]) =>
    battle.terrainLegal(x + ahead * side, y + cross, .26)));
}

function nextCrossing(battle) {
  const player = battle.player;
  let closest = null;
  let best = Infinity;
  for (const bridge of defendedCrossings) {
    const dx = bridge.x - player.x, dy = bridge.y - player.y;
    const dist = dx * dx + dy * dy;
    if (dist >= best || Math.abs(dx) > 6.0 || Math.abs(dy) > 4.6) continue;
    const side = Math.sign(dx) || bridge.side;
    if (!legalWaves(battle, bridge.x, bridge.y, side)) continue;
    closest = {...bridge, side}; best = dist;
  }
  return closest;
}

function newEncounter() {
  return {phase:'waiting', x:null, y:null, side:null, startedAt:null, nextTry:15, groups:0, arrived:0, kills:0};
}

function sendGroup(battle, bridge) {
  const group = formations[bridge.groups];
  const spawned = [];
  for (const [ahead, cross] of group) {
    const pos = {x:bridge.x + bridge.side * ahead, y:bridge.y + cross};
    if (Math.hypot(pos.x-battle.player.x,pos.y-battle.player.y) < 1.55 ||
        battle.enemies.some(e=>!e.dead && Math.hypot(pos.x-e.x,pos.y-e.y)<e.r+.23)) continue;
    const leader = bridge.groups === 0 && spawned.length === 0;
    const enemy = battle._spawnMob(pos, leader?'sprout':'mote');
    if (!enemy) break;
    enemy.bridgeGroup = bridge.groups + 1;
    enemy.hp = enemy.maxHp = leader ? 7 : 4.5;
    enemy.damage = leader ? 4 : 2;
    enemy.speed = leader ? .47 : .98;
    spawned.push(enemy.id);
  }
  if (!spawned.length) return false;
  bridge.arrived += spawned.length;
  bridge.groups++;
  battle._event('bridgeArrival',{x:bridge.x,y:bridge.y,side:bridge.side,group:bridge.groups,enemyIds:spawned});
  return true;
}

function start(battle, bridge, crossing) {
  Object.assign(bridge,{x:crossing.x,y:crossing.y,side:crossing.side});
  if (!sendGroup(battle,bridge)) return false;
  bridge.phase='incoming';
  bridge.startedAt=battle.time;
  // Reserve a short gap in the ordinary trickle so the two authored lanes can be read.
  battle.packClock.nextAt=Math.max(battle.packClock.nextAt,battle.time+10.5);
  battle._spawnClock=Math.max(battle._spawnClock,10.5);
  battle.nextRayAt=Math.min(battle.nextRayAt,battle.time+7.1);
  return true;
}

export function withBridgeEncounter(Base) {
  return class extends Base {
    constructor(options={}) {
      super(options);
      this.bridge=newEncounter();
    }

    _tick(dt,input) {
      const bridge=this.bridge;
      if (this.phase==='play' && bridge.phase==='waiting' && !this.elite.spawned && this.time>=bridge.nextTry) {
        bridge.nextTry=this.time+.65;
        const clearOfChiefs = !this.champions.some(chief=>chief.spawned&&!chief.defeated);
        const room=this.enemies.filter(e=>!e.dead).length <= this.rules.mobs.initialCap - 6;
        if (clearOfChiefs && room) {
          const crossing=nextCrossing(this);
          if (crossing) start(this,bridge,crossing);
        }
      }
      if (this.phase==='play' && bridge.phase==='incoming' && bridge.groups===1 && this.time>=bridge.startedAt+4.4 && this.time>=bridge.nextTry) {
        bridge.nextTry=this.time+.35;
        if (!sendGroup(this,bridge) && this.time>=bridge.startedAt+10) bridge.groups=2;
      }
      super._tick(dt,input);
      if (bridge.phase==='incoming' && bridge.groups===2 && bridge.kills===bridge.arrived) {
        bridge.phase='cleared';
        this._event('bridgeResolved',{x:bridge.x,y:bridge.y,kills:bridge.kills});
        if (this.bridgePractice && this.phase==='play') this._finish('won');
      }
    }

    _damageEnemy(enemy,...args) {
      const hit=super._damageEnemy(enemy,...args);
      if (hit.killed && enemy?.bridgeGroup) this.bridge.kills++;
      return hit;
    }

    restart(options={}) {
      Object.assign(this,new this.constructor({...this.chapterOptions,seed:this.seed,obstacles:this.obstacles,
        staffTip:this.staffTip,lureEnabled:this.clockworkLure?.enabled,...options}));
      return this.snapshot();
    }

    snapshot() {
      const snap=super.snapshot();
      const {nextTry,...bridge}=this.bridge;
      snap.chapterInfo.bridge=bridge;
      return snap;
    }
  };
}

export function startBridgePractice(battle) {
  battle.bridgePractice=true;
  battle.enemies.length=0; battle.events.length=0; battle.stats.maxEnemies=0;
  const bridge=practiceCrossing;
  Object.assign(battle.player,battle._legalPoint(bridge.x-2.9,bridge.y,battle.player.r),{dirX:1,dirY:0});
  battle._spawnClock=Infinity; battle.packClock.nextAt=Infinity;
  battle.nextChampion=battle.champions.length;
  battle.rules.elite={...battle.rules.elite,at:Infinity};
  battle.bridge.nextTry=0;
  start(battle,battle.bridge,bridge);
  battle._refreshCombo();
}
