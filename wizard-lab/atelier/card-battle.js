import { GardenHunt } from './equipment-runs.js?v=c1';
import { segmentCircle } from './simulation.js?v=c1';
import { clearSpellPath } from './corridor-optics.js?v=w18';
import { CARD_RULES as rules, CARD_STAGES, CARD_TRIAL as trial } from './card-rules.js?v=c1';

const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const EPS = 1e-8;

function wallFraction(field, from, to, radius) {
  let stop = Infinity;
  for (const obstacle of field.obstacles)
    stop = Math.min(stop, segmentCircle(from,to,obstacle,radius+obstacle.r));
  const b=field.bounds, dx=to.x-from.x, dy=to.y-from.y;
  if (to.x<b.minX+radius) stop=Math.min(stop,(b.minX+radius-from.x)/dx);
  if (to.x>b.maxX-radius) stop=Math.min(stop,(b.maxX-radius-from.x)/dx);
  if (to.y<b.minY+radius) stop=Math.min(stop,(b.minY+radius-from.y)/dy);
  if (to.y>b.maxY-radius) stop=Math.min(stop,(b.maxY-radius-from.y)/dy);
  return Math.max(0,stop);
}

class CardBattle extends GardenHunt {
  constructor({seed=trial.seed,obstacles,control=false}={}) {
    super({chapter:1,starter:'ice',seed,obstacles,campaignStudy:true});
    this.control = control === true;
    this.cardPicks = [];
    this.cardOffers = [];
    this.cardShots = [];
    this.cardZones = [];
    this.lastPickAt = -Infinity;
    this.cardCounters = {casts:0,primaryShots:0,shards:0,returnHits:0,zonePulses:0,zoneHits:0,
      peakShots:0,peakShards:0,peakZones:0};
    // The same court and waves are used by both arms. During this one-minute
    // rehearsal there is no optional coffer draft or chapter boss settlement.
    this.exploration.shards = [];
    this.exploration.total = 0;
  }

  _canSummon() { return false; }

  _offerChoices() {
    // The inherited XP calculation still levels the player. Only the two
    // card picks interrupt a trial; in the control arm the staff stays stock.
  }

  _tick(dt,input) {
    if (this.phase === 'card-choice') return;
    super._tick(dt,input);
    if (this.phase !== 'play') return;
    const stage=this.cardPicks.length;
    if (!this.control && stage<CARD_STAGES.length &&
        this.time-this.lastPickAt>=trial.minimumBetweenPicks &&
        (this.progress.level>=stage+2 || this.time+EPS>=trial.fallback[stage])) {
      this.cardOffers=[...CARD_STAGES[stage]];
      this.phase='card-choice';
      this.player.moving=false;
      this._refreshCombo();
      return;
    }
    if (this.time+EPS>=Math.max(trial.duration,this.lastPickAt+trial.minimumPractice)) {
      this._finish('won');
      this.result.cause='card-trial-complete';
    }
  }

  chooseCard(id) {
    if (this.phase!=='card-choice' || !this.cardOffers.includes(id)) return false;
    this.cardPicks.push(id);
    this.cardOffers=[];
    this.lastPickAt=this.time;
    this.phase='play';
    this._autoCooldown=Math.min(this._autoCooldown,.1);
    this._event('cardChosen',{cardId:id,stage:this.cardPicks.length,x:this.player.x,y:this.player.y},.55);
    this._refreshCombo();
    return true;
  }

  castInterval(...args) {
    const [form,mod]=this.cardPicks || [];
    return super.castInterval(...args)*(rules[form]?.interval ?? 1)*(rules[mod]?.interval ?? 1);
  }

  _releaseAuto(auto,origin=this.player,isEcho=false) {
    const [form,mod]=this.cardPicks;
    if (!form || isEcho || auto.payload.carrier!=='ice') return super._releaseAuto(auto,origin,isEcho);
    if (this.phase!=='play' || auto.payload.configVersion!==this.configVersion) return false;
    const target=this._targets(origin)[0];
    if (!target) { this._autoCooldown=.15; return false; }
    const rule=rules[form], modifier=rules[mod], a=Math.atan2(target.y-origin.y,target.x-origin.x);
    origin.dirX=Math.cos(a); origin.dirY=Math.sin(a);
    const payload={...auto.payload,cardForm:form,cardMod:mod ?? null,cardShard:false,cardReturning:false};
    this._event('spellCast',{...payload,x:origin.x,y:origin.y,targetId:target.id,
      targetX:target.x,targetY:target.y,targets:rule.angles.length},.28);
    const cast={proc:false,fanHits:new Map()};
    const damage=this.rules.carriers.ice.damage*rule.damage*(modifier?.primaryDamage ?? 1);
    let emitted=0;
    for (const angle of rule.angles) {
      if (this._cardShot(payload,origin,target,a+angle,rule,damage,cast)) emitted++;
    }
    if (!emitted) return false;
    this.cardCounters.casts++;
    this.stats.casts++; this.stats.carrierCasts.ice++;
    if(auto.manual) this.stats.comboReleases++;
    this.player.lastShotAt=this.time;
    this._autoCooldown=this.castInterval(auto.payload.chain)-this.rules.auto.windup;
    return true;
  }

