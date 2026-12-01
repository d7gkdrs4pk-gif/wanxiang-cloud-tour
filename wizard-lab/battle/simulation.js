import { BATTLE_RULES, BATTLE_OBSTACLES } from './rules.js?v=w04';

const EPS = 1e-9;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback;
const rounded = x => Math.round(x * 1000) / 1000;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const copyEvent = e => ({ ...e, ...(e.hitIds ? { hitIds: [...e.hitIds] } : {}),
  ...(e.routes ? { routes: [...e.routes] } : {}) });

// Rendering, animation and audio only observe this deterministic simulation.
// The legacy forests and their saves are not imported or changed.
export class WizardBattle {
  constructor({ seed = 0x573033a1, obstacles = BATTLE_OBSTACLES } = {}) {
    this.rules = BATTLE_RULES;
    this.bounds = { ...BATTLE_RULES.bounds };
    this.obstacles = Array.isArray(obstacles) ? obstacles.filter(o =>
      Number.isFinite(o?.x) && Number.isFinite(o?.y) && Number.isFinite(o?.r) && o.r >= 0
    ).map(o => ({ id: o.id ?? null, x: o.x, y: o.y, r: o.r })) : BATTLE_OBSTACLES.map(o => ({ ...o }));
    this.seed = Number.isFinite(seed) ? seed >>> 0 : 0x573033a1;
    this._rng = this.seed || 0x573033a1;
    this._id = 0; this._eventId = 0; this._castSerial = 0;
    this.time = 0; this.elapsedVisualTime = 0; this.phase = 'play'; this.route = null;
    this.choiceOffered = false; this.choiceMadeAt = null; this.result = null;
    const p = BATTLE_RULES.player;
    this.player = { x: p.x, y: p.y, r: p.r, speed: p.speed, hp: p.hp, maxHp: p.hp,
      dirX: 0, dirY: 1, moving: false, invulnT: 0, hurtT: 0,
      autoWindupT: 0, lastShotAt: -1, lastComboAt: -1 };
    this.enemies = []; this.projectiles = []; this.events = [];
    this.combo = { cooldown: 0, windup: 0, casting: 0, canCast: false,
      targetId: null, targetX: null, targetY: null, route: null, reason: 'choose-first' };
    this.lastRejectReason = '';
    this.stats = { kills: 0, frostShots: 0, frostHits: 0, freezes: 0,
      comboCasts: 0, comboFizzes: 0, comboReleases: 0, chainCasts: 0, chainHits: 0,
      steamCasts: 0, steamBursts: 0, steamHits: 0, consumedFreezes: 0,
      actualDamage: 0, playerHits: 0, playerDamage: 0,
      eliteSpawned: false, eliteDefeated: false, eliteDamage: 0,
      eliteWindups: 0, eliteImpacts: 0, maxEnemies: 0 };
    this.elite = { spawned: false, id: null, defeated: false, spawnedAt: null, defeatedAt: null };
    this._autoCooldown = BATTLE_RULES.auto.initialCooldown;
    this._pendingAuto = null; this._cast = null; this._chains = []; this._steam = [];
    this._spawnClock = BATTLE_RULES.mobs.firstSpawnAt;
    this._spawnMob({ x: -1.55, y: .38 }, 'mote');
    this._spawnMob({ x: 1.65, y: .55 }, 'sprout');
    this._spawnMob({ x: .15, y: -.25 }, 'mote');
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
        const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy), min = o.r + r + .001;
        if (d < min) {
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
    const cap = this.elite.spawned && !this.elite.defeated ? this.rules.mobs.eliteCap : this.rules.mobs.initialCap - 1;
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

  _findFrozenTarget(origin = this.player) {
    return this.enemies.filter(e => !e.dead && e.hp > 0 && e.frozenT > EPS && distance(e, origin) <= this.rules.combo.range + EPS)
      .sort((a, b) => distance(a, origin) - distance(b, origin) || a.id - b.id)[0] || null;
  }

  _refreshCombo() {
    const target = this._findFrozenTarget();
    this.combo.targetId = target?.id ?? null; this.combo.targetX = target?.x ?? null; this.combo.targetY = target?.y ?? null;
    this.combo.route = this.route;
    const reason = this.phase !== 'play' ? (this.phase === 'choice' ? 'choice' : 'not-playing') : !this.route ? 'choose-first' :
      this.combo.casting > EPS ? 'casting' : this.combo.cooldown > EPS ? 'cooldown' : !target ? 'no-frozen-target' : '';
    this.combo.reason = reason; this.combo.canCast = !reason;
  }

  choose(route) {
    if (this.phase !== 'choice' || !['lightning', 'fire'].includes(route)) return false;
    this.route = route; this.phase = 'play'; this.choiceMadeAt = this.time;
    this._event('choiceMade', { route, x: this.player.x, y: this.player.y }, .7);
    this._refreshCombo(); return true;
  }

  requestCombo() {
    this._refreshCombo();
    if (!this.combo.canCast) { this.lastRejectReason = this.combo.reason; return false; }
    const target = this.enemies.find(e => e.id === this.combo.targetId), rule = this.rules.combo;
    const castId = ++this._castSerial;
    this._cast = { castId, route: this.route, targetId: target.id,
      targetX: target.x, targetY: target.y, remaining: rule.windup, released: false };
    this.combo.cooldown = rule.cooldown; this.combo.windup = rule.windup; this.combo.casting = rule.castDuration;
    this.player.lastComboAt = this.time; this.lastRejectReason = ''; this.stats.comboCasts++;
    const dx = target.x - this.player.x, dy = target.y - this.player.y, d = Math.hypot(dx, dy) || 1;
    this.player.dirX = dx / d; this.player.dirY = dy / d;
    this._event('comboWindup', { castId, route: this.route, x: this.player.x, y: this.player.y,
      targetId: target.id, targetX: target.x, targetY: target.y,
      releaseAt: this.time + rule.windup, castDuration: rule.castDuration }, rule.windup);
    this._refreshCombo(); return true;
  }

  _damageEnemy(e, amount, source, sourceId, origin, specialType = null, specialFields = {}) {
    if (!e || e.dead || e.hp <= 0) return { damage: 0, killed: false };
    const damage = Math.min(e.hp, Math.max(0, finite(amount)));
    if (damage <= 0) return { damage: 0, killed: false };
    const dx = e.x - origin.x, dy = e.y - origin.y, d = Math.hypot(dx, dy) || 1;
    e.hp = Math.max(0, rounded(e.hp - damage)); e.hurtT = .16;
    this.stats.actualDamage = rounded(this.stats.actualDamage + damage);
    if (e.elite) this.stats.eliteDamage = rounded(this.stats.eliteDamage + damage);
    const hit = { enemyId: e.id, enemyType: e.type, elite: e.elite, x: e.x, y: e.y,
      damage, hp: e.hp, source, sourceId, dirX: dx / d, dirY: dy / d };
    if (specialType) this._event(specialType, { ...hit, ...specialFields }, .38);
    this._event('enemyHurt', hit, .18);
    if (e.hp <= 0) {
      e.dead = true; this.stats.kills++;
      this._event('enemyDead', { ...hit, r: e.r, scale: e.scale }, .65);
      if (e.elite) {
        this.stats.eliteDefeated = true; this.elite.defeated = true; this.elite.defeatedAt = this.time;
        this._finish('won');
      }
    }
    return { damage, killed: e.dead };
  }

  _hurtPlayer(amount, origin, source, sourceId = null) {
    const p = this.player;
    if (this.phase !== 'play' || p.hp <= 0 || p.invulnT > EPS) return false;
    const damage = Math.min(p.hp, amount); p.hp = Math.max(0, rounded(p.hp - damage));
    p.invulnT = this.rules.player.iframe; p.hurtT = .25;
    this.stats.playerHits++; this.stats.playerDamage += damage;
    const dx = p.x - origin.x, dy = p.y - origin.y, d = Math.hypot(dx, dy) || 1;
    this._event('playerHurt', { x: p.x, y: p.y, damage, hp: p.hp, source, sourceId, dirX: dx / d, dirY: dy / d }, .32);
    if (p.hp <= 0) this._finish('lost');
    return true;
  }

  _finish(phase) {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.phase = phase; this.player.moving = false;
    this._pendingAuto = null; this._cast = null; this._chains.length = 0; this._steam.length = 0;
    this.combo.windup = this.combo.casting = 0;
    this.result = { phase, time: this.time, route: this.route, kills: this.stats.kills,
      hp: this.player.hp, eliteDefeated: this.elite.defeated, stats: { ...this.stats } };
    this._event(phase, { x: this.player.x, y: this.player.y, kills: this.stats.kills, hp: this.player.hp,
      route: this.route, eliteDefeated: this.elite.defeated }, .9);
    this.enemies = this.enemies.filter(e => !e.dead); this.projectiles.length = 0;
  }

  _beginAuto() {
    const rule = this.rules.auto, p = this.player;
    let targets = this.enemies.filter(e => !e.dead && e.hp > 0 && distance(e, p) <= rule.range)
      .sort((a, b) => distance(a, p) - distance(b, p) || a.id - b.id)
      .slice(0, this.route ? rule.combinedTargets : rule.initialTargets);
    // The third post-choice needle can reach the elite while the first two keep
    // nearby minions under pressure. It is an actual projectile, not fake art.
    const elite = this.enemies.find(e => e.elite && !e.dead && distance(e, p) <= rule.range);
    if (this.route && elite && !targets.includes(elite)) targets[targets.length - 1] = elite;
    if (!targets.length) { this._autoCooldown = .15; return; }
    this._pendingAuto = { remaining: rule.windup, targetIds: targets.map(e => e.id) };
    this.player.autoWindupT = rule.windup;
    this._event('autoWindup', { x: p.x, y: p.y, targetId: targets[0].id,
      targetX: targets[0].x, targetY: targets[0].y, targets: targets.length, releaseAt: this.time + rule.windup }, rule.windup);
  }

  _releaseAuto(auto) {
    const p = this.player, rule = this.rules.auto;
    for (const id of auto.targetIds) {
      const target = this.enemies.find(e => e.id === id && !e.dead);
      if (!target) continue;
      const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy) || 1;
      const shot = { id: ++this._id, kind: 'frost', x: p.x, y: p.y,
        fromX: p.x, fromY: p.y, targetId: target.id, r: rule.projectileRadius,
        dirX: dx / d, dirY: dy / d, speed: rule.speed, age: 0, life: 1.3 };
      this.projectiles.push(shot); this.stats.frostShots++;
      this._event('frostShot', { x: p.x, y: p.y, targetX: target.x, targetY: target.y,
        targetId: target.id, projectileId: shot.id, dirX: dx / d, dirY: dy / d }, .22);
    }
    this.player.lastShotAt = this.time; this._autoCooldown = rule.interval - rule.windup;
  }

