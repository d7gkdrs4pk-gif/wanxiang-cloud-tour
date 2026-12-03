import { CorridorBossPractice } from './corridor-boss-practice.js?v=w191';
import { WindChapterBattle } from './wind-battle.js?v=w191';
import { MirrorChapterBattle } from './mirror-chapter.js?v=w191';
import { withWardHunt } from './ward-hunt.js?v=w19';

// Rehearse a cleared courtyard. Keep its actual plinths, collision and ruins;
// start the actual chapter boss on the open approach in front of the altar.
function clearedCourt(Base) {
  return class extends withWardHunt(Base) {
    constructor(options) {
      super(options);
      const hunt = this.exploration;
      for (const seal of hunt.seals) {
        seal.destroyed = true;
        seal.destroyedAt = -1;
        for (const guardian of seal.guardians) {
          guardian.dead = true;
          guardian.hp = 0;
        }
      }
      for (const chest of hunt.shards) {
        chest.collected = true;
        chest.collectedAt = -1;
      }
      hunt.destroyed = hunt.required;
      hunt.collected = hunt.total;
      this.enemies.length = 0;
      this.events.length = 0;
      this.stats.maxEnemies = 0;
      this._spawnClock = Infinity;
      for (const champion of this.champions) {
        champion.spawned = true;
        champion.defeated = true;
      }
      this.progress.championDefeated = true;
      if (this.chapter === 3) {
        // The king is available after the keeper's relic choice.
        this.relic = 'prism';
        this.chimeIndex = Infinity; // The two introductory room chimes are over.
      }
      const chain = this.chapter === 3 ? ['ice', 'mirror'] : ['fire', 'ice'];
      this.ownedSpells = chain;
      this.progress.ranks[chain[0]] = 1;
      this.progress.ranks[chain[1]] = 2;
      this.setSpellChain(this.ownedSpells);
      Object.assign(this.player, this._legalPoint(0, 8.0, this.player.r));
      this._applyWaveRules();
      if (!this._beginWardBoss()) throw new Error('首领练习场没有可用的出场位置');
      this._refreshCombo();
    }

    snapshot() {
      const state = super.snapshot();
      state.practice = true;
      state.chapterInfo.objective = this.chapter === 3
        ? '穿过回声钟环，击败失拍钟王' : '躲开根刺与横扫，击败花园守卫';
      return state;
    }
  };
}

const GardenBossPractice = clearedCourt(WindChapterBattle);
const TowerBossPractice = clearedCourt(MirrorChapterBattle);

export function createBossPractice({ chapter = 1, obstacles, seed = 832, comboAwakened = false } = {}) {
  const Room = chapter === 2 ? CorridorBossPractice : chapter === 3 ? TowerBossPractice : GardenBossPractice;
  return new Room({ chapter, obstacles, seed, comboAwakened });
}
