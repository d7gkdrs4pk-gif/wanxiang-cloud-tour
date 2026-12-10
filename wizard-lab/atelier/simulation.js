import { BATTLE_RULES, BATTLE_OBSTACLES } from './rules.js?v=w05';
import { compileSpellChain, SPELL_ORDER } from './spells.js?v=w057a';

const EPS = 1e-9;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback;
const rounded = x => Math.round(x * 1000) / 1000;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clone = value => JSON.parse(JSON.stringify(value));
const IDS = SPELL_ORDER;
// First intersection of a travelled segment and a real circle (expanded by
// projectile radius). Unlike a target-only distance test it cannot hit through
// an intervening pot, greenhouse footprint, or another enemy.
function segmentCircle(from, to, center, radius) {
  const dx=to.x-from.x,dy=to.y-from.y,ox=from.x-center.x,oy=from.y-center.y;
  const a=dx*dx+dy*dy,c=ox*ox+oy*oy-radius*radius;
  if(c<=0)return 0;if(a<=EPS)return Infinity;
  const b=2*(ox*dx+oy*dy),disc=b*b-4*a*c;
  if(disc<0)return Infinity;
  const t=(-b-Math.sqrt(disc))/(2*a);return t>=-EPS&&t<=1+EPS?clamp(t,0,1):Infinity;
}

// W05 standalone spell atelier. Every rendered projectile/area/hit has physical
// simulation state. The old battle and its saves are never imported or changed.
export class WizardBattle {
  constructor({ seed = 0x573035a1, obstacles = BATTLE_OBSTACLES } = {}) {
    this.rules = BATTLE_RULES; this.bounds = { ...BATTLE_RULES.bounds };
    this.obstacles = (Array.isArray(obstacles) ? obstacles : BATTLE_OBSTACLES).filter(o =>
      Number.isFinite(o?.x) && Number.isFinite(o?.y) && Number.isFinite(o?.r) && o.r >= 0
    ).map(o => ({ id: o.id ?? null, x: o.x, y: o.y, r: o.r }));
    this.seed = Number.isFinite(seed) ? seed >>> 0 : 0x573035a1;
    this._rng = this.seed || 0x573035a1; this._id = 0; this._eventId = 0; this._castSerial = 0;
    this.time = 0; this.elapsedVisualTime = 0; this.phase = 'play'; this.result = null;
    this.ownedSpells = [...IDS]; this.spellChain = ['ice']; this.spell = compileSpellChain(this.spellChain);
    this.configVersion = 1; this.route = 'ice'; this.choiceOffered = false; this.choiceMadeAt = null;
    const p = this.rules.player;
    this.player = { x:p.x,y:p.y,r:p.r,speed:p.speed,hp:p.hp,maxHp:p.hp,
      dirX:0,dirY:1,moving:false,invulnT:0,hurtT:0,autoWindupT:0,lastShotAt:-1,lastComboAt:-1 };
    Object.assign(this.player,this._legalPoint(this.player.x,this.player.y,this.player.r));
    this.enemies=[]; this.projectiles=[]; this.areas=[]; this.events=[];this.mirrorEchoes=[];
    this.combo={cooldown:0,windup:0,casting:0,canCast:false,targetId:null,targetX:null,targetY:null,route:'ice',reason:''};
    this.lastRejectReason='';
    this.stats={kills:0,casts:0,spellShots:0,spellHits:0,areaPulses:0,fireBursts:0,fireHits:0,
      frostShots:0,frostHits:0,freezes:0,comboCasts:0,comboFizzes:0,comboReleases:0,
      chainCasts:0,chainHits:0,steamCasts:0,steamBursts:0,steamHits:0,consumedFreezes:0,
      actualDamage:0,playerHits:0,playerDamage:0,eliteSpawned:false,eliteDefeated:false,
      eliteDamage:0,eliteWindups:0,eliteImpacts:0,maxEnemies:0,maxProjectiles:0,maxAreas:0,
      maxOrbitBlades:0,configChanges:0,mirrorSummons:0,mirrorEchoCasts:0,mirrorEchoHits:0,mirrorEchoDamage:0,mirrorFizzles:0,mirrorSkipped:0,maxMirrorEchoes:0,carrierCasts:Object.fromEntries(IDS.map(id=>[id,0]))};
    this.elite={spawned:false,id:null,defeated:false,spawnedAt:null,defeatedAt:null};
    this._autoCooldown=this.rules.auto.initialCooldown; this._pendingAuto=null; this._chains=[];
    this._spawnClock=this.rules.mobs.firstSpawnAt;
    this._spawnMob(null,'mote');this._spawnMob(null,'sprout');this._spawnMob(null,'mote');
    this._refreshCombo();
  }
  _random() {
    let x = this._rng; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this._rng = x >>> 0; return this._rng / 4294967296;
  }

  _event(type, fields = {}, duration = .45) {
    const e = { id: ++this._eventId, type, time: this.time, age: 0,
      duration, ttl: duration, ...fields };
    this.events.push(e);
    if (this.events.length > this.rules.maxEvents) this.events.splice(0, this.events.length - this.rules.maxEvents);
    return e;
  }

  _legalPoint(x, y, r) {
    const b = this.bounds;
    x = clamp(finite(x), b.minX + r, b.maxX - r);
    y = clamp(finite(y), b.minY + r, b.maxY - r);
    for (let n = 0; n < 4; n++) {
      for (const o of this.obstacles) {
        const dx = x - o.x, dy = y - o.y, min = o.r + r + .001;
        if (dx * dx + dy * dy < min * min) {
          const d = Math.hypot(dx, dy);
          const ux = d > EPS ? dx / d : 1, uy = d > EPS ? dy / d : 0;
          x = o.x + ux * min; y = o.y + uy * min;
        }
      }
      x = clamp(x, b.minX + r, b.maxX - r); y = clamp(y, b.minY + r, b.maxY - r);
    }
    return { x, y };
  }