  _updateProjectiles(dt) {
    for (const shot of this.projectiles) {
      if (shot.dead) continue; shot.age += dt;
      const target = this.enemies.find(e => e.id === shot.targetId && !e.dead);
      if (!target || shot.age >= shot.life) { shot.dead = true; continue; }
      const dx = target.x - shot.x, dy = target.y - shot.y, d = Math.hypot(dx, dy), travel = shot.speed * dt;
      if (d <= travel + target.r + shot.r) {
        shot.x = target.x; shot.y = target.y; shot.dead = true;
        const freezeT = target.elite ? this.rules.auto.eliteFrost : this.rules.auto.freeze;
        const hit = this._damageEnemy(target, this.rules.auto.damage, 'frost', shot.id,
          { x: shot.fromX, y: shot.fromY }, 'frostHit', { projectileId: shot.id,
            frozenT: target.hp > this.rules.auto.damage ? freezeT : 0 });
        if (hit.damage > 0) this.stats.frostHits++;
        if (!target.dead) {
          const fresh = target.frozenT <= EPS; target.frozenT = freezeT;
          if (fresh) { this.stats.freezes++; this._event('freeze', { enemyId: target.id,
            x: target.x, y: target.y, frozenT: freezeT, elite: target.elite }, .5); }
        }
      } else { shot.dirX = dx / d; shot.dirY = dy / d; shot.x += shot.dirX * travel; shot.y += shot.dirY * travel; }
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);
  }

