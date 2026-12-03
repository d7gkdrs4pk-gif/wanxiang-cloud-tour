import { WindChapterBattle } from './wind-battle.js?v=w10';
import { MirrorChapterBattle } from './mirror-chapter.js?v=w10';
import { withForkedTip } from './equipment-battle.js?v=w09';
import { withClockworkLure } from './clockwork-lure.js?v=w09';

const EquippedChapter = withClockworkLure(withForkedTip(WindChapterBattle));
const EquippedTower = withClockworkLure(withForkedTip(MirrorChapterBattle));

export function createCampaignBattle(options, equipmentUnlocked) {
  if (options.chapter === 3) {
    return equipmentUnlocked ? new EquippedTower(options) : new MirrorChapterBattle(options);
  }
  return equipmentUnlocked ? new EquippedChapter(options) : new WindChapterBattle(options);
}

export class EquipmentPractice extends EquippedChapter {
  constructor({ staffTip = 'fork', obstacles } = {}) {
    super({ chapter: 2, seed: 90412, staffTip, obstacles });
    // Both tips face the same two flanks. These are ordinary corridor spawns;
    // damage, XP, waves, upgrades and the eventual queen use the campaign rules.
    this.enemies.length = 0;
    this.events.length = 0;
    this.stats.maxEnemies = 0;
    for (const side of [-1, 1]) {
      for (const [x, y, type] of [[3.7, 1.4, 'sprout'], [4.6, 2.1, 'mote'], [4.9, .7, 'sprout']]) {
        this._corridorMob({ x: side * x, y }, type);
      }
    }
    this._refreshCombo();
  }

  restart({ staffTip = this.staffTip } = {}) {
    Object.assign(this, new EquipmentPractice({ staffTip, obstacles: this.obstacles }));
    return this.snapshot();
  }

  snapshot() {
    return { ...super.snapshot(), practice: true };
  }
}
