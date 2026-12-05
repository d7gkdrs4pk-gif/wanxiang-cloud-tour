import { WindChapterBattle } from './wind-battle.js?v=w192';

export class CorridorBossPractice extends WindChapterBattle {
  constructor({ seed = 832, obstacles, comboAwakened = false } = {}) {
    super({ chapter: 2, seed, obstacles, comboAwakened });
    // Run the real guardian encounter from zero. The chamber admits only the
    // queen and the reflections she summons through her own attack routine.
    this.enemies.length = 0;
    this.events.length = 0;
    this.stats.maxEnemies = 0;
    this.nextChampion = this.champions.length;
    this.regentPressure = true;
    this._spawnClock = Infinity;
    this.finalSurge = true;
    this._applyWaveRules();
    this.rules.elite = { ...this.rules.elite, at: 0 };

    this.ownedSpells.push('ice');
    this.progress.ranks.lightning = 3;
    this.progress.ranks.ice = 2;
    this.setSpellChain(['lightning', 'ice']);
    this._spawnElite();
  }

  restart({ seed = this.seed } = {}) {
    Object.assign(this, new CorridorBossPractice({ ...this.chapterOptions, seed, obstacles: this.obstacles }));
    return this.snapshot();
  }

  snapshot() {
    const state = super.snapshot();
    state.practice = true;
    state.chapterInfo.objective = '避开折光射线，击败镜翅蛾后';
    return state;
  }
}