  _cardShot(payload,origin,target,a,rule,damage,cast,excludeId) {
    if (this.cardShots.length+this.projectiles.length>=trial.maxShots) return false;
    if (payload.cardShard && this.cardShots.filter(p=>p.cardShard).length>=trial.maxShards) return false;
    const p={...payload,id:++this._id,kind:'sword',x:origin.x,y:origin.y,fromX:origin.x,fromY:origin.y,
      targetId:target?.id ?? null,dirX:Math.cos(a),dirY:Math.sin(a),speed:rule.speed,r:rule.radius,
      age:0,life:rule.lifetime ?? rule.reach/rule.speed+.05,reach:rule.reach,travelled:0,damage,
      touched:new Set(),cast,excludeId,dead:false};
    this.cardShots.push(p);
    const counters=this.cardCounters;
    if(p.cardShard) counters.shards++;
    else counters.primaryShots++;
    counters.peakShots=Math.max(counters.peakShots,this.cardShots.length);
    counters.peakShards=Math.max(counters.peakShards,this.cardShots.filter(shot=>shot.cardShard).length);
    this.stats.spellShots++; this.stats.frostShots++;
    this.stats.maxProjectiles=Math.max(this.stats.maxProjectiles,this.projectiles.length+this.cardShots.length);
    this._event('spellShot',{...payload,projectileId:p.id,x:p.x,y:p.y,targetId:p.targetId,
      targetX:target?.x ?? p.x+p.dirX*p.reach,targetY:target?.y ?? p.y+p.dirY*p.reach,
      dirX:p.dirX,dirY:p.dirY},.24);
    return true;
  }

  _firstImpact(p,target) {
    if (!p.cardMod || p.cardShard || p.cast.proc || this.phase!=='play') return;
    p.cast.proc=true;
    if (p.cardMod==='linger') {
      const zone=rules.linger;
      if (this.cardZones.length===trial.maxZones) this.cardZones.shift();
      this.cardZones.push({id:++this._id,x:p.x,y:p.y,r:zone.radius,age:0,duration:zone.duration,
        pulses:0,cardForm:p.cardForm,castId:p.castId});
      this.cardCounters.peakZones=Math.max(this.cardCounters.peakZones,this.cardZones.length);
    }
    if (p.cardMod!=='split') return;
    const rule=rules.split;
    const neighbors=this._targets(p,rule.reach).filter(e=>e.id!==target.id && clearSpellPath(this.obstacles,p,e));
    const payload={...this._payloadFrom(p),cardForm:p.cardForm,cardMod:p.cardMod,cardShard:true,cardReturning:false};
    const bearing=Math.atan2(p.dirY,p.dirX);
    for (let i=0;i<rule.shards;i++) {
      const next=neighbors[i];
      const a=next?Math.atan2(next.y-p.y,next.x-p.x):bearing+(i ? rule.emptySpread : -rule.emptySpread);
      this._cardShot(payload,p,next,a,rule,this.rules.carriers.ice.damage*rule.damage,p.cast,target.id);
    }
  }

