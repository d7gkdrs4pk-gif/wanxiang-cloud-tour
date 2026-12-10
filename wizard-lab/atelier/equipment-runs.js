import { withBridgeEncounter, startBridgePractice } from './bridge-encounter.js?v=w11';
import { WindChapterBattle } from './wind-battle.js?v=w192';
import { MirrorChapterBattle } from './mirror-chapter.js?v=w192';
import { withForkedTip } from './equipment-battle.js?v=w13';
import { withClockworkLure } from './clockwork-lure.js?v=w12';
import { withWardHunt } from './ward-hunt.js?v=w18';

import { withRangedPressure } from './ranged-pressure.js?v=w17';
import { withCounterFlasks } from './counter-flask.js?v=g23';

const campaignHunt = Base => withCounterFlasks(withRangedPressure(withWardHunt(Base)));
const EquippedChapter = withClockworkLure(withForkedTip(WindChapterBattle));
export const GardenHunt = campaignHunt(WindChapterBattle);
const EquippedGardenHunt = campaignHunt(EquippedChapter);
const EquippedTower = withClockworkLure(withForkedTip(MirrorChapterBattle));
const TowerHunt = campaignHunt(MirrorChapterBattle);
const EquippedTowerHunt = campaignHunt(EquippedTower);

const BridgeChapter = withBridgeEncounter(WindChapterBattle);
const EquippedBridgeChapter = withBridgeEncounter(EquippedChapter);

// A starter without the workshop can use a frog salvaged at the wheel for this run.
class SalvageChapter extends withClockworkLure(WindChapterBattle) {
  get deployLure() {
    return this.clockworkLure?.enabled ? super.deployLure : undefined;
  }
}
const SalvageHunt = campaignHunt(withBridgeEncounter(SalvageChapter));
const EquippedHunt = campaignHunt(EquippedBridgeChapter);

export function createWardPractice({chapter = 1, obstacles, seed = 15021, comboAwakened = false} = {}) {
  return createCampaignBattle({chapter, seed, obstacles, wardPractice: true, staffTip: 'plain',
    comboAwakened, lightningUnlocked: chapter > 1, mirrorUnlocked: chapter === 3}, chapter > 1);
}

export function createGardenPractice(options) {
  return createWardPractice({...options, chapter: 1});
}

export function createExplorePractice(options) {
  return createWardPractice({...options, chapter: 2});
}

export function createCampaignBattle(options, equipmentUnlocked) {
  options = {...options, campaignStudy: true};
  if (options.chapter === 3) {
    const tower = {...options, campaignStudy: options.exploration !== false};
    if (options.exploration === false) return equipmentUnlocked ? new EquippedTower(tower) : new MirrorChapterBattle(tower);
    return equipmentUnlocked ? new EquippedTowerHunt(tower) : new TowerHunt(tower);
  }
  if (options.chapter === 2) {
    if (options.exploration === false) return equipmentUnlocked ? new EquippedBridgeChapter(options) : new BridgeChapter(options);
    return equipmentUnlocked ? new EquippedHunt(options) : new SalvageHunt({...options, lureEnabled: false});
  }
  if (options.exploration === false) return equipmentUnlocked ? new EquippedChapter(options) : new WindChapterBattle(options);
  return equipmentUnlocked ? new EquippedGardenHunt(options) : new GardenHunt(options);
}

export class EquipmentPractice extends EquippedChapter {
  constructor({ staffTip = 'fork', obstacles, comboAwakened = false } = {}) {
    super({ chapter: 2, seed: 90412, staffTip, obstacles, comboAwakened });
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
    Object.assign(this, new EquipmentPractice({ ...this.chapterOptions, staffTip, obstacles: this.obstacles }));
    return this.snapshot();
  }

  snapshot() {
    return { ...super.snapshot(), practice: true };
  }
}

class BridgePractice extends EquippedBridgeChapter {
  constructor({obstacles, lead='ice', comboAwakened=false}={}) {
    super({chapter:2,seed:11821,obstacles,comboAwakened,staffTip:'plain'});
    this.lead=lead==='lightning'?'lightning':'ice';
    this.ownedSpells=['lightning','ice'];
    this.progress.ranks.ice=1;
    this.setSpellChain(this.lead==='ice'?['ice','lightning']:['lightning','ice']);
    startBridgePractice(this);
  }

  _checkLevel() { /* Both rehearsals use the same two rank-one pages. */ }

  restart({lead=this.lead}={}) {
    Object.assign(this,new BridgePractice({...this.chapterOptions,lead,obstacles:this.obstacles}));
    return this.snapshot();
  }

  snapshot() {
    const snap=super.snapshot();
    snap.practice=true;
    snap.chapterInfo.objective='守住铜桥，击散两批追兵';
    return snap;
  }
}

export function createBridgePractice(options) {
  return new BridgePractice(options);
}
