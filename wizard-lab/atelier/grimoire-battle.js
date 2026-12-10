import {GlassImpactGarden} from './glass-impact.js?v=g23';
import {GLASS_RULE_CARDS, GLASS_SCHOOL_CARDS, GLASS_TRIAL} from './glass-rules.js?v=g1';

import {createRoadEncounter, advanceRoadEncounter, recordRoadHit, shooterPerch, snapshotRoadEncounter} from './grimoire-encounter.js?v=g24b';

const schools = Object.keys(GLASS_SCHOOL_CARDS);
const techniques = Object.keys(GLASS_RULE_CARDS);
const wardTechnique = {spore:'trace', horn:'split', briar:'pull', pollen:'split'};
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const pickupRadius = 1.18;
const choiceGap = 2.4;

class GrimoireGarden extends GlassImpactGarden {
  constructor({knownSpells=[],knownRules=[],refinedIce=false,routeEncounter=false,encounterShowcase=false,...options}={}) {
    super(options);
    this.refinedIce=refinedIce;
    for (const id of schools) if (knownSpells.includes(id)) this._learnPage(id);
    this.bookRules=techniques.filter(id=>knownRules.includes(id));
    this.bookLoot=[];
    this.nextChoiceAt=0;
    this.glassSchool=null;
    this.reserveSchool=null;
    const skipped=this.ownedSpells.length===schools.length+1;
    this.bookChest={id:'element-folio',name:'元素书匣',...this._legalPoint(-2.6,3.8,this.player.r),opened:skipped,skipped};
    this.relicSites=this.exploration.shards;
    this.exploration.shards=[];
    this.exploration.total=0;
    if (routeEncounter)this.grimoireEncounter=createRoadEncounter(this,encounterShowcase);
  }

  studyProgress() {
    return {...super.studyProgress(),limit:this.ownedSpells.length,maxSchools:schools.length+1};
  }

  learningLimit() {return this.ownedSpells.length;}

  learningHint() {return '升级精修已会的法术或提升自身属性。书页收藏在魔法书中。';}

  _payload(spell=this.spell,castId=null) {
    const payload=super._payload(spell,castId);
    if (this.refinedIce && spell.carrier==='ice') payload.iceRank=this.progress.ranks.ice;
    return payload;
  }

  _payloadFrom(shot) {
    const payload=super._payloadFrom(shot);
    if (shot.iceRank!==undefined) payload.iceRank=shot.iceRank;
    return payload;
  }

  _focusEquippedIce() {
    // The refined book can change during windup. Only its cast ticket can decide focus.
    return !this.refinedIce && super._focusEquippedIce();
  }

  _releaseTargets(origin,payload) {
    const targets=super._releaseTargets(origin,payload);
    const first=targets[0];
    if (this.refinedIce && payload.iceRank>=2 && payload.counts.ice===payload.chain.length &&
        (first?.elite || first?.combatRank==='elite')) return [first];
    return targets;
  }

  _checkLevel() {
    if (this.time<this.nextChoiceAt) return;
    const before=this.progress.level;
    super._checkLevel();
    if (this.progress.level!==before && this.progress.level>=3) {
      this.progress.nextXp=Math.ceil(this.progress.nextXp*GLASS_TRIAL.trainingXpScale);
    }
  }

  _equipSpell(compiled) {
    // Validation has already run through the normal chapter weapon interface.
    // A book prepares the next cast. A bolt, field or windup already in the
    // world keeps its cast ticket, timing, trajectory and captured technique.
    if (compiled.key===this.spell.key) return true;
    this.spell=compiled;
    this.spellChain=[...compiled.nodes];
    this.route=compiled.carrier;
    this.stats.configChanges++;
    this.lastRejectReason='';
    this._refreshCombo();
    this._event('chainChanged',{...this._payload(),x:this.player.x,y:this.player.y,reason:'configured'},.5);
    return true;
  }

  equipBookRule(id) {
    if (this.phase!=='play' || (id!==null && !this.bookRules.includes(id))) return false;
    this.glassRule=id;
    return true;
  }

  _recordSpell(id,source,site) {
    this._learnPage(id);
    this._event('bookSpellCollected',{spellId:id,name:GLASS_SCHOOL_CARDS[id].title,
      x:site.x,y:site.y,source},1.1);
  }

  _awardReserve() {
    if (this.exploration.destroyed<GLASS_TRIAL.reserveAfterWards || this.ownedSpells.length!==2) return;
    const id=schools.find(school=>!this.ownedSpells.includes(school));
    this.reserveSchool=id;
    this._recordSpell(id,'ward',this.player);
    this.bookChest.opened=true;
  }

