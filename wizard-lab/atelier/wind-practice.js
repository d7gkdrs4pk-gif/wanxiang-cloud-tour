import { WindChapterBattle } from './wind-battle.js?v=w191';

// Only the isolated comparison room supplies these pages. Keep every school
// at rank one so the order is the only change between two casts.
export class WindPracticeBattle extends WindChapterBattle {
  constructor({ seed = 37071, obstacles, comboAwakened = false, opening = ['wind', 'ice'] } = {}) {
    super({ seed, chapter: 2, corridorHazards: false, obstacles, comboAwakened, lightningUnlocked: true, mirrorUnlocked: true });
    this.ownedSpells = [...this.availableSchools];
    this.progress.ranks = Object.fromEntries(this.ownedSpells.map(id => [id, 1]));
    this.opening = [...opening];
    this.setSpellChain(this.opening);
  }

  snapshot() {
    return { ...super.snapshot(), practice: true };
  }

  _checkLevel() {
    // The same fight continues while the player switches between recipes.
  }

  restart({ seed = this.seed } = {}) {
    Object.assign(this, new WindPracticeBattle({ ...this.chapterOptions, seed, obstacles: this.obstacles, opening: this.opening }));
    return this.snapshot();
  }
}
