import {GlassImpactGarden} from './glass-impact.js?v=g2';
import {GLASS_RULE_CARDS, GLASS_SCHOOL_CARDS, GLASS_TRIAL} from './glass-rules.js?v=g1';

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

class GlassGarden extends GlassImpactGarden {
  constructor({seed=GLASS_TRIAL.seed, obstacles}={}) {
    super({seed,obstacles});
    this.glassSchool=null;
    this.reserveSchool=null;
    this.lastPickAt=-Infinity;
    this.prepaidLessons=0;
    this.earnedLessons=0;
    this.rulePickedAt=Infinity;
    this.shelvedCoffers=this.exploration.shards;
    this.exploration.shards=[];
    this.exploration.total=0;
  }

  studyProgress() {
    const study=super.studyProgress();
    return {...study,limit:this.reserveSchool?3:2,maxSchools:3};
  }

  learningLimit() {
    // New schools come from the selected page and the second ward. Ordinary
    // upgrade rolls can train anything already in the library.
    return this.ownedSpells.length;
  }

  learningHint() {
    return this.reserveSchool?'三页入册，两格自由编排。':'破除两座结界，将得到剩下的一页。';
  }

  _canPickRule() {
    return this.glassSchool && !this.glassRule && this.time-this.lastPickAt>=GLASS_TRIAL.choiceGap &&
      (this.exploration.destroyed>=1 || this.time>=GLASS_TRIAL.ruleAt);
  }

  _draft(cards) {
    if (this.earnedLessons) this.earnedLessons--;
    else this.prepaidLessons++;
    this.progress.choices=Object.values(cards).map(card=>({...card}));
    this.phase='upgrade';
    this.player.moving=false;
    this._refreshCombo();
  }

  _offerChoices() {
    // The chapter has already consumed the threshold and advanced its level.
    // A page taken at a time/ward fallback is an advance on one such reward.
    if (this.prepaidLessons) this.prepaidLessons--;
    else this.earnedLessons++;
  }

  _checkLevel() {
    if (this.phase!=='play') return;
    const progress=this.progress;
    while (progress.xp>=progress.nextXp) {
      super._checkLevel();
      if (progress.level>=3) progress.nextXp=Math.ceil(progress.nextXp*GLASS_TRIAL.trainingXpScale);
    }
    if (!this.earnedLessons || this.time-this.lastPickAt<GLASS_TRIAL.choiceGap) return;
    if (!this.glassSchool) this._draft(GLASS_SCHOOL_CARDS);
    else if (!this.glassRule) this._draft(GLASS_RULE_CARDS);
    else {
      this.earnedLessons--;
      super._offerChoices();
    }
  }

  chooseUpgrade(id) {
    const choice=this.progress.choices.find(card=>card.id===id);
    if (this.phase!=='upgrade' || !choice) return false;
    this.lastPickAt=this.time;
    if (choice.kind!=='school-page' && choice.kind!=='rule-card') return super.chooseUpgrade(id);
    this.progress.upgrades.push({...choice,level:this.progress.level,time:this.time});
    this.progress.choices=[];
    this.phase='play';
    if (choice.kind==='school-page') {
      this.glassSchool=choice.spellId;
      this._learnPage(choice.spellId);
      this.setSpellChain(['ice',choice.spellId]);
    } else {
      this.glassRule=choice.ruleId;
      this.rulePickedAt=this.time;
      this._event('gardenRulePicked',{rule:this.glassRule},.6);
      this._refreshCombo();
    }
    return true;
  }

  _tick(dt,input) {
    super._tick(dt,input);
    if (this.phase==='play') {
      // Reveal the existing optional coffer between choices. A player already
      // standing on its future site will see it after stepping clear.
      if (this.shelvedCoffers.length && this.time-this.rulePickedAt>=GLASS_TRIAL.cofferAfterRule &&
          this.shelvedCoffers.every(site=>distance(this.player,site)>this.exploration.pickupRadius+.25)) {
        this.exploration.shards=this.shelvedCoffers;
        this.exploration.total=this.shelvedCoffers.length;
        this.shelvedCoffers=[];
      }
      if (!this.glassSchool && this.time>=GLASS_TRIAL.firstPageAt) this._draft(GLASS_SCHOOL_CARDS);
      else if (this._canPickRule()) this._draft(GLASS_RULE_CARDS);
    }
    if ((this.phase==='play' || this.phase==='upgrade') && this.glassSchool &&
        !this.reserveSchool && this.exploration.destroyed>=GLASS_TRIAL.reserveAfterWards) {
      this.reserveSchool=this.glassSchool==='fire'?'wind':'fire';
      this._learnPage(this.reserveSchool);
      this._event('gardenPageFound',{spellId:this.reserveSchool},1.2);
    }
  }

  setSpellChain(nodes) {
    const changed=super.setSpellChain(nodes);
    if (changed) this.glassFields=[];
    return changed;
  }


}

export function createGlassBattle(options={}) { return new GlassGarden(options); }