  terrainLegal(x, y, r = this.player.r) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r < 0) return false;
    const b = this.bounds;
    return x >= b.minX + r - EPS && x <= b.maxX - r + EPS &&
      y >= b.minY + r - EPS && y <= b.maxY - r + EPS &&
      this.obstacles.every(o => Math.hypot(x - o.x, y - o.y) >= r + o.r - EPS);
  }

  _move(entity, dx, dy) {
    const length = Math.hypot(dx, dy), steps = Math.max(1, Math.ceil(length / .07));
    const beforeX = entity.x, beforeY = entity.y;
    for (let i = 0; i < steps; i++) {
      const q = this._legalPoint(entity.x + dx / steps, entity.y + dy / steps, entity.r);
      entity.x = q.x; entity.y = q.y;
    }
    return Math.hypot(entity.x - beforeX, entity.y - beforeY);
  }

  _spawnMob(position = null, type = null) {
    const cap = this.rules.mobs.initialCap - 1;
    if (this.enemies.filter(e => !e.dead && !e.elite).length >= cap) return false;
    type ||= this._random() < .52 ? 'mote' : 'sprout';
    const r = type === 'sprout' ? .24 : .22;
    let q = position && this._legalPoint(position.x, position.y, r);
    if (!q) {
      // Real garden growth sites around the current player keep the larger
      // world active. They are spawn positions, never a hidden walking limit.
      const rule = this.rules.mobs;
      for (let attempt = 0; attempt < 32; attempt++) {
        const angle = this._random() * Math.PI * 2;
        const range = rule.spawnMinDistance + this._random() * (rule.spawnMaxDistance - rule.spawnMinDistance);
        const candidate = this._legalPoint(this.player.x + Math.cos(angle) * range,
          this.player.y + Math.sin(angle) * range, r);
        const actualRange = distance(candidate, this.player);
        if (actualRange >= rule.spawnMinDistance - EPS && actualRange <= rule.spawnMaxDistance + EPS &&
            this.enemies.every(e => e.dead || distance(e, candidate) > e.r + r + .05)) { q = candidate; break; }
      }
    }
    if (!q) return false;
    const tier = Math.min(2, Math.floor(this.time / 18));
    const hp = 4 + (type === 'sprout' ? 1 : 0) + (tier >= 2 ? 1 : 0);
    const e = { id: ++this._id, type, elite: false, ...q, r, hp, maxHp: hp,
      speed: (type === 'sprout' ? .65 : .76) + tier * .07,
      damage: this.rules.mobs.contactDamage, frozenT: 0, hurtT: 0, dead: false,
      mode: 'chase', attackT: 0, phaseDuration: 0, warnX: q.x, warnY: q.y,
      attackRadius: 0, spawnT: .32, dirX: 0, dirY: 1, scale: 1 };
    this.enemies.push(e); this.stats.maxEnemies = Math.max(this.stats.maxEnemies, this.enemies.length);
    this._event('enemySpawn', { enemyId: e.id, enemyType: e.type, x: e.x, y: e.y, r: e.r, elite: false,
      entry: position ? 'initial' : 'growth', spawnDistance: distance(e, this.player) }, .32);
    return e;
  }

  _spawnElite() {
    if (this.elite.spawned) return false;
    const rule = this.rules.elite;
    let q = null;
    // The elite appears at a legal, visible approach distance on this expanded
    // field. No old-arena coordinate or arbitrary post-spawn teleport is used.
    for (let attempt = 0; attempt < 48; attempt++) {
      const angle = this._random() * Math.PI * 2;
      const range = rule.spawnMinDistance + this._random() * (rule.spawnMaxDistance - rule.spawnMinDistance);
      const candidate = this._legalPoint(this.player.x + Math.cos(angle) * range,
        this.player.y + Math.sin(angle) * range, rule.r);
      const actualRange = distance(candidate, this.player);
      if (actualRange >= rule.spawnMinDistance - EPS && actualRange <= rule.spawnMaxDistance + EPS &&
          this.enemies.every(e => e.dead || distance(e, candidate) >= e.r + rule.r + .02)) { q = candidate; break; }
    }
    if (!q) return false;
    const e = { id: ++this._id, type: 'elite', elite: true, ...q,
      r: rule.r, hp: rule.hp, maxHp: rule.hp, speed: rule.speed, damage: rule.damage,
      frozenT: 0, hurtT: 0, dead: false, mode: 'chase', attackT: 0,
      phaseDuration: 0, attackRadius: rule.radius, warnX: q.x, warnY: q.y,
      attackSerial: 0, attackCooldown: 1.1, spawnT: .7, dirX: 0, dirY: 1, scale: 1 };
    this.enemies.push(e); this.stats.eliteSpawned = true;
    this.elite = { spawned: true, id: e.id, defeated: false, spawnedAt: this.time, defeatedAt: null };
    this.stats.maxEnemies = Math.max(this.stats.maxEnemies, this.enemies.length);
    this._event('eliteSpawn', { enemyId: e.id, enemyType: 'elite', x: e.x, y: e.y, r: e.r,
      entry: 'growth', spawnDistance: distance(e, this.player) }, .8);
    return true;
  }


  _payload(spell = this.spell, castId = null) {
    return {spellKey:spell.key,key:spell.key,chain:[...spell.nodes],carrier:spell.carrier,
      shape:spell.delivery.shape,colors:[...spell.colors],fxkey:spell.visual.fxkey,
      mods:{...spell.mods},counts:{...spell.counts},configVersion:this.configVersion,castId};
  }

  _spellBodies() { return this.enemies; }

  _targets(origin=this.player, range=this.rules.auto.range) {
    return this.enemies.filter(e=>!e.dead&&e.hp>0&&distance(e,origin)<=range+EPS)
      .sort((a,b)=>Number(b.elite)-Number(a.elite)||distance(a,origin)-distance(b,origin)||a.id-b.id);
  }

  _releaseTargets(origin, payload) {
    return this._targets(origin);
  }

  setSpellChain(nodes) {
    const compiled=compileSpellChain(nodes);
    if(!compiled||compiled.nodes.some(id=>!this.ownedSpells.includes(id))){this.lastRejectReason='invalid-chain';return false;}
    return this._equipSpell(compiled);
  }
  _equipSpell(compiled) {
    this.spellChain=[...compiled.nodes];this.spell=compiled;this.route=compiled.carrier;this.configVersion++;
    this._pendingAuto=null;this.projectiles=[];this.areas=[];this._chains=[];this.mirrorEchoes=[];
    this.player.autoWindupT=0;this.combo.windup=this.combo.casting=0;
    this._autoCooldown=Math.max(this.rules.auto.reconfigureDelay,this._autoCooldown);
    this.combo.cooldown=Math.max(this.combo.cooldown,this.rules.auto.reconfigureDelay);
    this.events=[];this.lastRejectReason='';this.stats.configChanges++;
    this._event('chainChanged',{...this._payload(),x:this.player.x,y:this.player.y,reason:'configured'},.5);
    // Preserve a live warning's exact progress when the UI resets spell FX.
    for(const e of this.enemies)if(!e.dead&&e.elite&&e.mode==='windup'){
      this._event('eliteWindup',{enemyId:e.id,serial:e.attackSerial,x:e.warnX,y:e.warnY,
        r:e.attackRadius,windup:e.phaseDuration,releaseAt:this.time+e.phaseDuration-e.attackT,
        time:this.time-e.attackT,age:e.attackT},e.phaseDuration);
    }
    this._refreshCombo();return true;
  }
  resetSpellChain(){return this.setSpellChain(['ice']);}
  choose(){this.lastRejectReason='use-spell-chain';return false;}
  restart({seed=this.seed,preserveChain=true}={}){
    const chain=preserveChain?[...this.spellChain]:['ice'];
    const fresh=new WizardBattle({seed,obstacles:this.obstacles});
    if(chain.join('|')!=='ice')fresh.setSpellChain(chain);
    Object.assign(this,fresh);return this.snapshot();
  }

  _refreshCombo(){
    const target=this._targets()[0];this.combo.targetId=target?.id??null;
    this.combo.targetX=target?.x??null;this.combo.targetY=target?.y??null;this.combo.route=this.spell.carrier;
    const reason=this.phase!=='play'?'not-playing':this.combo.casting>EPS?'casting':
      this.combo.cooldown>EPS?'cooldown':this._pendingAuto?'casting':!target?'no-target':'';
    this.combo.reason=reason;this.combo.canCast=!reason;
  }
  requestCombo(){
    this._refreshCombo();if(!this.combo.canCast){this.lastRejectReason=this.combo.reason;return false;}
    this.combo.cooldown=this.rules.combo.cooldown;this.combo.casting=this.rules.combo.castDuration;
    this.player.lastComboAt=this.time;this.stats.comboCasts++;this.lastRejectReason='';
    return this._beginAuto(true);
  }

  _damageEnemy(e,amount,source,sourceId,origin,specialType=null,specialFields={}){
    if(this.phase!=='play'||!e||e.dead||e.hp<=0)return{damage:0,killed:false};
    const damage=Math.min(e.hp,Math.max(0,finite(amount)));if(damage<=0)return{damage:0,killed:false};
    if(e.destructible)return this._damageScenery(e,damage,source,sourceId,origin,specialType,specialFields);
    const dx=e.x-origin.x,dy=e.y-origin.y,d=Math.hypot(dx,dy)||1;
    e.hp=Math.max(0,rounded(e.hp-damage));e.hurtT=.16;
    this.stats.actualDamage=rounded(this.stats.actualDamage+damage);
    if(specialFields.mirrorEchoId!==undefined){this.stats.mirrorEchoHits++;this.stats.mirrorEchoDamage=rounded(this.stats.mirrorEchoDamage+damage);}
    if(e.elite)this.stats.eliteDamage=rounded(this.stats.eliteDamage+damage);
    const hit={enemyId:e.id,enemyType:e.type,elite:e.elite,x:e.x,y:e.y,damage,hp:e.hp,
      source,sourceId,dirX:dx/d,dirY:dy/d,...specialFields};
    if(specialType)this._event(specialType,hit,.38);
    this._event('enemyHurt',hit,.18);
    if(e.hp<=0){e.dead=true;this.stats.kills++;this._event('enemyDead',{...hit,r:e.r,scale:e.scale},.65);
      if(e.elite){this.stats.eliteDefeated=true;this.elite.defeated=true;this.elite.defeatedAt=this.time;this._finish('won');}}
    return{damage,killed:e.dead};
  }

  _freeze(e,payload){
    const levels=(payload.carrier==='ice'?1:0)+(payload.mods.ice||0);if(!levels||e.dead)return;
    const seconds=(e.elite?.3:1.15)+Math.max(0,levels-1)*(e.elite?.1:.3);
    const fresh=e.frozenT<=EPS;e.frozenT=Math.max(e.frozenT,seconds);
    if(fresh){this.stats.freezes++;this._event('freeze',{...this._payloadFrom(payload),enemyId:e.id,x:e.x,y:e.y,frozenT:seconds,elite:e.elite},.5);}
  }

  _resolveHit(target,source,sourceId,origin,payload,damage,extra={},allowChain=true,allowFire=true){
    if(!target||target.dead)return;
    const hit=this._damageEnemy(target,damage,source,sourceId,origin,'spellHit',{...this._payloadFrom(payload),...extra});
    if(hit.damage<=0)return;
    this.stats.spellHits++;if(payload.carrier==='ice')this.stats.frostHits++;
    this._freeze(target,payload);
    const fire=(payload.carrier==='fire'?1:0)+(payload.mods.fire||0);
    if(fire&&allowFire)this._explode(target,sourceId,payload,fire,damage);
    const lightning=(payload.carrier==='lightning'?1:0)+(payload.mods.lightning||0);
    if(allowChain&&lightning&&this.phase==='play'){
      this._startChain(target,payload,Math.min(6,1+lightning),Math.max(.8,damage*.7),true,extra.areaId!==undefined);
    }
  }

  _explode(origin,sourceId,payload,level,baseDamage){
    if(this.phase!=='play')return;
    const r=.82+.24*level,damage=.65+baseDamage*.42+.22*level;
    const hits=this._spellBodies().filter(e=>!e.dead&&distance(e,origin)<=r+e.r+EPS);
    this.stats.fireBursts++;this.stats.steamBursts++;
    const areaFields=payload.kind==='orbit'||payload.kind==='tornado'?
      {areaId:payload.id,pulseIndex:payload.pulseIndex}:{};
    const burst=this._event('fireBurst',{...this._payloadFrom(payload),...areaFields,
      x:origin.x,y:origin.y,r,damage,sourceId,hitIds:[]},.55);
    for(const e of hits){if(this.phase!=='play')break;
      const hit=this._damageEnemy(e,damage,'fire-burst',sourceId,origin,null,this._payloadFrom(payload));
      if(hit.damage>0){burst.hitIds.push(e.id);this.stats.fireHits++;this.stats.steamHits++;this._freeze(e,payload);}
    }
  }

  _hurtPlayer(amount,origin,source,sourceId=null){
    const p=this.player;if(this.phase!=='play'||p.hp<=0||p.invulnT>EPS)return false;
    const damage=Math.min(p.hp,amount);p.hp=Math.max(0,rounded(p.hp-damage));
    p.invulnT=this.rules.player.iframe;p.hurtT=.25;this.stats.playerHits++;this.stats.playerDamage+=damage;
    const dx=p.x-origin.x,dy=p.y-origin.y,d=Math.hypot(dx,dy)||1;
    this._event('playerHurt',{x:p.x,y:p.y,damage,hp:p.hp,source,sourceId,dirX:dx/d,dirY:dy/d},.32);
    if(p.hp<=0)this._finish('lost');return true;
  }
  _finish(phase){
    if(this.phase==='won'||this.phase==='lost')return;
    this.phase=phase;this.player.moving=false;this._pendingAuto=null;this._chains=[];this.mirrorEchoes=[];
    this.combo.windup=this.combo.casting=0;
    this.result={phase,time:this.time,route:this.route,chain:[...this.spellChain],kills:this.stats.kills,
      hp:this.player.hp,eliteDefeated:this.elite.defeated,stats:clone(this.stats)};
    this._event(phase,{...this._payload(),x:this.player.x,y:this.player.y,kills:this.stats.kills,hp:this.player.hp,
      route:this.route,eliteDefeated:this.elite.defeated},.9);
    this.enemies=this.enemies.filter(e=>!e.dead);this.projectiles=[];this.areas=[];
  }

  _beginAuto(manual=false){
    if(this.phase!=='play'||this._pendingAuto)return false;
    const targets=this._targets();if(!targets.length){this._autoCooldown=.15;return false;}
    const castId=++this._castSerial,spell=this.spell,payload=this._payload(spell,castId),rule=this.rules.carriers[spell.carrier];
    this._pendingAuto={remaining:this.rules.auto.windup,spell,payload,targetIds:targets.map(e=>e.id),manual};
    this.player.autoWindupT=this.rules.auto.windup;
    const t=targets[0],dx=t.x-this.player.x,dy=t.y-this.player.y,d=Math.hypot(dx,dy)||1;
    this.player.dirX=dx/d;this.player.dirY=dy/d;
    this._event('spellWindup',{...payload,x:this.player.x,y:this.player.y,targetId:t.id,targetX:t.x,targetY:t.y,
      releaseAt:this.time+this.rules.auto.windup,castDuration:this.rules.auto.castDuration},this.rules.auto.windup);
    return true;
  }

  // Mirror is a bounded, delayed caster, never a simultaneous projectile-count
  // multiplier. The saved chain identity stays intact; physics uses its first
  // non-mirror elemental chain (a focused arc bolt when mirror is alone).
  _mirrorBasePayload(payload){
    const nodes=payload.chain.filter(id=>id!=='mirror'),base=compileSpellChain(nodes.length?nodes:['mirror']);
    return {...payload,carrier:base.carrier,shape:base.delivery.shape,colors:[...base.colors],
      fxkey:base.visual.fxkey,mods:{...base.mods},counts:{...base.counts},baseChain:[...base.nodes]};
  }
  _mirrorEchoPoint(index){
    // The fixed camera's screen horizontal is map X. Keep silhouettes apart
    // regardless of target heading, then try legal alternate formations where
    // a wall or greenhouse would push a side position back into the caster.
    const p=this.player,side=index===0?-1:1;
    const offsets=[[side*1.45,-.22],[-side*1.45,-.22],[0,1.3],[0,-1.3],
      [side*1.2,1.3],[-side*1.2,-1.3],[side*2,.8],[-side*2,-.8]];
    let best=null,clearance=-1;
    for(const [dx,dy]of offsets){
      const q=this._legalPoint(p.x+dx,p.y+dy,p.r);
      if(!this.terrainLegal(q.x,q.y,p.r))continue;
      const gap=Math.min(distance(q,p),...this.mirrorEchoes.map(e=>distance(q,e)));
      if(gap>=.8-EPS)return q;
      if(gap>clearance){best=q;clearance=gap;}
    }
    return best||this._legalPoint(p.x+side*1.45,p.y-.22,p.r);
  }
  _scheduleMirrorEchoes(payload,count,aimX,aimY){
    if(this.phase!=='play')return;
    this.mirrorEchoes=this.mirrorEchoes.filter(e=>e.configVersion===this.configVersion&&e.endAt>this.time+EPS);
    const available=Math.max(0,2-this.mirrorEchoes.length),spawnCount=Math.min(2,count,available);
    for(let i=0;i<spawnCount;i++){
      const origin=this._mirrorEchoPoint(i);
      const delay=i===0?.35:.65,e={id:++this._id,sourceCastId:payload.castId,castId:++this._castSerial,
        configVersion:this.configVersion,...origin,dirX:aimX,dirY:aimY,echoIndex:i,
        bornAt:this.time,releaseAt:this.time+delay,endAt:this.time+delay+.24,released:false,
        payload:{...payload,sourceCastId:payload.castId}};
      this.mirrorEchoes.push(e);this.stats.mirrorSummons++;
      this._event('mirrorWindup',{...this._payloadFrom(payload),mirrorEchoId:e.id,sourceCastId:e.sourceCastId,
        castId:e.castId,echoIndex:i,x:e.x,y:e.y,originX:e.x,originY:e.y,dirX:aimX,dirY:aimY,
        bornAt:e.bornAt,releaseAt:e.releaseAt,endAt:e.endAt,baseChain:[...payload.baseChain]},delay);
    }
    if(spawnCount<count){this.stats.mirrorSkipped+=count-spawnCount;
      this._event('mirrorSkipped',{...this._payloadFrom(payload),reason:'echo-capacity',count:count-spawnCount},.2);}
    this.stats.maxMirrorEchoes=Math.max(this.stats.maxMirrorEchoes,this.mirrorEchoes.length);
  }
  _updateMirrorEchoes(){
    this.mirrorEchoes=this.mirrorEchoes.filter(e=>e.configVersion===this.configVersion&&e.endAt>this.time+EPS);
    for(const e of this.mirrorEchoes){
      if(e.released||this.time+EPS<e.releaseAt)continue;
      e.released=true;
      const payload={...e.payload,castId:e.castId,mirrorEchoId:e.id,sourceCastId:e.sourceCastId,
        echoIndex:e.echoIndex,originX:e.x,originY:e.y};
      const released=this._releaseAuto({payload,manual:false},e,true);e.fizzled=!released;
      if(!released)this.stats.mirrorFizzles++;
      this._event('mirrorRelease',{...this._payloadFrom(payload),x:e.x,y:e.y,dirX:e.dirX,dirY:e.dirY,
        releaseAt:e.releaseAt,endAt:e.endAt,fizzled:!released},.24);
      if(this.phase!=='play')break;
    }
  }
  _releaseAuto(auto,origin=this.player,isEcho=false){
    if(auto.payload.configVersion!==this.configVersion||this.phase!=='play')return false;
    const mirrorCount=isEcho?0:Math.min(2,auto.payload.counts.mirror||0);
    const p=origin,payload=mirrorCount?this._mirrorBasePayload(auto.payload):auto.payload,
      carrier=payload.carrier,rule=this.rules.carriers[carrier];
    const targets=this._releaseTargets(p,payload);if(!targets.length){if(!isEcho)this._autoCooldown=.15;return false;}
    const copies=1,baseCopies=carrier==='mirror'?1:carrier==='ice'?2:1,count=baseCopies;
    let emitted=0;
    if(!isEcho){this.stats.casts++;this.stats.carrierCasts[carrier]++;if(auto.manual)this.stats.comboReleases++;this.player.lastShotAt=this.time;}
    const aimX=targets[0].x-p.x,aimY=targets[0].y-p.y,aimLength=Math.hypot(aimX,aimY)||1;
    p.dirX=aimX/aimLength;p.dirY=aimY/aimLength;
    this._event('spellCast',{...payload,x:p.x,y:p.y,targetId:targets[0].id,
      targetX:targets[0].x,targetY:targets[0].y,targets:count},.28);
    if(carrier==='ice'&&payload.mods.wind>0){
      if(this._spawnArea('orbit',payload,rule,targets[0],0,Math.min(8,4+payload.mods.wind),p))emitted++;
    }else if(carrier==='wind'||payload.mods.wind>0){
      for(let i=0;i<copies;i++)if(this._spawnArea('tornado',payload,rule,targets[i%targets.length],i,copies,p))emitted++;
    }else if(carrier==='lightning'){
      for(let i=0;i<copies;i++)if(this._startChain(targets[i%targets.length],payload,3+payload.mods.lightning,rule.damage,false,false,p))emitted++;
    }else for(let i=0;i<count;i++){
      if(this.projectiles.length>=this.rules.maxProjectiles)break;
      const target=targets[i%targets.length],dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||1;
      const spread=carrier==='mirror'?(i-(count-1)/2)*.13:0,a=Math.atan2(dy,dx)+spread;
      const kind=carrier==='ice'?'sword':carrier==='fire'?'fireball':'mirror-bolt';
      const shot={...payload,id:++this._id,kind,x:p.x,y:p.y,fromX:p.x,fromY:p.y,targetId:target.id,
        r:rule.r,dirX:Math.cos(a),dirY:Math.sin(a),speed:rule.speed,age:0,life:rule.life,damage:rule.damage+.15*payload.mods.ice};
      this.projectiles.push(shot);emitted++;this.stats.spellShots++;if(carrier==='ice')this.stats.frostShots++;
      this._event('spellShot',{...payload,x:p.x,y:p.y,targetX:target.x,targetY:target.y,targetId:target.id,
        projectileId:shot.id,dirX:shot.dirX,dirY:shot.dirY},.24);
    }
    this.stats.maxProjectiles=Math.max(this.stats.maxProjectiles,this.projectiles.length);
    if(isEcho&&emitted)this.stats.mirrorEchoCasts++;
    if(!isEcho){
      this._autoCooldown=rule.interval+.04*(payload.chain.length-1)-this.rules.auto.windup;
      if(mirrorCount)this._scheduleMirrorEchoes(payload,mirrorCount,p.dirX,p.dirY);
    }
    return emitted>0;
  }

  _spawnArea(kind,payload,rule,target,index,count,origin=this.player){
    if(this.areas.length>=this.rules.maxAreas)return;
    if(kind==='orbit'){
      count=Math.min(count,this.rules.maxOrbitBlades-this.areas.reduce((sum,a)=>sum+(a.bladeCount||0),0));
      if(count<=0)return;
    }
    const tornadoRule=this.rules.carriers.wind;
    const a={...payload,id:++this._id,kind,x:origin.x,y:origin.y,fromX:origin.x,fromY:origin.y,
      r:kind==='orbit'?2.2+.20*payload.mods.wind:tornadoRule.r+.1*payload.mods.wind,
      age:0,life:kind==='orbit'?2.05:tornadoRule.life,rotation:index*Math.PI*2/Math.max(1,count),
      followPlayer:kind==='orbit'&&payload.mirrorEchoId===undefined,bladeCount:kind==='orbit'?count:0,blades:[],
      speed:tornadoRule.speed,dirX:origin.dirX,dirY:origin.dirY,
      targetId:target.id,nextPulse:0,pulseIndex:-1,sideEffectStamp:-1,lastHit:new Map(),
      damage:payload.carrier==='wind'?tornadoRule.damage:Math.max(.65,rule.damage*.6),
      copyIndex:index};
    this.areas.push(a);this.stats.maxAreas=Math.max(this.stats.maxAreas,this.areas.length);
    this.stats.maxOrbitBlades=Math.max(this.stats.maxOrbitBlades,this.areas.reduce((sum,item)=>sum+(item.bladeCount||0),0));
    this._event('spellArea',{...payload,x:a.x,y:a.y,areaId:a.id,areaKind:kind,r:a.r,life:a.life},.4);
    return a;
  }

  _startChain(target,payload,maxTargets,damage,skipFirst=false,suppressFire=false,caster=this.player){
    if(this._chains.length>=this.rules.maxChains||this.phase!=='play')return;
    const origin=skipFirst?{x:target.x,y:target.y}:caster;
    const c={...payload,id:++this._id,targetId:target.id,index:0,fromX:origin.x,fromY:origin.y,
      maxTargets:Math.min(7,maxTargets),damage,suppressFire,fromCaster:!skipFirst,
      originAreaId:payload.kind==='orbit'||payload.kind==='tornado'?payload.id:null,
      originPulseIndex:payload.pulseIndex??null,
      visited:new Set(skipFirst?[target.id]:[]),nextAt:this.time,done:false};
    if(skipFirst){const next=this._chainTarget(c);if(!next)return;c.targetId=next.id;}
    this._chains.push(c);this.stats.chainCasts++;this._chainHit(c);return c;
  }
  _chainTarget(c){return this._spellBodies().filter(e=>!e.dead&&!c.visited.has(e.id)&&
    Math.hypot(e.x-c.fromX,e.y-c.fromY)<=this.rules.combo.chainRange+EPS)
    .sort((a,b)=>Math.hypot(a.x-c.fromX,a.y-c.fromY)-Math.hypot(b.x-c.fromX,b.y-c.fromY)||a.id-b.id)[0];}
  _chainHit(c){
    if(c.done||this.phase!=='play'||c.configVersion!==this.configVersion){c.done=true;return;}
    let target=this._spellBodies().find(e=>e.id===c.targetId&&!e.dead&&!c.visited.has(e.id));
    if(c.index>0||c.visited.size>0){if(!target||Math.hypot(target.x-c.fromX,target.y-c.fromY)>this.rules.combo.chainRange+EPS)target=this._chainTarget(c);}
    if(!target){c.done=true;return;}
    const x=target.x,y=target.y;c.visited.add(target.id);
    const hit=this._damageEnemy(target,c.damage,'lightning',c.id,{x:c.fromX,y:c.fromY},'chainHit',{
      ...this._payloadFrom(c),index:c.index,fromX:c.fromX,fromY:c.fromY,
      ...(c.mirrorEchoId!==undefined?{fromCaster:c.index===0&&c.fromCaster}:{}),
      ...(c.originAreaId!==null?{areaId:c.originAreaId,pulseIndex:c.originPulseIndex}:{})});
    if(hit.damage>0){this.stats.chainHits++;if(target.destructible)c.sceneryHits=(c.sceneryHits||0)+1;this._freeze(target,c);
      const fire=(c.carrier==='fire'?1:0)+c.mods.fire;if(fire&&!c.suppressFire)this._explode({x,y},c.id,c,fire,c.damage);}
    c.fromX=x;c.fromY=y;c.index++;
    if(c.index>=c.maxTargets||this.phase!=='play'){c.done=true;return;}
    const next=this._chainTarget(c);if(!next){c.done=true;return;}
    c.targetId=next.id;c.nextAt=this.time+this.rules.combo.chainCadence;
  }
  _payloadFrom(p){return{spellKey:p.spellKey,key:p.key,chain:[...p.chain],carrier:p.carrier,shape:p.shape,
    colors:[...p.colors],fxkey:p.fxkey,mods:{...p.mods},counts:{...p.counts},configVersion:p.configVersion,castId:p.castId,
    ...(p.baseChain?{baseChain:[...p.baseChain]}:{}),
    ...(p.mirrorEchoId!==undefined?{mirrorEchoId:p.mirrorEchoId,sourceCastId:p.sourceCastId,echoIndex:p.echoIndex,originX:p.originX,originY:p.originY}:{})};}

  _updateProjectiles(dt){
    for(const p of this.projectiles){if(p.dead)continue;p.age+=dt;
      if(p.configVersion!==this.configVersion||p.age>=p.life){p.dead=true;continue;}
      let target=this._spellBodies().find(e=>e.id===p.targetId&&!e.dead);
      if(!target){target=this._targets(p,this.rules.auto.range)[0];if(target)p.targetId=target.id;}
      if(!target){p.dead=true;continue;}
      const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy)||1;
      if(p.carrier!=='mirror'||p.age>.12){p.dirX=dx/d;p.dirY=dy/d;}
      const travel=p.speed*dt,old={x:p.x,y:p.y},next={x:p.x+p.dirX*travel,y:p.y+p.dirY*travel};
      let block=Infinity;
      for(const o of this.obstacles)block=Math.min(block,segmentCircle(old,next,o,o.r+p.r));
      const b=this.bounds,vx=next.x-old.x,vy=next.y-old.y;
      if(next.x<b.minX+p.r)block=Math.min(block,(b.minX+p.r-old.x)/vx);
      if(next.x>b.maxX-p.r)block=Math.min(block,(b.maxX-p.r-old.x)/vx);
      if(next.y<b.minY+p.r)block=Math.min(block,(b.minY+p.r-old.y)/vy);
      if(next.y>b.maxY-p.r)block=Math.min(block,(b.maxY-p.r-old.y)/vy);
      let victim=null,contact=Infinity;
      for(const e of this._spellBodies())if(!e.dead){const t=segmentCircle(old,next,e,e.r+p.r);
        if(t<contact){contact=t;victim=e;}}
      if(victim&&contact<=block+EPS){
        p.x=old.x+vx*contact;p.y=old.y+vy*contact;p.dead=true;
        this._resolveHit(victim,p.kind,p.id,{x:p.fromX,y:p.fromY},p,p.damage,
          {projectileId:p.id,impactX:p.x,impactY:p.y});
      }else if(block<=1){p.x=old.x+vx*block;p.y=old.y+vy*block;p.dead=true;
        this._event('spellBlocked',{...this._payloadFrom(p),x:p.x,y:p.y,projectileId:p.id},.24);
        const fire=(p.carrier==='fire'?1:0)+p.mods.fire;if(fire)this._explode(p,p.id,p,fire,p.damage);
      }else{p.x=next.x;p.y=next.y;}
      if(this.phase!=='play')break;
    }
    this.projectiles=this.projectiles.filter(p=>!p.dead);
  }

  _updateAreas(dt){
    for(const area of this.areas){
      area.age+=dt;
      if(area.configVersion!==this.configVersion||area.age>=area.life){area.dead=true;continue;}
      this._advanceArea(area,dt);
      if(this.phase!=='play')break;
    }
    this.areas=this.areas.filter(a=>!a.dead);
  }
  _advanceArea(a,dt){
    const p=this.player;a.rotation+=dt*(a.kind==='orbit'?4.2:2.4);
    if(a.kind==='orbit'){
      if(a.mirrorEchoId===undefined){a.x=p.x;a.y=p.y;}a.blades=[];a.pulseIndex=Math.floor(a.age/.32);const hitIds=[];
      for(let i=0;i<a.bladeCount;i++){
        if(this.phase!=='play')break;
        const angle=a.rotation+i*Math.PI*2/a.bladeCount,b={index:i,x:a.x+Math.cos(angle)*a.r,y:a.y+Math.sin(angle)*a.r,angle,r:.21};a.blades.push(b);
        if(!this.terrainLegal(b.x,b.y,b.r))continue;
        for(const e of this._spellBodies()){if(e.dead||(a.lastHit.get(e.id)||-99)+.30>this.time)continue;
          if(distance(e,b)>e.r+b.r+EPS)continue;
          a.lastHit.set(e.id,this.time);hitIds.push(e.id);
          const sideEffects=a.sideEffectStamp!==a.pulseIndex;a.sideEffectStamp=a.pulseIndex;
          this._resolveHit(e,'orbit',a.id,b,a,a.damage,
            {areaId:a.id,bladeIndex:i,pulseIndex:a.pulseIndex},sideEffects,sideEffects);
          if(this.phase!=='play')break;
        }
      }
      if(hitIds.length){this.stats.areaPulses++;this._event('areaPulse',{...this._payloadFrom(a),x:a.x,y:a.y,areaId:a.id,pulseIndex:a.pulseIndex,r:a.r+.21,hitIds},.25);}
    }else{
      if(a.followPlayer){const angle=a.rotation+a.copyIndex*2.1;a.x=p.x+Math.cos(angle)*1.05;a.y=p.y+Math.sin(angle)*1.05;}
      else {const target=this._spellBodies().find(e=>e.id===a.targetId&&!e.dead)||this._targets(a)[0];
        if(target){a.targetId=target.id;const dx=target.x-a.x,dy=target.y-a.y,d=Math.hypot(dx,dy)||1;
          a.dirX=dx/d;a.dirY=dy/d;
          this._move({get x(){return a.x;},set x(v){a.x=v;},get y(){return a.y;},set y(v){a.y=v;},r:.12},a.dirX*a.speed*dt,a.dirY*a.speed*dt);}}
      if(a.age+EPS>=a.nextPulse){a.nextPulse=a.age+.32;a.pulseIndex++;
        const hits=this._spellBodies().filter(e=>!e.dead&&distance(e,a)<=a.r+e.r+EPS);const ids=[];
        for(const e of hits){ids.push(e.id);const sideEffects=a.sideEffectStamp!==a.pulseIndex;a.sideEffectStamp=a.pulseIndex;
          this._resolveHit(e,'tornado',a.id,a,a,a.damage,{areaId:a.id,pulseIndex:a.pulseIndex},sideEffects,sideEffects);if(this.phase!=='play')break;}
        this.stats.areaPulses++;this._event('areaPulse',{...this._payloadFrom(a),x:a.x,y:a.y,areaId:a.id,pulseIndex:a.pulseIndex,r:a.r,hitIds:ids},.3);
      }
    }
  }
  _enemyChaseTarget(enemy) {
    return this.player;
  }

  _updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.hurtT = Math.max(0, e.hurtT - dt); e.spawnT = Math.max(0, e.spawnT - dt);
      e.frozenT = Math.max(0, e.frozenT - dt);
      const target = this._enemyChaseTarget(e);
      const dx = target.x - e.x, dy = target.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.dirX = dx / d; e.dirY = dy / d;
      if (e.elite) {
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (e.mode === 'windup') {
          e.attackT += dt;
          if (e.attackT + EPS >= e.phaseDuration) {
            e.mode = 'recover'; e.attackT = 0; e.phaseDuration = this.rules.elite.recovery;
            e.attackCooldown = this.rules.elite.cooldown; this.stats.eliteImpacts++;
            this._event('eliteImpact', { enemyId: e.id, serial: e.attackSerial,
              x: e.warnX, y: e.warnY, r: e.attackRadius, damage: e.damage }, .5);
            if (Math.hypot(p.x - e.warnX, p.y - e.warnY) <= e.attackRadius + p.r)
              this._hurtPlayer(e.damage, { x: e.warnX, y: e.warnY }, 'elite-stomp', e.attackSerial);
          }
          continue;
        }
        if (e.mode === 'recover') { e.attackT += dt; if (e.attackT + EPS >= e.phaseDuration) { e.mode = 'chase'; e.attackT = 0; } continue; }
        if (e.spawnT <= 0 && e.attackCooldown <= 0 && d <= e.attackRadius + p.r + .38) {
          e.mode = 'windup'; e.attackT = 0; e.phaseDuration = this.rules.elite.windup;
          e.warnX = e.x; e.warnY = e.y; e.attackSerial++; this.stats.eliteWindups++;
          this._event('eliteWindup', { enemyId: e.id, serial: e.attackSerial, x: e.warnX,
            y: e.warnY, r: e.attackRadius, windup: e.phaseDuration,
            releaseAt: this.time + e.phaseDuration }, e.phaseDuration);
          continue;
        }
        this._move(e, e.dirX * e.speed * dt * (e.frozenT > 0 ? .55 : 1), e.dirY * e.speed * dt * (e.frozenT > 0 ? .55 : 1));
      } else if (e.frozenT <= EPS) this._move(e, e.dirX * e.speed * dt, e.dirY * e.speed * dt);
    }
    // Frozen enemies keep their authored foot; mobile neighbours go around them.
    for (let i = 0; i < this.enemies.length; i++) for (let j = i + 1; j < this.enemies.length; j++) {
      const a = this.enemies[i], b = this.enemies[j]; if (a.dead || b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 <= EPS * EPS) continue;
      const d = Math.hypot(dx, dy);
      const moveA = !a.elite && a.frozenT <= EPS, moveB = !b.elite && b.frozenT <= EPS;
      const push = Math.min(.06, (min - d) * .55), ux = dx / d, uy = dy / d;
      if (moveA) this._move(a, -ux * push, -uy * push);
      if (moveB) this._move(b, ux * push, uy * push);
    }
    for (const e of this.enemies) {
      if (e.dead || e.elite || e.spawnT > 0 || e.frozenT > EPS) continue;
      if (distance(e, p) <= e.r + p.r + .025) this._hurtPlayer(e.damage, e, 'contact', e.id);
    }
  }


  _tick(dt,input){
    this.elapsedVisualTime+=dt;
    for(const e of this.events)e.age+=dt;
    this.events=this.events.filter(e=>e.age<=this.rules.eventRetention);
    if(this.phase!=='play'){this.player.moving=false;return;}
    this.time+=dt;const p=this.player;
    p.invulnT=Math.max(0,p.invulnT-dt);p.hurtT=Math.max(0,p.hurtT-dt);
    this.combo.cooldown=Math.max(0,this.combo.cooldown-dt);this.combo.casting=Math.max(0,this.combo.casting-dt);
    let ix=finite(input?.x),iy=finite(input?.y),len=Math.hypot(ix,iy);
    if(len>1){ix/=len;iy/=len;len=1;}
    p.moving=this._move(p,ix*p.speed*dt,iy*p.speed*dt)>1e-6;
    if(len>.03&&!this._pendingAuto){p.dirX=ix/len;p.dirY=iy/len;}
    this._spawnClock-=dt;
    if(this._spawnClock<=0){this._spawnMob();const k=Math.min(1,this.time/45);
      this._spawnClock+=this.rules.mobs.initialInterval+(this.rules.mobs.finalInterval-this.rules.mobs.initialInterval)*k;}
    if(!this.elite.spawned&&this.time+EPS>=this.rules.elite.at)this._spawnElite();
    this._updateEnemies(dt);if(this.phase!=='play'){this._refreshCombo();this._syncResult();return;}
    this._autoCooldown-=dt;
    if(this._pendingAuto){this._pendingAuto.remaining-=dt;p.autoWindupT=Math.max(0,this._pendingAuto.remaining);
      if(this._pendingAuto.remaining<=EPS){const auto=this._pendingAuto;this._pendingAuto=null;this._releaseAuto(auto);}}
    else if(this._autoCooldown<=0)this._beginAuto();
    this._updateMirrorEchoes();if(this.phase!=='play'){this._refreshCombo();this._syncResult();return;}
    this._updateProjectiles(dt);if(this.phase!=='play'){this._refreshCombo();this._syncResult();return;}
    this._updateAreas(dt);if(this.phase!=='play'){this._refreshCombo();this._syncResult();return;}
    for(const c of this._chains)if(!c.done&&this.time+EPS>=c.nextAt)this._chainHit(c);
    this._chains=this._chains.filter(c=>!c.done);
    this.enemies=this.enemies.filter(e=>!e.dead);this._refreshCombo();this._syncResult();
  }
  _syncResult(){
    if(!this.result)return;
    this.result.kills=this.stats.kills;this.result.hp=this.player.hp;this.result.stats=clone(this.stats);
  }
  step(dt,input={x:0,y:0}){
    let remaining=clamp(finite(dt),0,this.rules.maxInputDt);
    while(remaining>EPS){const used=Math.min(remaining,this.rules.maxStep);this._tick(used,input);remaining-=used;}
  }
  snapshot(){
    const areas=this.areas.map(({lastHit,...a})=>a);
    const mirrorEchoes=this.mirrorEchoes.map(({payload,...e})=>({...e,age:this.time-e.bornAt,
      phase:e.released?'release':'gather',carrier:payload.carrier,baseChain:[...payload.baseChain],spellKey:payload.spellKey}));
    return clone({version:this.rules.version,seed:this.seed,time:this.time,elapsedVisualTime:this.elapsedVisualTime,
      phase:this.phase,route:this.route,choiceOffered:false,choiceMadeAt:null,
      configVersion:this.configVersion,ownedSpells:this.ownedSpells,spellChain:this.spellChain,spell:this.spell,
      bounds:this.bounds,obstacles:this.obstacles,rules:this.rules,player:this.player,enemies:this.enemies,
      projectiles:this.projectiles,areas,mirrorEchoes,events:this.events,combo:this.combo,lastRejectReason:this.lastRejectReason,
      stats:this.stats,elite:this.elite,result:this.result});
  }
}
