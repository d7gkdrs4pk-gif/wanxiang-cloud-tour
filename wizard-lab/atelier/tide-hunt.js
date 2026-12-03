import { clearSpellPath } from './corridor-optics.js?v=w11';

const reliquaries = [
  {id: 'prism', name: '沉晶池', x: 8.8, y: -3.6, reward: '生命上限 +4，回复至多 8'},
  {id: 'wheel', name: '旧水轮', x: -10.5, y: 13, reward: '发条蛙 +1'},
  {id: 'bell', name: '潮钟台', x: 9.8, y: -13.8, reward: '节奏齿轮 +1'},
];
const sealSites = [
  {sealId:'sluice', name:'东闸封印', x:6.3, y:4.3},
  {sealId:'foundry', name:'西炉封印', x:-9.5, y:3.4},
  {sealId:'belfry', name:'北钟封印', x:1.1, y:-14.4},
];
const pickupRadius = .85;
const focusRange = 3.6;
const within = (a, b, radius) => Math.hypot(a.x - b.x, a.y - b.y) <= radius;

export function withTideHunt(Base) {
  return class extends Base {
    constructor(options = {}) {
      super(options);
      const shards = reliquaries.map(site => ({
        ...site, ...this._legalPoint(site.x, site.y, this.player.r), collected: false, collectedAt: null,
      }));
      const seals = sealSites.map(site => ({
        ...site, ...this._legalPoint(site.x, site.y, .58), id:++this._id, r:.58,
        hp:8, maxHp:8, destructible:true, dead:false, lastHitAt:null, destroyedAt:null,
      }));
      this.exploration = {shards, collected:0, total:shards.length, pickupRadius, seals, destroyed:0, required:seals.length,
        altar: {...this._legalPoint(0, -.3, this.player.r), r: 1.4}, summoned: false, summonedAt: null};
      this.explorationPractice = options.explorationPractice === true;
      this.initialLureEnabled = this.clockworkLure.enabled;
      this.rules.elite = {...this.rules.elite, at: Infinity};
      this.nextRayAt = 7;
      this._applyWaveRules();
    }

    _spellBodies() {
      const enemies = this.enemies, hunt = this.exploration;
      if (!hunt || hunt.destroyed === hunt.required) return enemies;
      // Share one contacts list across blades, wind pulses and chain hops in this simulation step.
      if (this._bodySource !== enemies || this._bodyCount !== enemies.length) {
        this._bodySource = enemies;
        this._bodyCount = enemies.length;
        this._bodyList = enemies.concat(hunt.seals);
      }
      return this._bodyList;
    }

    _targets(origin = this.player, range = this.rules.auto.range) {
      const enemies = super._targets(origin, range);
      if (!this.exploration || this.exploration.summoned) return enemies;
      const nearby = this.exploration.seals.filter(s => !s.dead && within(s,origin,Math.min(range,focusRange)) &&
        clearSpellPath(this.obstacles,origin,s));
      return nearby.length ? nearby.concat(enemies) : enemies;
    }

    _freeze(target,payload) {
      if (!target.destructible) return super._freeze(target,payload);
    }

    _damageScenery(seal, damage, source, sourceId, origin, effect, fields) {
      const hunt = this.exploration;
      seal.hp = Math.max(0, Math.round((seal.hp - damage)*1000)/1000);
      seal.lastHitAt = this.time;
      if (seal.hp === 0) {
        seal.dead = true;
        seal.destroyedAt = this.time;
        hunt.destroyed++;
        this._applyWaveRules();
      }
      const hit = {...fields, source, sourceId, damage, hp:seal.hp, maxHp:seal.maxHp, x:seal.x, y:seal.y,
        enemyId:seal.id, sealId:seal.sealId, name:seal.name, destroyed:hunt.destroyed, required:hunt.required};
      // Spell renderers take their impact and arc endpoints from the same contact that reduced HP.
      if (effect) this._event(effect,hit,.38);
      this._event('tideSealHit',hit,.32);
      if (seal.dead) this._event('tideSealBreak',hit,1.25);
      // Scenery never pays kill XP or contributes a monster to combat/elite ledgers.
      return {damage, killed:false};
    }

    _tick(dt, input) {
      const active = this.phase === 'play';
      super._tick(dt, input);
      if (!active || (this.phase !== 'play' && this.phase !== 'upgrade')) return;
      const hunt = this.exploration;
      for (const shard of hunt.shards) {
        if (shard.collected || !within(this.player, shard, pickupRadius)) continue;
        shard.collected = true;
        shard.collectedAt = this.time;
        hunt.collected++;
        if (shard.id === 'prism') {
          this.player.maxHp += 4;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 8);
        } else if (shard.id === 'wheel') {
          this.clockworkLure.enabled = true;
          this.clockworkLure.charges++;
        } else {
          shard.reward = this.grantTempoTreasure();
        }
        this._event('tideShard', {shardId: shard.id, name: shard.name, x: shard.x, y: shard.y,
          reward: shard.reward, collected: hunt.collected, total: hunt.total}, 1.15);
      }
    }

    _canSummon() {
      const hunt = this.exploration;
      return this.phase === 'play' && !hunt.summoned && hunt.destroyed === hunt.required &&
        within(this.player, hunt.altar, hunt.altar.r);
    }

    summonQueen() {
      if (!this._canSummon() || !this._spawnElite()) return false;
      const hunt = this.exploration;
      hunt.summoned = true;
      hunt.summonedAt = this.time;
      this._event('tideSummoned', {x: hunt.altar.x, y: hunt.altar.y, enemyId: this.elite.id}, 1.2);
      return true;
    }

    restart(options = {}) {
      return super.restart({...options, lureEnabled: this.initialLureEnabled, explorationPractice: this.explorationPractice});
    }

    snapshot() {
      const snap = super.snapshot();
      const hunt = this.exploration;
      const shards = hunt.shards.map(site => ({...site, reward:site.id === 'bell' && !site.collected &&
        this.progress.utility.tempo >= 5 ? '杖芯磨砺 · 法术威力 +8%' : site.reward}));
      const seals = hunt.seals.map(({id,sealId,dead,destructible,...seal})=>({...seal,id:sealId,targetId:id,destroyed:dead}));
      snap.chapterInfo.exploration = {...hunt, altar:{...hunt.altar}, shards, seals,
        nearAltar: within(this.player, hunt.altar, hunt.altar.r), canSummon: this._canSummon()};
      if (this.explorationPractice) snap.practice = true;
      return snap;
    }
  };
}