  _fly(p,dt) {
    p.age+=dt;
    if (p.age>p.life || p.configVersion!==this.configVersion) { p.dead=true; return; }
    const blade=rules[p.cardForm], returning=p.cardReturning, boomerang=p.cardForm==='return'&&!p.cardShard;
    let left=p.reach-p.travelled;
    if (returning) {
      left=distance(p,this.player);
      if(left<.16) { p.dead=true; return; }
      p.dirX=(this.player.x-p.x)/left; p.dirY=(this.player.y-p.y)/left;
    }
    const length=Math.min(p.speed*dt,left), origin={x:p.x,y:p.y};
    const dx=p.dirX*length,dy=p.dirY*length,end={x:p.x+dx,y:p.y+dy};
    const wall=wallFraction(this,origin,end,p.r), limit=p.cardShard?1:blade.hits;
    if (p.touched.size<limit) {
      const contacts=[];
      for (const e of this._spellBodies()) {
        if (e.dead || e.id===p.excludeId || p.touched.has(e.id)) continue;
        const t=segmentCircle(origin,end,e,p.r+e.r);
        if (t<=1 && t<=wall+EPS) contacts.push({e,t});
      }
      contacts.sort((a,b)=>a.t-b.t || a.e.id-b.e.id);
      for (const {e,t} of contacts) {
        p.x=origin.x+dx*t; p.y=origin.y+dy*t;
        const hitCount=p.cast.fanHits.get(e.id) ?? 0;
        if (!p.cardShard && p.cardForm==='fan' && hitCount>=blade.perTarget) { p.dead=true; return; }
        const before=e.hp;
        this._resolveHit(e,p.kind,p.id,origin,p,p.damage*(returning?blade.backDamage:1),
          {projectileId:p.id,impactX:p.x,impactY:p.y,cardForm:p.cardForm,cardMod:p.cardMod,
           cardShard:p.cardShard,cardReturning:returning});
        p.touched.add(e.id);
        if (before>e.hp) {
          if (!p.cardShard && p.cardForm==='fan') p.cast.fanHits.set(e.id,hitCount+1);
          if (returning) this.cardCounters.returnHits++;
          this._firstImpact(p,e);
        }
        if (this.phase!=='play') return;
        if (p.touched.size>=limit) {
          if (!boomerang) { p.dead=true; return; }
          break;
        }
      }
    }
    const travelled=length*Math.min(1,wall);
    p.x=origin.x+p.dirX*travelled; p.y=origin.y+p.dirY*travelled; p.travelled+=travelled;
    if (wall<=1 || length+EPS>=left) {
      if (boomerang && !returning) {
        if (wall<=1) { p.x-=p.dirX*Math.min(.002,travelled); p.y-=p.dirY*Math.min(.002,travelled); }
        p.cardReturning=true; p.touched.clear(); p.speed=blade.backSpeed;
      } else p.dead=true;
    }
  }

  _updateProjectiles(dt) {
    super._updateProjectiles(dt);
    // Split children start on the next simulation step.
    const count=this.cardShots.length;
    for (let i=0;i<count && this.phase==='play';i++) this._fly(this.cardShots[i],dt);
    if (count) this.cardShots=this.cardShots.filter(p=>!p.dead);
  }

  _updateAreas(dt) {
    super._updateAreas(dt);
    const rule=rules.linger;
    for (const z of this.cardZones) {
      z.age+=dt;
      if (z.pulses>=rule.pulses || z.age+EPS<rule.firstPulse+rule.pulseGap*z.pulses) continue;
      z.pulses++; this.cardCounters.zonePulses++;
      const occupants=this._spellBodies().filter(e=>!e.dead && distance(z,e)<=z.r+e.r &&
        clearSpellPath(this.obstacles,z,e)).sort((a,b)=>distance(z,a)-distance(z,b)||a.id-b.id);
      for (const e of occupants.slice(0,rule.targets)) {
        const hit=this._damageEnemy(e,this.rules.carriers.ice.damage*rule.pulseDamage,'frost-field',z.id,z,'spellHit',
          {...this._payload(this.spell,z.castId),cardForm:z.cardForm,cardMod:'linger',cardZone:true,cardShard:false,cardReturning:false,
            impactX:e.x,impactY:e.y,zoneId:z.id,pulseIndex:z.pulses});
        if (hit.damage>0) { this.stats.spellHits++; this.cardCounters.zoneHits++; }
        if (this.phase!=='play') return;
      }
    }
    if (this.cardZones.length) this.cardZones=this.cardZones.filter(z=>z.age<z.duration);
  }

  _finish(phase) {
    super._finish(phase);
    this.cardShots=[]; this.cardZones=[]; this.cardOffers=[];
  }

  restart(options={}) {
    Object.assign(this,new CardBattle({seed:this.seed,obstacles:this.wardOptions.obstacles,control:this.control,...options}));
    return this.snapshot();
  }

  snapshot() {
    const s=super.snapshot();
    for (const {touched,cast,excludeId,...p} of this.cardShots)
      s.projectiles.push({...p,chain:[...p.chain],colors:[...p.colors],counts:{...p.counts},mods:{...p.mods}});
    s.practice=true;
    s.cards={picks:[...this.cardPicks],offers:[...this.cardOffers],zones:this.cardZones.map(z=>({...z})),
      counters:{...this.cardCounters},control:this.control,completed:this.result?.cause==='card-trial-complete',
      duration:Math.max(trial.duration,this.lastPickAt+trial.minimumPractice)};
    return s;
  }
}

export function createCardBattle(options={}) { return new CardBattle(options); }
