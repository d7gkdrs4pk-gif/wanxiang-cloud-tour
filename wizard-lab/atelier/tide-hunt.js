// The fragments sit on the paths around three solid landmarks, within reach from the open floor.
const reliquaries = [
  {id: 'prism', name: '沉晶池', x: 8.8, y: -3.6, reward: '生命上限 +4，回复至多 8'},
  {id: 'wheel', name: '旧水轮', x: -10.5, y: 13, reward: '发条蛙 +1'},
  {id: 'bell', name: '潮钟台', x: 9.8, y: -13.8, reward: '节奏齿轮 +1'},
];
const pickupRadius = .85;
const within = (a, b, radius) => Math.hypot(a.x - b.x, a.y - b.y) <= radius;

export function withTideHunt(Base) {
  return class extends Base {
    constructor(options = {}) {
      super(options);
      const shards = reliquaries.map(site => ({
        ...site, ...this._legalPoint(site.x, site.y, this.player.r), collected: false, collectedAt: null,
      }));
      this.exploration = {shards, collected: 0, total: shards.length, pickupRadius,
        altar: {...this._legalPoint(0, -.3, this.player.r), r: 1.4}, summoned: false, summonedAt: null};
      this.explorationPractice = options.explorationPractice === true;
      this.initialLureEnabled = this.clockworkLure.enabled;
      this.rules.elite = {...this.rules.elite, at: Infinity};
      this.nextRayAt = 7;
      this._applyWaveRules();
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
          this.progress.utility.tempo++;
        }
        this._applyWaveRules();
        this._event('tideShard', {shardId: shard.id, name: shard.name, x: shard.x, y: shard.y,
          reward: shard.reward, collected: hunt.collected, total: hunt.total}, 1.15);
      }
    }

    _canSummon() {
      const hunt = this.exploration;
      return this.phase === 'play' && !hunt.summoned && hunt.collected === hunt.total &&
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
      snap.chapterInfo.exploration = {...hunt, altar: {...hunt.altar}, shards: hunt.shards.map(s => ({...s})),
        nearAltar: within(this.player, hunt.altar, hunt.altar.r), canSummon: this._canSummon()};
      if (this.explorationPractice) snap.practice = true;
      return snap;
    }
  };
}