  _openFolio() {
    const choices=schools.filter(id=>!this.ownedSpells.includes(id)).map(id=>({
      ...GLASS_SCHOOL_CARDS[id],tradeoff:'收入魔法书，以后开局也能装配。',
    }));
    this.bookChest.opened=true;
    this.progress.choices=choices;
    this.phase='upgrade';
    this.player.moving=false;
    this._refreshCombo();
    this._event('bookChestOpened',{chestId:this.bookChest.id,x:this.bookChest.x,y:this.bookChest.y},.7);
  }

  chooseUpgrade(id) {
    const choice=this.progress.choices.find(card=>card.id===id);
    if (this.phase!=='upgrade' || !choice) return false;
    this.nextChoiceAt=this.time+choiceGap;
    if (choice.kind!=='school-page') return super.chooseUpgrade(id);
    this.phase='play';
    this.progress.choices=[];
    this.glassSchool=choice.spellId;
    this._recordSpell(choice.spellId,'chest',this.bookChest);
    if (this.spellChain.length===1) this.setSpellChain([this.spellChain[0],choice.spellId]);
    this._awardReserve();
    this._refreshCombo();
    return true;
  }

  _enemyChaseTarget(enemy) {
    const target=super._enemyChaseTarget(enemy);
    return enemy.grimoirePerch ? shooterPerch(enemy,target) : target;
  }

  _damageEnemy(enemy,...args) {
    const hit=super._damageEnemy(enemy,...args);
    if (this.grimoireEncounter)recordRoadHit(this,enemy,hit,args[1],args[2],args[5]);
    if (!hit.killed || !enemy.wardId) return hit;
    const preferred=wardTechnique[enemy.wardId];
    const candidates=[preferred,...techniques].filter(id=>GLASS_RULE_CARDS[id]);
    const ruleId=candidates.find(id=>!this.bookRules.includes(id) && !this.bookLoot.some(page=>page.ruleId===id));
    if (ruleId) {
      const page={id:'folio-'+enemy.id,ruleId,sourceWard:enemy.wardId,
        ...this._legalPoint(enemy.x,enemy.y,this.player.r),droppedAt:this.time};
      this.bookLoot.push(page);
      this._event('bookRuleDropped',{ruleId,name:GLASS_RULE_CARDS[ruleId].title,sourceWard:enemy.wardId,x:page.x,y:page.y},1.1);
    }
    return hit;
  }

  _tick(dt,input) {
    super._tick(dt,input);
    if (this.phase!=='play') return;
    this._awardReserve();
    if (this.grimoireEncounter) {
      advanceRoadEncounter(this);
      if (this.phase!=='play')return;
    }
    for (let i=this.bookLoot.length-1;i>=0;i--) {
      const page=this.bookLoot[i];
      if (this.time<page.droppedAt+.4 || distance(this.player,page)>pickupRadius) continue;
      this.bookLoot.splice(i,1);
      const equipped=this.bookRules.length===0;
      this.bookRules.push(page.ruleId);
      if (equipped) this.equipBookRule(page.ruleId);
      this._event('bookRuleCollected',{ruleId:page.ruleId,name:GLASS_RULE_CARDS[page.ruleId].title,
        sourceWard:page.sourceWard,x:page.x,y:page.y,equipped},1.2);
    }
    if (this.relicSites.length && this.exploration.destroyed && this.relicSites.every(site=>distance(this.player,site)>1.2)) {
      this.exploration.shards=this.relicSites;
      this.exploration.total=this.relicSites.length;
      this.relicSites=[];
    }
    if (!this.bookChest.opened && this.time>=this.nextChoiceAt && distance(this.player,this.bookChest)<=pickupRadius) this._openFolio();
  }

  _canSummon() {
    return !this.grimoireEncounter?.showcase && super._canSummon();
  }

  restart(options={}) {
    Object.assign(this,new GrimoireGarden({...this.wardOptions,refinedIce:this.refinedIce,routeEncounter:Boolean(this.grimoireEncounter),encounterShowcase:this.grimoireEncounter?.showcase,knownSpells:this.ownedSpells,knownRules:this.bookRules,...options}));
    return this.snapshot();
  }

  snapshot() {
    const snap=super.snapshot();
    if (this.grimoireEncounter)snap.grimoireEncounter=snapshotRoadEncounter(this.grimoireEncounter);
    snap.grimoire={knownSpells:[...this.ownedSpells],knownRules:[...this.bookRules],equippedRule:this.glassRule,
      chest:{...this.bookChest},loot:this.bookLoot.map(page=>({...page}))};
    return snap;
  }
}

export function createGrimoireBattle(options) {return new GrimoireGarden(options);}