  _releaseCombo(cast) {
    let target = this.enemies.find(e => e.id === cast.targetId && !e.dead && e.frozenT > EPS && distance(e, this.player) <= this.rules.combo.range);
    if (!target) target = this._findFrozenTarget();
    if (!target) {
      this.stats.comboFizzes++; this.combo.cooldown = Math.min(this.combo.cooldown, .35);
      this.lastRejectReason = 'target-lost';
      this._event('comboFizzle', { castId: cast.castId, route: cast.route,
        x: this.player.x, y: this.player.y, reason: 'target-lost' }, .3); return;
    }
    cast.targetId = target.id; cast.targetX = target.x; cast.targetY = target.y;
    const aimX = target.x - this.player.x, aimY = target.y - this.player.y, aimLength = Math.hypot(aimX, aimY) || 1;
    this.player.dirX = aimX / aimLength; this.player.dirY = aimY / aimLength;
    target.frozenT = 0; this.stats.consumedFreezes++; this.stats.comboReleases++;
    this._event('comboRelease', { castId: cast.castId, route: cast.route,
      x: this.player.x, y: this.player.y, targetId: target.id, targetX: target.x, targetY: target.y }, .35);
    if (cast.route === 'lightning') {
      this.stats.chainCasts++;
      const chain = { castId: cast.castId, targetId: target.id, index: 0,
        fromX: this.player.x, fromY: this.player.y, nextAt: this.time, visited: new Set(), done: false };
      this._chains.push(chain); this._chainHit(chain);
    } else {
      this.stats.steamCasts++;
      const explosion = { castId: cast.castId, x: target.x, y: target.y,
        targetId: target.id, dueAt: this.time + this.rules.combo.steamDelay, done: false };
      this._steam.push(explosion);
      this._event('steamBulge', { castId: cast.castId, route: 'fire', x: explosion.x, y: explosion.y,
        enemyId: target.id, r: this.rules.combo.steamRadius,
        burstAt: this.time + this.rules.combo.steamDelay }, this.rules.combo.steamDelay);
    }
  }

