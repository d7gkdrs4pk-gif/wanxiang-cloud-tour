const nurseryBells = [
  {id:'sunbell', name:'晨露铃花', x:4.2, y:5.4},
  {id:'rosebell', name:'绯霞铃花', x:-8.1, y:-7},
];
const gardenChests = [
  {id:'stride', name:'弹簧鞋宝匣', x:3.8, y:-1.2},
  {id:'tempo', name:'齿轮宝匣', x:-9.2, y:-2.3},
];

function within(player, site, radius) {
  return Math.hypot(player.x - site.x, player.y - site.y) <= radius;
}

export function withGardenHunt(Base) {
  return class extends Base {
    constructor(options = {}) {
      super(options);
      const position = site => ({...site, ...this._legalPoint(site.x, site.y, this.player.r)});
      this.exploration = {
        kind:'garden', bells:nurseryBells.map(site => ({...position(site), activated:false, activatedAt:null})),
        shards:gardenChests.map(site => ({...position(site), collected:false, collectedAt:null, reward:null})),
        awakened:0, required:nurseryBells.length, collected:0, total:gardenChests.length,
        bloomRadius:1.05, pickupRadius:.85,
        altar:position({id:'altar', name:'花冠祭台', x:0, y:-.55, r:1.45}),
        summoned:false, summonedAt:null,
      };
      this.gardenPractice = Boolean(options.gardenPractice);
      this.rules.elite = {...this.rules.elite, at:Infinity};
    }

    _tick(dt, input) {
      const active = this.phase === 'play';
      super._tick(dt, input);
      if (!active || (this.phase !== 'play' && this.phase !== 'upgrade')) return;
      const hunt = this.exploration;
      for (const bell of hunt.bells) {
        if (bell.activated || !within(this.player, bell, hunt.bloomRadius)) continue;
        bell.activated = true;
        bell.activatedAt = this.time;
        hunt.awakened++;
        this._event('gardenBloom', {bellId:bell.id, name:bell.name, x:bell.x, y:bell.y,
          awakened:hunt.awakened, required:hunt.required}, 1.2);
      }
      for (const chest of hunt.shards) {
        if (chest.collected || !within(this.player, chest, hunt.pickupRadius)) continue;
        chest.reward = this.grantPassiveTreasure(chest.id);
        chest.collected = true;
        chest.collectedAt = this.time;
        hunt.collected++;
        this._event('gardenTreasure', {shardId:chest.id, name:chest.name, x:chest.x, y:chest.y,
          reward:chest.reward, collected:hunt.collected, total:hunt.total}, 1.2);
      }
    }

    _canSummonGuardian() {
      const hunt = this.exploration;
      return this.phase === 'play' && !hunt.summoned && hunt.awakened === hunt.required &&
        within(this.player, hunt.altar, hunt.altar.r);
    }

    summonGuardian() {
      if (!this._canSummonGuardian() || !this._spawnElite()) return false;
      const hunt = this.exploration;
      hunt.summoned = true;
      hunt.summonedAt = this.time;
      this._event('gardenSummoned', {x:hunt.altar.x, y:hunt.altar.y, enemyId:this.elite.id}, 1.3);
      return true;
    }

    restart(options = {}) {
      Object.assign(this, new this.constructor({...this.chapterOptions, seed:this.seed, obstacles:this.obstacles,
        staffTip:this.staffTip, lureEnabled:this.clockworkLure?.enabled, gardenPractice:this.gardenPractice, ...options}));
      return this.snapshot();
    }

    snapshot() {
      const snap = super.snapshot(), hunt = this.exploration;
      if (!hunt.summoned && this.waveIndex === 3) snap.progress.waveLabel = '温室怪潮';
      const bells = hunt.bells.map(bell => ({...bell, destroyed:bell.activated}));
      const shards = hunt.shards.map(chest => ({...chest, reward:chest.reward ?? this.passiveTreasureLabel(chest.id)}));
      snap.chapterInfo.exploration = {...hunt, bells, seals:bells, destroyed:hunt.awakened, shards, altar:{...hunt.altar},
        nearAltar:within(this.player, hunt.altar, hunt.altar.r), canSummon:this._canSummonGuardian()};
      if (this.gardenPractice) snap.practice = true;
      return snap;
    }
  };
}
