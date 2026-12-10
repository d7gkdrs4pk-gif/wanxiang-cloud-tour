import {GardenHunt} from './equipment-runs.js?v=g23';
import {clearSpellPath} from './corridor-optics.js?v=w18';
import {GLASS_RULE_CARDS, GLASS_TRIAL} from './glass-rules.js?v=g1';

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
// All shots and pulses of one cast share this ticket when the base game copies
// the payload. It expires with the cast and is never included in a snapshot.
const impactTicket = Symbol('glass impact rule');

export class GlassImpactGarden extends GardenHunt {
  constructor({seed=GLASS_TRIAL.seed, obstacles}={}) {
    super({chapter:1,starter:'ice',seed,obstacles,campaignStudy:true,wardPractice:true});
    this.glassRule=null;
    this.glassFields=[];
    this.glassCounters={procs:0,tracePulses:0,traceHits:0,splitHits:0,pulled:0,peakFields:0};
  }

  _learnPage(id) {
    this.ownedSpells.push(id);
    this.progress.ranks[id]=1;
    if (id==='wind') this._updateWindRules();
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