  _chainHit(chain) {
    if (chain.done || this.phase !== 'play') return;
    let target = this.enemies.find(e => e.id === chain.targetId && !e.dead && !chain.visited.has(e.id));
    // Targets may walk during the cadence. Each actual hop still obeys range.
    if (chain.index > 0 && (!target || Math.hypot(target.x - chain.fromX, target.y - chain.fromY) > this.rules.combo.chainRange + EPS)) {
      target = this.enemies.filter(e => !e.dead && !chain.visited.has(e.id) &&
        Math.hypot(e.x - chain.fromX, e.y - chain.fromY) <= this.rules.combo.chainRange + EPS)
        .sort((a, b) => Math.hypot(a.x - chain.fromX, a.y - chain.fromY) - Math.hypot(b.x - chain.fromX, b.y - chain.fromY) || a.id - b.id)[0];
    }
    if (!target) { chain.done = true; return; }
    const x = target.x, y = target.y; chain.visited.add(target.id);
    this._damageEnemy(target, this.rules.combo.chainDamage, 'chain', chain.castId,
      { x: chain.fromX, y: chain.fromY }, 'chainHit', {
        castId: chain.castId, index: chain.index, fromX: chain.fromX, fromY: chain.fromY });
    this.stats.chainHits++;
    chain.fromX = x; chain.fromY = y; chain.index++;
    if (chain.index >= this.rules.combo.chainTargets || this.phase !== 'play') { chain.done = true; return; }
    const next = this.enemies.filter(e => !e.dead && !chain.visited.has(e.id) &&
      Math.hypot(e.x - x, e.y - y) <= this.rules.combo.chainRange + EPS)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y) || a.id - b.id)[0];
    if (!next) { chain.done = true; return; }
    chain.targetId = next.id; chain.nextAt = this.time + this.rules.combo.chainCadence;
  }

  _burstSteam(explosion) {
    if (explosion.done) return; explosion.done = true;
    const rule = this.rules.combo;
    const hits = this.enemies.filter(e => !e.dead && distance(e, explosion) <= rule.steamRadius + e.r + EPS);
    this.stats.steamBursts++;
    this._event('steamBurst', { castId: explosion.castId, route: 'fire', x: explosion.x, y: explosion.y,
      r: rule.steamRadius, damage: rule.steamDamage, hitIds: hits.map(e => e.id) }, .65);
    for (const e of hits) {
      const hit = this._damageEnemy(e, rule.steamDamage, 'steam', explosion.castId, explosion);
      if (hit.damage > 0) this.stats.steamHits++;
      if (!e.dead) {
        const dx = e.x - explosion.x, dy = e.y - explosion.y, d = Math.hypot(dx, dy);
        const ux = d > EPS ? dx / d : .7, uy = d > EPS ? dy / d : -.714142842854285;
        this._move(e, ux * rule.steamPush * (e.elite ? .22 : 1), uy * rule.steamPush * (e.elite ? .22 : 1));
      }
    }
  }

  _updateEnemies(dt) {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.hurtT = Math.max(0, e.hurtT - dt); e.spawnT = Math.max(0, e.spawnT - dt);
      e.frozenT = Math.max(0, e.frozenT - dt);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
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
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d >= min || d <= EPS) continue;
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

  _tick(dt, input) {
    this.elapsedVisualTime += dt;
    for (const e of this.events) e.age += dt;
    this.events = this.events.filter(e => e.age <= this.rules.eventRetention);
    if (this.phase !== 'play') { this.player.moving = false; return; }
    // Stop exactly at the first route card, independent of render frame size.
    const activeDt = !this.choiceOffered && this.time < this.rules.choiceAt ? Math.min(dt, this.rules.choiceAt - this.time) : dt;
    if (activeDt <= EPS) { this._offerChoice(); return; }
    this.time += activeDt;
    const p = this.player;
    p.invulnT = Math.max(0, p.invulnT - activeDt); p.hurtT = Math.max(0, p.hurtT - activeDt);
    this.combo.cooldown = Math.max(0, this.combo.cooldown - activeDt);
    this.combo.casting = Math.max(0, this.combo.casting - activeDt);
    let ix = finite(input?.x), iy = finite(input?.y), len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; len = 1; }
    const moved = this._move(p, ix * p.speed * activeDt, iy * p.speed * activeDt);
    p.moving = moved > 1e-6;
    if (len > .03 && this.combo.casting <= EPS) { p.dirX = ix / len; p.dirY = iy / len; }
    if (this._cast && this.combo.casting > 0) {
      const target = this.enemies.find(e => e.id === this._cast.targetId && !e.dead);
      const tx = target?.x ?? this._cast.targetX, ty = target?.y ?? this._cast.targetY;
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
      p.dirX = dx / d; p.dirY = dy / d;
    }
    this._spawnClock -= activeDt;
    if (this._spawnClock <= 0) {
      this._spawnMob();
      const k = Math.min(1, this.time / 40);
      this._spawnClock += this.rules.mobs.initialInterval + (this.rules.mobs.finalInterval - this.rules.mobs.initialInterval) * k;
    }
    if (!this.elite.spawned && this.time + EPS >= this.rules.elite.at) this._spawnElite();
    this._updateEnemies(activeDt);
    if (this.phase !== 'play') { this._refreshCombo(); this._syncResult(); return; }
    this._autoCooldown -= activeDt;
    if (this._pendingAuto) {
      this._pendingAuto.remaining -= activeDt; p.autoWindupT = Math.max(0, this._pendingAuto.remaining);
      if (this._pendingAuto.remaining <= EPS) { const pending = this._pendingAuto; this._pendingAuto = null; this._releaseAuto(pending); }
    } else if (this._autoCooldown <= 0) this._beginAuto();
    this._updateProjectiles(activeDt);
    if (this.phase !== 'play') { this._refreshCombo(); this._syncResult(); return; }
    if (this._cast && !this._cast.released) {
      this._cast.remaining -= activeDt; this.combo.windup = Math.max(0, this._cast.remaining);
      if (this._cast.remaining <= EPS) { this._cast.released = true; this._releaseCombo(this._cast); }
    }
    if (this._cast && this.combo.casting <= EPS) this._cast = null;
    for (const chain of this._chains) {
      if (chain.done) continue;
      if (this.time + EPS >= chain.nextAt) this._chainHit(chain);
    }
    this._chains = this._chains.filter(c => !c.done);
    for (const explosion of this._steam) { if (this.time + EPS >= explosion.dueAt) this._burstSteam(explosion); }
    this._steam = this._steam.filter(e => !e.done);
    this.enemies = this.enemies.filter(e => !e.dead);
    this._refreshCombo();
    this._syncResult();
    if (!this.choiceOffered && this.time + EPS >= this.rules.choiceAt && this.phase === 'play') this._offerChoice();
  }

  _syncResult() {
    if (!this.result) return;
    this.result.kills = this.stats.kills; this.result.hp = this.player.hp;
    this.result.stats = { ...this.stats };
    const outcome = this.events.find(e => e.type === this.result.phase);
    if (outcome) { outcome.kills = this.stats.kills; outcome.hp = this.player.hp; }
  }

  _offerChoice() {
    if (this.choiceOffered || this.phase !== 'play') return;
    this.time = this.rules.choiceAt; this.choiceOffered = true; this.phase = 'choice'; this.player.moving = false;
    this._event('choice', { x: this.player.x, y: this.player.y, routes: ['lightning', 'fire'] }, .8);
    this._refreshCombo();
  }

  step(dt, input = { x: 0, y: 0 }) {
    let remaining = clamp(finite(dt), 0, this.rules.maxInputDt);
    while (remaining > EPS) { const used = Math.min(remaining, this.rules.maxStep); this._tick(used, input); remaining -= used; }
  }

  snapshot() {
    return { version: this.rules.version, seed: this.seed, time: this.time,
      elapsedVisualTime: this.elapsedVisualTime, phase: this.phase, route: this.route,
      choiceOffered: this.choiceOffered, choiceMadeAt: this.choiceMadeAt,
      bounds: { ...this.bounds }, obstacles: this.obstacles.map(o => ({ ...o })),
      rules: { ...this.rules, bounds: { ...this.rules.bounds }, player: { ...this.rules.player },
        auto: { ...this.rules.auto }, combo: { ...this.rules.combo }, mobs: { ...this.rules.mobs }, elite: { ...this.rules.elite } }, player: { ...this.player }, enemies: this.enemies.map(e => ({ ...e })),
      projectiles: this.projectiles.map(p => ({ ...p })), events: this.events.map(copyEvent),
      combo: { ...this.combo }, lastRejectReason: this.lastRejectReason,
      stats: { ...this.stats }, elite: { ...this.elite },
      result: this.result ? { ...this.result, stats: { ...this.result.stats } } : null };
  }
}
