import {GardenHunt} from './equipment-runs.js?v=g1';
import {clearSpellPath} from './corridor-optics.js?v=w18';
import {GLASS_RULE_CARDS, GLASS_SCHOOL_CARDS, GLASS_TRIAL} from './glass-rules.js?v=g1';

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
// All shots and pulses of one cast share this ticket when the base game copies
// the payload. It expires with the cast and is never included in a snapshot.
const impactTicket = Symbol('glass impact rule');

class GlassGarden extends GardenHunt {
  constructor({seed=GLASS_TRIAL.seed, obstacles}={}) {
    super({chapter:1,starter:'ice',seed,obstacles,campaignStudy:true,wardPractice:true});
    this.glassSchool=null;
    this.glassRule=null;
    this.reserveSchool=null;
    this.lastPickAt=-Infinity;
    this.prepaidLessons=0;
    this.earnedLessons=0;
    this.rulePickedAt=Infinity;
    this.shelvedCoffers=this.exploration.shards;
    this.exploration.shards=[];
    this.exploration.total=0;
    this.glassFields=[];
    this.glassCounters={procs:0,tracePulses:0,traceHits:0,splitHits:0,pulled:0,peakFields:0};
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

  _learnPage(id) {
    this.ownedSpells.push(id);
    this.progress.ranks[id]=1;
    if (id==='wind') this._updateWindRules();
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

  _payload(spell=this.spell,castId=null) {
    const payload=super._payload(spell,castId);
    if (castId!=null && this.glassRule && spell.nodes.length===2 && spell.nodes[0]!==spell.nodes[1]) {
      payload[impactTicket]={rule:this.glassRule,spent:false};
    }
    return payload;
  }

  _resolveHit(target,source,sourceId,origin,payload,damage,extra,allowChain,allowFire) {
    const ticket=payload[impactTicket], hp=target?.hp;
    const rule=GLASS_RULE_CARDS[ticket?.rule];
    super._resolveHit(target,source,sourceId,origin,payload,damage*(rule?.hitScale??1),extra,allowChain,allowFire);
    if (!ticket || ticket.spent || this.phase!=='play' || !target || target.hp>=hp) return;
    ticket.spent=true;
    const center={x:target.x,y:target.y,carrier:payload.carrier,tail:payload.chain[1],castId:payload.castId};
    this._applyImpactRule(rule,center,target);
  }

  _nearImpact(center,rule,allows) {
    return this.enemies.filter(enemy=>!enemy.dead && (!enemy.wardId || enemy.wardActive) &&
      distance(center,enemy)<=rule.radius+enemy.r && allows(enemy) && clearSpellPath(this.obstacles,center,enemy))
      .sort((a,b)=>distance(center,a)-distance(center,b) || a.id-b.id).slice(0,rule.targets);
  }

  _applyImpactRule(rule,center,first) {
    const counters=this.glassCounters;
    if (rule.ruleId==='trace') {
      if (this.glassFields.length>=rule.maxFields) this.glassFields.shift();
      const field={...center,rule:rule.ruleId,id:++this._id,r:rule.radius,age:0,life:rule.life,pulses:0};
      this.glassFields.push(field);
      counters.peakFields=Math.max(counters.peakFields,this.glassFields.length);
      this._event('gardenTrace',{...center,r:field.r,fieldId:field.id},.35);
    } else if (rule.ruleId==='split') {
      const others=this._nearImpact(center,rule,enemy=>enemy!==first), targets=[];
      for (const enemy of others) {
        const hit=this._damageEnemy(enemy,rule.damage,'glass-split',center.castId,center);
        if (hit.damage>0) targets.push({id:enemy.id,x:enemy.x,y:enemy.y});
        if (this.phase!=='play') break;
      }
      if (!targets.length) return;
      counters.splitHits+=targets.length;
      this._event('gardenRefract',{...center,targets},.37);
    } else {
      const others=this._nearImpact(center,rule,enemy=>enemy!==first && !enemy.elite &&
        !enemy.combatRank && !enemy.rangedAiming && enemy.spawnT<=0);
      const targets=[];
      for (const enemy of others) {
        const fromX=enemy.x,fromY=enemy.y,d=distance(enemy,center);
        const travel=Math.min(rule.distance,d-enemy.r-first.r);
        if (travel<=0) continue;
        this._move(enemy,(center.x-fromX)/d*travel,(center.y-fromY)/d*travel);
        if (Math.hypot(fromX-enemy.x,fromY-enemy.y)>.01) targets.push({id:enemy.id,fromX,fromY,x:enemy.x,y:enemy.y});
      }
      if (!targets.length) return;
      counters.pulled+=targets.length;
      this._event('gardenGather',{...center,r:rule.radius,targets},.45);
    }
    counters.procs++;
  }

  _updateAreas(dt) {
    super._updateAreas(dt);
    const rule=GLASS_RULE_CARDS.trace;
    for (const field of this.glassFields) {
      if (this.phase!=='play') break;
      field.age+=dt;
      if (field.pulses>=rule.pulses.length || field.age<rule.pulses[field.pulses]) continue;
      field.pulses++;
      this.glassCounters.tracePulses++;
      const targets=[];
      for (const enemy of this._nearImpact(field,rule,()=>true)) {
        const hit=this._damageEnemy(enemy,rule.damage,'glass-trace',field.id,field);
        if (hit.damage>0) targets.push({id:enemy.id,x:enemy.x,y:enemy.y});
        if (this.phase!=='play') break;
      }
      this.glassCounters.traceHits+=targets.length;
      this._event('gardenTracePulse',{x:field.x,y:field.y,r:field.r,carrier:field.carrier,tail:field.tail,
        castId:field.castId,fieldId:field.id,targets},.38);
    }
    if (this.glassFields.length) this.glassFields=this.glassFields.filter(field=>field.age<field.life);
  }

  setSpellChain(nodes) {
    const changed=super.setSpellChain(nodes);
    if (changed) this.glassFields=[];
    return changed;
  }

  _finish(phase) {
    super._finish(phase);
    this.glassFields=[];
  }

  snapshot() {
    const snap=super.snapshot();
    const kind=this.phase==='upgrade'?this.progress.choices[0]?.kind:null;
    snap.gardenTrial={school:this.glassSchool,rule:this.glassRule,ruleName:GLASS_RULE_CARDS[this.glassRule]?.title??'',
      reserveSchool:this.reserveSchool,phaseName:kind==='school-page'?'school':kind==='rule-card'?'rule':null,
      fields:this.glassFields.map(field=>({...field})),counters:{...this.glassCounters}};
    return snap;
  }
}

export function createGlassBattle(options={}) { return new GlassGarden(options); }
