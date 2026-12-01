import { weaponById, normalizeWeaponId, maxQuickRanks, MIN_ATTACK_INTERVAL } from './weapon-data.js?v=f2-9';
import { armorById, normalizeArmorId, POTION } from './gear-data.js?v=f3-1';
import { levelById, normalizeLevelId } from './level-data.js?v=f3-2';
import { RAVINE_SPAWN, RAVINE_GUARDIAN, terrainLegal, projectToLand, routeDirection, ravineLineLegal } from './ravine-map.js?v=f3-1';

// Original, dependency-free forest sample simulation. All x/y positions are
// ground/foot coordinates. Call step with real elapsed seconds; menus pause it.
const WORLD = 1536, PLAYER_R = 15, ATTACK_HIT = .22, ATTACK_END = .56;
const MELEE_STAGGER = .14, MELEE_KNOCK_TIME = .05, HIT_REACTION = .16;
const UPGRADE_IDS = ['power', 'quick', 'guard', 'renew', 'vitality', 'flow'];
export const RELICS = Object.freeze([
  Object.freeze({ id: 'wind', title: '回风剑穗', category: 'relic', kind: 'sword', description: '每第三次有效普攻，本剑伤害加2；空挥不计数' }),
  Object.freeze({ id: 'frost', title: '霜息玉', category: 'relic', kind: 'frost', description: '普攻命中使清霜破当前冷却减少0.45秒；每剑一次' }),
  Object.freeze({ id: 'wood', title: '青木护符', category: 'relic', kind: 'shield', description: '立得12点护盾，此后每10秒补满至12点；不叠加' })
]);
const GUARDIAN_TRIAL_PRESET = Object.freeze(['power', 'power', 'quick', 'guard', 'vitality', 'flow']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const ENEMY = {
  seed: { name: '苔芽', hp: 2, r: 13, speed: 61, damage: 10, xp: 2 },
  moth: { name: '月蛾', hp: 2, r: 11, speed: 94, damage: 8, xp: 3 },
  shroom: { name: '伞灵', hp: 4, r: 18, speed: 44, damage: 14, xp: 4 },
  reed: { name: '苇灯妖', hp: 5, r: 16, speed: 56, damage: 11, xp: 5 },
  stag: { name: '古木灵鹿', hp: 130, r: 32, speed: 69, damage: 23, xp: 0 }
};


// Five authored beats share the same traversable forest. Timers open encounters,
// but victory still requires defeating the guardian; no timer grants a free win.
export const LEVEL_RULES = levelById('forest-1').rules;

export class ForestRun {
  constructor(options = {}) {
    this.seed = ((typeof options === 'number' ? options : options.seed) ?? 0xF01736) >>> 0;
    this.mode = options.mode === 'guardian-trial' ? 'guardian-trial' : 'story';
    const levelId = normalizeLevelId(options.levelId);
    Object.defineProperty(this, 'levelId', { value: levelId, enumerable: true });
    Object.defineProperty(this, 'levelDefinition', { value: levelById(levelId), enumerable: true });
    Object.defineProperty(this, 'rules', { value: this.levelDefinition.rules, enumerable: true });
    Object.defineProperty(this, 'stages', { value: this.levelDefinition.stages, enumerable: true });
    Object.defineProperty(this, 'practice', { value: options.preview === true || (levelId === 'ravine-2' && this.mode === 'guardian-trial'), enumerable: true });
    this.trialRelicChoice = this.mode === 'guardian-trial' && options.trialRelicChoice === true;
    // Equipment is chosen when constructing the next run, never mid-combat.
    // Catalogue values are authoritative; caller-supplied weapon stats/loot are ignored.
    const weaponId = normalizeWeaponId(options.weaponId);
    Object.defineProperty(this, 'weaponId', { value: weaponId, enumerable: true });
    Object.defineProperty(this, 'weapon', { value: weaponById(weaponId), enumerable: true });
    const armorId = normalizeArmorId(options.armorId);
    Object.defineProperty(this, 'armorId', { value: armorId, enumerable: true });
    Object.defineProperty(this, 'armor', { value: armorById(armorId), enumerable: true });
    this.width = this.height = WORLD;
    this.obstacles = [];
    this.restart();
  }

  _random() {
    let t = this._rng = (this._rng + 0x6D2B79F5) >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }

  restart(seed) {
    if (Number.isFinite(seed)) this.seed = seed >>> 0;
    this._rng = this.seed; this._id = 0; this._attackSerial = 0; this.time = 0; this.kills = 0;
    this.phase = 'play'; this.bossSpawned = false; this.chestSpawned = false;
    this.eliteSpawned = false; this.eliteDefeated = false; this._stageIndex = 0;
    this.encounters = { eliteSpawnedAt: null, eliteDefeatedAt: null, guardianSpawnedAt: null, guardianDefeatedAt: null };
    this.stageHistory = [{ id: this.stages[0].id, time: 0 }];
    this.chestOpened = false; this.levelChoices = []; this.upgradeTitle = '';
    this.trialPreset = []; this.loot = [];
    this.consumables = { potionCount: POTION.startingCount, potionMax: POTION.capacity,
      potionHeal: POTION.heal, potionCooldown: 0, potionCooldownMax: this.armor.potionCooldown ?? POTION.cooldown,
      potionsUsed: 0, potionsPickedUp: 0, potionHealing: 0 };
    this._ordinaryPotionKills = 0; this._projectileAttackHits = new Set();
    this._upgradeCounts = Object.fromEntries(UPGRADE_IDS.map(id => [id, 0]));
    this.relic = null; this._pendingUpgrades = [];
    this.relicState = { effectiveMelee: 0, windStrikes: 0, windProcs: 0,
      frostProcs: 0, frostSecondsSaved: 0, shieldRefreshes: 0, shieldAbsorbed: 0,
      shield: 0, shieldCooldown: 0 };
    this.upgradeSource = null; this.result = null; this._spawnIn = 1.7;
    this.stats = { weaponDamage: this.weapon.damage, baseInterval: this.weapon.interval,
      damage: this.weapon.damage, interval: this.weapon.interval, range: 106, pulseDamage: 3,
      pulseRadius: 188, pulseInterval: 8, gearArmor: this.armor.armor, guardArmor: 0,
      armor: this.armor.armor, regen: 0, magnet: 124 };
    this.player = { x: 768, y: 940, r: PLAYER_R, hp: 100, maxHp: 100,
      level: 1, xp: 0, nextXp: 8, dirX: 0, dirY: -1, moving: false,
      attackT: -1, attackPhase: 'idle', attackDirX: 0, attackDirY: -1, attackId: 0,
      attackCooldown: .25, pulseT: 0, pulseCooldown: 0, invuln: 1.3,
      hurtT: 0, speed: 188, walkT: 0 };
    this.enemies = []; this.projectiles = []; this.drops = [];
    this.effects = []; this.numbers = [];
    this.notice = { text: '左侧拖动走位，靠近敌人自动出剑', t: 0, duration: 6 };
    if (this.levelId === 'ravine-2') { this.player.x = RAVINE_SPAWN.x; this.player.y = RAVINE_SPAWN.y; }
    this._pushOut(this.player);
    if (this.mode === 'guardian-trial') { this._setupGuardianTrial(); if (this.trialRelicChoice) this._openUpgrade('relic-trial'); }
    this._placeStartingPotion();
    if (this.levelId === 'ravine-2' && this.mode === 'story') this._spawn('reed',{position:{x:935,y:1005}});
    return this._ui();
  }

  _setupGuardianTrial() {
    // An explicit product mode, not a simulated completion of the first level.
    // The six visible choices use exactly the same modifier path as level-up.
    this.trialPreset = [...GUARDIAN_TRIAL_PRESET];
    for (const id of this.trialPreset) {
      this._applyChoice(id); this.player.level++;
      this.player.nextXp = Math.ceil(this.player.nextXp * 1.35 + 3);
    }
    this.player.x = 800; this.player.y = 1120;
    this._pushOut(this.player);
    const position = this._trialPositions();
    this.player.x = position.player.x; this.player.y = position.player.y;
    this._spawn('stag', { position: position.guardian });
    this.bossSpawned = true; this.encounters.guardianSpawnedAt = 0;
    this._stageIndex = 4; this.stageHistory = [{ id: 'guardian', time: 0 }];
    // Initial healing has already been applied; no phantom pickups or rewards.
    this.effects = []; this.numbers = [];
    this.notice = { text: this.levelId === 'ravine-2' ? '山涧演练 · 不计通关奖励 · 侧避重臂，露核反击' : '首领试炼 · 固定六次修行 · 横移躲冲锋，收势时出剑', t: 0, duration: 5 };
    if (this.levelId === 'ravine-2') this._spawn('reed', { position: { x: RAVINE_GUARDIAN.x - 25, y: RAVINE_GUARDIAN.y + 155 } });
  }

  _trialPositions() {
    if (this.levelId === 'ravine-2') {
      const player = { ...RAVINE_SPAWN, r: PLAYER_R }, guardian = { ...RAVINE_GUARDIAN, r: this.rules.guardian.r };
      this._pushOut(player); this._pushOut(guardian); return { player, guardian };
    }
    const candidates = [{ x: 800, y: 1120 }];
    for (let ring = 1; ring <= 9; ring++) for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      candidates.push({ x: 800 + Math.cos(angle) * ring * 45, y: 1120 + Math.sin(angle) * ring * 45 });
    }
    for (const p of candidates) {
      if (!this._legal(p.x, p.y, this.player.r)) continue;
      for (const [dx, dy] of [[30, -140], [0, -180], [180, 0], [-180, 0], [0, 180]]) {
        const guardian = { x: p.x + dx, y: p.y + dy };
        if (this._legal(guardian.x, guardian.y, ENEMY.stag.r)) return { player: p, guardian };
      }
    }
    // The authored forest always has a legal pair; this fallback also respects
    // collision if a caller supplies an unusually crowded custom obstacle list.
    const player = { x: 800, y: 1120, r: this.player.r };
    const guardian = { x: 830, y: 980, r: ENEMY.stag.r };
    this._pushOut(player); this._pushOut(guardian);
    return { player, guardian };
  }

  get level() { return this.player.level; }

  _chapterIndex() {
    if (this.bossSpawned) return 4;
    if (this.eliteDefeated) return 3;
    if (this.time >= this.rules.eliteAt) return 2;
    return this.time >= 30 ? 1 : 0;
  }

  get chapter() {
    const index = this._chapterIndex(), stage = this.stages[index];
    const major = this.enemies.find(e => !e.dead && (index === 2 ? e.elite : e.type === 'stag'));
    const start = index === 0 ? 0 : index === 1 ? 30 : this.encounters.eliteDefeatedAt ?? 90;
    const end = index === 0 ? 30 : index === 1 ? this.rules.eliteAt : this.rules.guardianAt;
    const progress = index === 2 || index === 4 ? major ? 1 - major.hp / major.maxHp : this.phase === 'won' ? 1 : 0
      : (this.time - start) / Math.max(1, end - start);
    return { id: this.rules.id, title: this.mode === 'guardian-trial' ? this.levelId === 'ravine-2' ? '山涧演练' : '首领试炼' : this.rules.title, stageId: stage.id, stageTitle: stage.title,
      stageIndex: index, totalStages: this.stages.length, stageProgress: clamp(progress, 0, 1),
      objective: index === 3 && !this.chestOpened ? '拾取精英宝箱 · 备战' + this.rules.guardian.name : stage.objective,
      eliteSpawned: this.eliteSpawned, eliteDefeated: this.eliteDefeated, bossSpawned: this.bossSpawned,
      elapsed: this.time, targetDuration: this.rules.targetDuration };
  }

  _updateChapter() {
    const index = this._chapterIndex();
    if (index === this._stageIndex) return;
    this._stageIndex = index;
    this.stageHistory.push({ id: this.stages[index].id, time: this.time });
    if (this.stageHistory.length > this.stages.length) this.stageHistory.shift();
    this.notice = { text: this.stages[index].title + ' · ' + this.stages[index].objective, t: 0, duration: 4 };
  }

  setObstacles(obstacles = []) {
    this.obstacles = obstacles.filter(o => o && Number.isFinite(o.x) &&
      Number.isFinite(o.y) && Number.isFinite(o.r) && o.r > 0)
      .map(o => ({ x: o.x, y: o.y, r: o.r }));
    this._pushOut(this.player);
    for (const e of this.enemies) this._pushOut(e);
    for (const d of this.drops) this._pushOut(d);
    if (this.mode === 'guardian-trial' && this.time === 0) {
      const position = this._trialPositions(), guardian = this.enemies.find(e => e.type === 'stag');
      this.player.x = position.player.x; this.player.y = position.player.y;
      if (guardian) { guardian.x = position.guardian.x; guardian.y = position.guardian.y; }
    }
    if (this.time === 0) this._placeStartingPotion();
  }

  _placeStartingPotion() {
    // Keep the authored supply near the actual obstacle-adjusted spawn. This
    // does not use RNG or add duplicate supplies when setObstacles runs at boot.
    const existing = this.drops.find(d => d.type === 'potion' && d.source === 'starting-supply');
    if (existing?.collected || this.consumables.potionsPickedUp > 0) return;
    const p = this.player, r = 9;
    for (const distance of [62, 88, 116, 152]) for (const [dx, dy] of [[-1, .2], [1, .2], [0, 1], [0, -1], [-1, -1], [1, -1]]) {
      const length = Math.hypot(dx, dy), x = p.x + dx / length * distance, y = p.y + dy / length * distance;
      if (!this._legal(x, y, r)) continue;
      if (existing) { existing.x = x; existing.y = y; }
      else this._dropPotion(x, y, 'starting-supply');
      return;
    }
    // A custom very crowded map may not have a nearby supply location. Avoid
    // putting a bottle inside a solid object or directly under the player.
    if (existing) this.drops.splice(this.drops.indexOf(existing), 1);
  }

  _legal(x, y, r) {
    if (x < r + 8 || y < r + 8 || x > WORLD - r - 8 || y > WORLD - r - 8) return false;
    if (this.levelId === 'ravine-2' && !terrainLegal(x, y, r)) return false;
    return !this.obstacles.some(o => (x - o.x) ** 2 + (y - o.y) ** 2 < (r + o.r) ** 2);
  }

  _pushOut(a) {
    const r = a.r || 5;
    for (let pass = 0; pass < 8; pass++) {
      a.x = clamp(a.x, r + 8, WORLD - r - 8);
      a.y = clamp(a.y, r + 8, WORLD - r - 8);
      let pushed = false;
      this.obstacles.forEach((o, i) => {
        const dx = a.x - o.x, dy = a.y - o.y, d = Math.hypot(dx, dy), min = r + o.r;
        if (d < min) {
          const angle = (i + 1) * 2.399963;
          a.x = o.x + (d > .0001 ? dx / d : Math.cos(angle)) * (min + .01);
          a.y = o.y + (d > .0001 ? dy / d : Math.sin(angle)) * (min + .01);
          pushed = true;
        }
      });
      if (!pushed) break;
    }
    a.x = clamp(a.x, r + 8, WORLD - r - 8);
    a.y = clamp(a.y, r + 8, WORLD - r - 8);
    if (this.levelId === 'ravine-2' && !terrainLegal(a.x, a.y, r)) { const q = projectToLand(a.x, a.y, r); a.x = q.x; a.y = q.y; }
    if (this.levelId === 'ravine-2' && !this._legal(a.x,a.y,r)) {
      for (let reach=4;reach<=100;reach+=4) for(let i=0;i<16;i++){const angle=i*Math.PI/8,x=a.x+Math.cos(angle)*reach,y=a.y+Math.sin(angle)*reach;if(this._legal(x,y,r)){a.x=x;a.y=y;return;}}
    }
  }

  _move(a, dx, dy) {
    const r = a.r || 5;
    const can=(x,y)=>this._legal(x,y,r)&&(this.levelId!=='ravine-2'||ravineLineLegal(a,{x,y},r));
    if (can(a.x + dx, a.y + dy)) { a.x += dx; a.y += dy; return; }
    if (can(a.x + dx, a.y)) a.x += dx;
    if (can(a.x, a.y + dy)) a.y += dy;
  }

  _effect(type, x, y, r, duration, extra = {}) {
    const effect = { id: ++this._id, type, x, y, r, t: 0, duration, ...extra };
    this.effects.push(effect);
    if (this.effects.length > 110) this.effects.shift();
    return effect;
  }

  _number(x, y, text, color = '#fff0c9') {
    this.numbers.push({ id: ++this._id, x, y, text: String(text), color, t: 0, duration: .72 });
    if (this.numbers.length > 60) this.numbers.shift();
  }

  _nearest() {
    let target = null, distance = Infinity;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      if (d < distance) { target = e; distance = d; }
    }
    return { target, distance };
  }

  attack() {
    const p = this.player;
    if (this.phase !== 'play' || p.attackT >= 0 || p.attackCooldown > .00001) return false;
    const { target } = this._nearest();
    let dx = target ? target.x - p.x : p.dirX, dy = target ? target.y - p.y : p.dirY;
    const n = Math.hypot(dx, dy) || 1;
    dx /= n; dy /= n;
    if (Math.abs(dx) + Math.abs(dy) < .01) dy = -1;
    p.dirX = p.attackDirX = dx; p.dirY = p.attackDirY = dy;
    p.attackT = 0; p.attackPhase = 'windup'; p.attackCooldown = this.stats.interval;
    // Independent from effect/spawn IDs and the deterministic enemy RNG.
    p.attackId = ++this._attackSerial;
    this._meleeHit = false;
    this._effect('slash', p.x, p.y, this.stats.range, ATTACK_END,
      { dirX: dx, dirY: dy, angle: Math.atan2(dy, dx), followPlayer: true, attackId: p.attackId });
    return true;
  }

  _hitMelee() {
    const p = this.player;
    const targets = this.enemies.filter(e => {
      if (e.dead) return false;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      return d <= this.stats.range + e.r && (d <= e.r + p.r ||
        (dx * p.attackDirX + dy * p.attackDirY) / d >= Math.cos(.98));
    });
    if (!targets.length) return;
    const r = this.relicState; r.effectiveMelee++;
    let bonus = 0;
    if (this.relic?.id === 'wind') {
      r.windStrikes++;
      if (r.windStrikes === 3) {
        r.windStrikes = 0; r.windProcs++; bonus = 2;
        this._effect('relic-wind', p.x, p.y, this.stats.range, .35,
          { attackId: p.attackId, bonus, dirX: p.attackDirX, dirY: p.attackDirY });
      }
    }
    if (this.relic?.id === 'frost' && p.pulseCooldown > 0) {
      const amount = Math.min(.45, p.pulseCooldown);
      p.pulseCooldown -= amount; r.frostProcs++; r.frostSecondsSaved += amount;
      this._effect('relic-frost', p.x, p.y, 28, .4,
        { attackId: p.attackId, amount, dirX: p.attackDirX, dirY: p.attackDirY });
    }
    // One simulation hit per eligible target: no second reward/damage callback.
    for (const e of targets) {
      this._damageEnemy(e, this.stats.damage + bonus, p.attackDirX, p.attackDirY, 'melee', p.attackId);
      if (this.phase !== 'play') break;
    }
  }

  pulse() {
    const p = this.player;
    if (this.phase !== 'play' || p.pulseCooldown > .00001) return false;
    p.pulseCooldown = this.stats.pulseInterval; p.pulseT = .55;
    const cast = this._effect('pulse', p.x, p.y, this.stats.pulseRadius, 1.35);
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d <= this.stats.pulseRadius + e.r) this._damageEnemy(e, this.stats.pulseDamage, dx / (d || 1), dy / (d || 1), 'pulse', cast.id);
      if (this.phase !== 'play') break;
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    return true;
  }

  _drop(type, x, y, amount) {
    const d = { id: ++this._id, type, x, y, r: type === 'chest' ? 13 : type === 'health' ? 9 : 6,
      amount, value: amount, t: 0, bob: this._random() * Math.PI * 2 };
    this._pushOut(d); this.drops.push(d);
    // XP is merged instead of silently discarded when the field is crowded.
    if (this.drops.length > 100) {
      const xp = this.drops.filter(q => q.type === 'xp');
      if (xp.length > 1) { xp[1].amount += xp[0].amount; xp[1].value = xp[1].amount;
        this.drops.splice(this.drops.indexOf(xp[0]), 1); }
    }
  }

  _dropPotion(x, y, source = 'ordinary-kills') {
    // Unlike XP/health, bottled medicine stays where it fell until approached.
    // Its deterministic bob must not shift enemy/upgrade RNG sequences.
    const d = { id: ++this._id, type: 'potion', itemId: POTION.id, source,
      x, y, r: 9, amount: 1, value: 1, t: 0,
      bob: ((this.seed ^ this._id) >>> 0) % 6283 / 1000 };
    this._pushOut(d);
    if (!this._legal(d.x, d.y, d.r)) return false;
    this.drops.push(d); return true;
  }

  usePotion() {
    const p = this.player, c = this.consumables;
    if (this.phase !== 'play' || p.hp <= 0 || p.hp >= p.maxHp ||
        c.potionCount <= 0 || c.potionCooldown > 1e-9) return false;
    const healed = Math.min(POTION.heal, p.maxHp - p.hp);
    if (!(healed > 0)) return false;
    p.hp += healed; c.potionCount--; c.potionCooldown = c.potionCooldownMax;
    c.potionsUsed++; c.potionHealing += healed;
    this._number(p.x, p.y - 28, '+' + Math.round(healed), '#a9ecc3');
    this._effect('potion-use', p.x, p.y, 26, .7,
      { itemId: POTION.id, healed, count: c.potionCount,
        cooldown: c.potionCooldown, followPlayer: true });
    return true;
  }

  _damageEnemy(e, damage, dx = 0, dy = 0, source = 'melee', sourceId = null) {
    if (e.dead) return;
    const length = Math.hypot(dx, dy) || 1, ux = dx / length, uy = dy / length;
    let ogreHit = null;
    if (e.variant === 'ravine-ogre') {
      const rule = this.rules.guardian, baseDamage = damage;
      // Only the committed latter portion of a raised heavy arm is breakable.
      // A real in-range pulse cancels that exact pending strike before it fires.
      if (source === 'pulse' && e.mode === 'windup' && e.attackKind === 'stone-slam' &&
          e.attackT + 1e-9 >= e.windupDuration * rule.frostBreakThreshold) {
        this.effects = this.effects.filter(f => f.type !== 'ogre-warning' ||
          f.enemyId !== e.id || f.attackSerial !== e.attackSerial);
        e.frostBreaks++; e.recoverDuration = rule.slamRecover;
        this._guardianRecover(e); this._openOgreCore(e, rule.slamRecover, 'frost-interrupt');
      }
      const exposed = e.weakpointOpen && e.weakpointRemaining > 1e-9;
      const multiplier = exposed ? rule.exposedMultiplier : rule.armoredMultiplier;
      damage = Math.max(.1, Math.round(baseDamage * multiplier * 10) / 10);
      const taken = Math.min(e.hp, damage); e.damageTaken = Math.round((e.damageTaken + taken) * 10) / 10;
      if (exposed) { e.weakpointHits++; e.weakpointDamage = Math.round((e.weakpointDamage + taken) * 10) / 10; }
      else { e.armoredHits++; e.armorMitigated = Math.round((e.armorMitigated + baseDamage - damage) * 10) / 10; }
      ogreHit = { baseDamage, damageMultiplier:multiplier, weakpoint:exposed, armorState:e.armorState };
    }
    e.hp = e.variant === 'ravine-ogre' ? Math.max(0, Math.round((e.hp - damage) * 10) / 10) : Math.max(0, e.hp - damage);
    e.hurtT = HIT_REACTION;
    e.hurtAge = 0; e.hurtDuration = HIT_REACTION; e.hurtSource = source;
    e.hurtDX = ux; e.hurtDY = uy;
    const hit = { source, enemyId: e.id, attackId: source === 'melee' ? sourceId : null,
      castId: source === 'pulse' ? sourceId : null, hitAt: this.time, damage,
      dirX: ux, dirY: uy, dx: ux, dy: uy, ...(ogreHit || {}) };
    this._number(e.x, e.y - 22, damage);
    this._effect('impact', e.x, e.y, e.r + 8, .2, { enemyType: e.type, variant:e.variant||null, levelId:this.levelId, ...hit });
    if (e.type !== 'stag' && !e.elite) {
      if (source === 'melee') {
        e.staggerT = MELEE_STAGGER;
        e.knockT = MELEE_KNOCK_TIME; e.knockDX = ux * 15; e.knockDY = uy * 15;
      } else this._move(e, dx * 15, dy * 15);
    }
    if (e.hp > 0) return;
    e.dead = true; this.kills++;
    this.effects = this.effects.filter(fx => fx.enemyId !== e.id ||
      (fx.type !== 'warning' && !fx.type.startsWith('guardian-') && fx.type!=='reed-warning' && fx.type!=='ravine-warning' && fx.type!=='ogre-warning'));
    if (e.type === 'stag') { e.mode = 'defeated'; e.moving = false; }
    this._effect('death', e.x, e.y, e.r * 1.6, .45,
      { enemyType: e.type, variant:e.variant||null, levelId:this.levelId, elite: e.elite, scale: e.scale,
        facingX: e.dirX || 0, facingY: e.dirY ?? 1, wasMoving: e.moving === true, ...hit });
    if (e.type === 'stag') { this._awardWeaponLoot(e, 'guardian'); this.encounters.guardianDefeatedAt = this.time; this._finish('won'); return; }
    if (e.elite) {
      this._awardWeaponLoot(e, 'elite');
      this.eliteDefeated = true; this.encounters.eliteDefeatedAt = this.time;
      this._spawnIn = Math.max(this._spawnIn, 6);
      this.chestSpawned = true; this._drop('chest', e.x + 30, e.y + 16, 1);
      this._drop('xp', e.x, e.y, this.rules.elite.xp); this._heal(24);
      this._effect('chest', e.x, e.y, 64, .7, { elite: true });
      this._updateChapter();
      this.notice = { text: this.rules.elite.name + '已破 · 宝箱与灵光落在身旁', t: 0, duration: 4 };
      return;
    }
    this._drop('xp', e.x, e.y, e.xp ?? ENEMY[e.type].xp);
    const healthChance = this.player.hp < this.player.maxHp * .6 ? .23 : .08;
    if (this._random() < healthChance) this._drop('health', e.x + 13, e.y + 5, 18);
    this._ordinaryPotionKills++;
    if (this._ordinaryPotionKills % POTION.ordinaryKillsPerDrop === 0)
      this._dropPotion(e.x - 13, e.y + 7, 'ordinary-kills');
  }

  _awardWeaponLoot(enemy, source) {
    // One of each authored equipment reward per run. The guardian is a fallback
    // for trials or a run without an elite reward; the relic chest stays separate.
    if (!enemy?.dead || enemy.hp !== 0 || !this.enemies.includes(enemy) ||
        (source !== 'elite' && source !== 'guardian') ||
        (source === 'elite' && !enemy.elite) ||
        (source === 'guardian' && enemy.type !== 'stag')) return false;
    if (this.practice) return false;
    let awarded = false;
    const rewards = [['xuantie','weapon'],['bamboo','armor']];
    if (this.levelId === 'ravine-2' && this.mode === 'story' && source === 'guardian') rewards.push(['flowcoat','armor']);
    for (const [id, category] of rewards) {
      if (this.loot.some(item => item.id === id)) continue;
      const item = { id, itemId: id, category, levelId:this.levelId, practice:this.practice,
        dropId: `${this.levelId==='forest-1'?'':this.levelId+':'}${this.mode}:${this.seed}:${source}:${enemy.id}:${id}`,
        source, mode: this.mode, enemyId: enemy.id, obtainedAt: this.time };
      this.loot.push(item);
      this._effect('weapon-loot', enemy.x + (category === 'armor' ? 20 : -20), enemy.y, enemy.r + 12, .95,
        { itemId: id, category, ...(category === 'armor' ? { armorId: id } : { weaponId: id }),
          dropId: item.dropId, source, mode: this.mode, enemyId: enemy.id });
      awarded = true;
    }
    return awarded;
  }

  _lootSnapshot() { return this.loot.map(item => ({ ...item })); }

  _damagePlayer(amount, fromX, fromY) {
    const p = this.player;
    if (this.phase !== 'play' || p.invuln > 0) return false;
    const incoming = Math.max(1, amount - this.stats.armor), r = this.relicState;
    const absorbed = this.relic?.id === 'wood' ? Math.min(incoming, r.shield) : 0;
    if (absorbed > 0) {
      r.shield -= absorbed; r.shieldAbsorbed += absorbed;
      this._effect('relic-break', p.x, p.y, 25, .45,
        { absorbed, remaining: r.shield, reason: 'damage' });
    }
    const damage = incoming - absorbed;
    p.hp = Math.max(0, p.hp - damage); p.invuln = .85; p.hurtT = .25;
    if (damage > 0) this._number(p.x, p.y - 32, '-' + damage, '#ffb4a5');
    const dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy) || 1;
    this._move(p, dx / d * 20, dy / d * 20);
    if (p.hp <= 0) this._finish('lost');
    return true;
  }

  _spawn(type, options = {}) {
    const elite = options.elite === true, required = elite || type === 'stag';
    const cap = this.rules.enemyCap - (required ? 0 : 2);
    if (this.enemies.filter(e => !e.dead).length >= cap) return false;
    const p = this.player, spec = elite ? this.rules.elite : type === 'stag' && this.levelId === 'ravine-2' ? { ...ENEMY.stag, name: this.rules.guardian.name, hp: this.rules.guardian.hp, r:this.rules.guardian.r, speed:this.rules.guardian.speed, damage:this.rules.guardian.damage } : ENEMY[type];
    if (!spec) return false;
    let position = options.position && this._legal(options.position.x, options.position.y, spec.r)
      ? { x: options.position.x, y: options.position.y } : null;
    for (let attempt = 0; !position && attempt < 50; attempt++) {
      const angle = this._random() * Math.PI * 2, distance = (required ? 395 : 330) + this._random() * 135;
      const x = clamp(p.x + Math.cos(angle) * distance, spec.r + 20, WORLD - spec.r - 20);
      const y = clamp(p.y + Math.sin(angle) * distance, spec.r + 20, WORLD - spec.r - 20);
      if (Math.hypot(x - p.x, y - p.y) >= 290 && this._legal(x, y, spec.r)) { position = { x, y }; break; }
    }
    if (!position && required) {
      // Required encounters get a deterministic legal fallback near a world edge
      // or dense roots. They cannot be skipped by unlucky random ring samples.
      let best = Infinity;
      for (let y = 70; y < WORLD - 70; y += 60) for (let x = 70; x < WORLD - 70; x += 60) {
        const d = Math.hypot(x - p.x, y - p.y), error = Math.abs(d - 395);
        if (d >= 240 && error < best && this._legal(x, y, spec.r)) { position = { x, y }; best = error; }
      }
    }
    if (!position) return false;
    const tier = required ? 0 : this.time >= 100 ? 2 : this.time >= 30 ? 1 : 0;
    const hp = spec.hp + tier;
    const e = { id: ++this._id, type, ...(this.levelId === 'ravine-2' && type === 'stag' ? { variant:'ravine-ogre' } : {}), name: spec.name, ...position, r: spec.r,
      hp, maxHp: hp, speed: spec.speed + tier * 3, damage: spec.damage, xp: spec.xp + Math.floor(tier / 2),
      elite, scale: elite ? spec.scale : 1, tier, dirX: 0, dirY: 1,
      moving: false, mode: 'chase', attackT: 0, attackCooldown: required ? 2 : 0,
      hurtT: 0, hurtAge: HIT_REACTION, hurtDuration: HIT_REACTION, hurtSource: null,
      hurtDX: 0, hurtDY: 0, staggerT: 0, knockT: 0, knockDX: 0, knockDY: 0,
      spawnT: .65, animT: this._random() * 5, dead: false };
    if (type === 'stag') Object.assign(e, { attackKind: null, nextAttackKind: 'charge', attackSerial: 0,
      attackHit: false, phaseDuration: 0, attackRadius: this.rules.guardian.slamRadius ?? this.rules.guardian.chargeRadius,
      startX: e.x, startY: e.y, endX: e.x, endY: e.y, warnX: e.x, warnY: e.y });
    // 'stag' remains the legacy guardian plumbing; the second guardian has its
    // own species, collision footprint, attacks, armour and render variant.
    if (e.variant === 'ravine-ogre') Object.assign(e, { nextAttackKind:'stone-slam',
      weakpointOpen:false, weakpointRemaining:0, weakpointDuration:0, armorState:'armored',
      armorBreakSerial:0, lastBreakReason:null, armoredHits:0, armorMitigated:0,
      weakpointHits:0, weakpointDamage:0, damageTaken:0, frostBreaks:0,
      slamCount:0, surgeCount:0, slamHits:0, surgeHits:0 });
    if (type === 'reed') Object.assign(e,{ attackSerial:0, phaseDuration:0, attackCooldown:.8, warnX:e.x,warnY:e.y });
    this.enemies.push(e);
    this._effect('spawn', e.x, e.y, e.r + 12, .5, { enemyType: type, variant:e.variant||null, levelId:this.levelId, elite });
    return true;
  }

  _chase(e, dt) {
    const p = this.player, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    const route = this.levelId === 'ravine-2' ? routeDirection(e,p) : null;
    let vx = route ? route.x : dx / d, vy = route ? route.y : dy / d;
    for (const o of this.obstacles) {
      const ax = e.x - o.x, ay = e.y - o.y, ad = Math.hypot(ax, ay) || .01;
      const reach = o.r + e.r + 44;
      if (ad >= reach) continue;
      const w = (reach - ad) / 44, sign = e.id % 2 ? 1 : -1;
      vx += ax / ad * w * 1.7 - ay / ad * w * sign * .8;
      vy += ay / ad * w * 1.7 + ax / ad * w * sign * .8;
    }
    const length = Math.hypot(vx, vy) || 1;
    e.dirX = vx / length; e.dirY = vy / length;
    const beforeX = e.x, beforeY = e.y;
    this._move(e, e.dirX * e.speed * dt, e.dirY * e.speed * dt);
    e.moving = Math.hypot(e.x - beforeX, e.y - beforeY) > .001;
  }

  _guardianChargeDistance(e, dx, dy) {
    // Clip the authored straight corridor before drawing it. The boss then
    // follows this exact segment, never the sliding movement helper.
    let distance = this.rules.guardian.chargeLength;
    const edge = e.r + 8;
    if (dx > .000001) distance = Math.min(distance, (WORLD - edge - e.x) / dx);
    if (dx < -.000001) distance = Math.min(distance, (edge - e.x) / dx);
    if (dy > .000001) distance = Math.min(distance, (WORLD - edge - e.y) / dy);
    if (dy < -.000001) distance = Math.min(distance, (edge - e.y) / dy);
    for (const o of this.obstacles) {
      const ox = o.x - e.x, oy = o.y - e.y, projected = ox * dx + oy * dy;
      const radius = e.r + o.r + 2, perpendicular2 = ox * ox + oy * oy - projected * projected;
      if (perpendicular2 >= radius * radius) continue;
      const half = Math.sqrt(Math.max(0, radius * radius - perpendicular2));
      const entry = projected - half, exit = projected + half;
      if (exit >= 0) distance = Math.min(distance, Math.max(0, entry));
    }
    return Math.max(0, distance - .01);
  }

  _guardianGeometry(e) {
    return { enemyId: e.id, boss: true, attackSerial: e.attackSerial, attackKind: e.attackKind,
      shape: e.attackKind === 'charge' ? 'capsule' : 'circle',
      startX: e.startX, startY: e.startY, endX: e.endX, endY: e.endY,
      warnX: e.warnX, warnY: e.warnY, dirX: e.dirX, dirY: e.dirY,
      windup: e.windupDuration, chargeDuration: this.rules.guardian.chargeDuration,
      recoverDuration: e.recoverDuration };
  }

  _beginGuardianAttack(e) {
    const p = this.player, rule = this.rules.guardian;
    const dx = p.x - e.x, dy = p.y - e.y, distance = Math.hypot(dx, dy);
    let ux = distance > .000001 ? dx / distance : e.dirX || 0;
    let uy = distance > .000001 ? dy / distance : e.dirY || 1;
    const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
    let kind = e.nextAttackKind || 'charge';
    const length = this._guardianChargeDistance(e, ux, uy);
    if (kind === 'charge' && length < 80) {
      if (distance >= rule.attackRadius + 50) return false;
      kind = 'stomp';
    }
    const trigger = kind === 'charge' ? rule.chargeLength + 50 : rule.attackRadius + 50;
    if (distance >= trigger) return false;
    e.attackKind = kind; e.nextAttackKind = kind === 'charge' ? 'stomp' : 'charge';
    e.attackSerial++; e.attackHit = false; e.attackT = 0; e.mode = 'windup'; e.moving = false;
    e.dirX = ux; e.dirY = uy;
    e.startX = e.warnX = e.x; e.startY = e.warnY = e.y;
    e.endX = e.x + (kind === 'charge' ? ux * length : 0);
    e.endY = e.y + (kind === 'charge' ? uy * length : 0);
    e.attackRadius = kind === 'charge' ? rule.chargeRadius : rule.attackRadius;
    e.windupDuration = kind === 'charge' ? rule.chargeWindup : rule.windup;
    e.recoverDuration = kind === 'charge' ? rule.chargeRecover : rule.recover;
    e.phaseDuration = e.windupDuration;
    this._effect('guardian-warning', e.startX, e.startY, e.attackRadius, e.windupDuration,
      this._guardianGeometry(e));
    return true;
  }

  _guardianRecover(e) {
    e.mode = 'recover'; e.attackT = 0; e.phaseDuration = e.recoverDuration;
    e.attackCooldown = this.rules.guardian.cooldown; e.moving = false;
  }

  _updateGuardian(e, dt) {
    const rule = this.rules.guardian;
    if (e.variant === 'ravine-ogre') { this._updateRavineGuardian(e,dt); return; }
    if (e.mode === 'windup') {
      e.moving = false; e.attackT += dt;
      if (e.attackT + .000000001 < e.phaseDuration) return;
      this.effects = this.effects.filter(fx => fx.type !== 'guardian-warning' ||
        fx.enemyId !== e.id || fx.attackSerial !== e.attackSerial);
      if (e.attackKind === 'charge') {
        e.mode = 'charge'; e.attackT = 0; e.phaseDuration = rule.chargeDuration;
      } else {
        this._effect('guardian-impact', e.warnX, e.warnY, e.attackRadius, .48, this._guardianGeometry(e));
        if (Math.hypot(this.player.x - e.warnX, this.player.y - e.warnY) <= e.attackRadius + this.player.r)
          e.attackHit = this._damagePlayer(e.damage, e.warnX, e.warnY);
        this._guardianRecover(e);
      }
      return;
    }
    if (e.mode === 'charge') {
      const oldX = e.x, oldY = e.y;
      e.attackT = Math.min(e.phaseDuration, e.attackT + dt);
      const progress = e.attackT / e.phaseDuration;
      e.x = e.startX + (e.endX - e.startX) * progress;
      e.y = e.startY + (e.endY - e.startY) * progress;
      e.moving = Math.hypot(e.x - oldX, e.y - oldY) > .001;
      // Relative motion catches both a fast antler crossing and a player who
      // runs across it between substeps. The visible half-width is the hit r.
      const p = this.player, sweep = this._playerSweep || { x: p.x, y: p.y };
      const ax = sweep.x - oldX, ay = sweep.y - oldY;
      const bx = p.x - e.x, by = p.y - e.y, vx = bx - ax, vy = by - ay;
      const denom = vx * vx + vy * vy;
      const t = denom > 0 ? clamp(-(ax * vx + ay * vy) / denom, 0, 1) : 0;
      const reach = e.attackRadius + p.r;
      if (!e.attackHit && (ax + vx * t) ** 2 + (ay + vy * t) ** 2 <= reach * reach)
        e.attackHit = this._damagePlayer(e.damage, e.x, e.y);
      if (e.attackT + .000000001 >= e.phaseDuration) {
        this._effect('guardian-impact', e.endX, e.endY, e.attackRadius, .42, this._guardianGeometry(e));
        this._guardianRecover(e);
      }
      return;
    }
    if (e.mode === 'recover') {
      e.moving = false; e.attackT += dt;
      if (e.attackT + .000000001 >= e.phaseDuration) { e.mode = 'chase'; e.attackT = 0; e.phaseDuration = 0; }
      return;
    }
    if (e.attackCooldown <= 0 && this._beginGuardianAttack(e)) return;
    this._chase(e, dt);
  }

  _fanGeometry(e, rule, boss = false) {
    return { enemyId:e.id, variant:boss?'ravine':null, levelId:this.levelId,
      boss, attackSerial:e.attackSerial, attackKind:e.attackKind || 'reed-fan',
      shape:'fan', warnX:e.warnX, warnY:e.warnY, startX:e.warnX, startY:e.warnY,
      dirX:e.dirX, dirY:e.dirY, angle:Math.atan2(e.dirY,e.dirX),
      windup:boss?rule.fanWindup:rule.windup,fanAngles:[...rule.fanAngles], range:boss?rule.fanRange:rule.range,
      speed:boss?rule.fanSpeed:rule.speed, projectileRadius:boss?rule.fanRadius:rule.projectileRadius,
      life:boss?1.8:rule.projectileLife, launchOffset:e.r+(boss?rule.fanRadius:rule.projectileRadius)+2, maxTravel:boss?rule.fanRange:rule.range };
  }

  _emitFan(e, rule, boss = false) {
    const angle = Math.atan2(e.dirY,e.dirX), radius = boss ? rule.fanRadius : rule.projectileRadius;
    for (const offset of rule.fanAngles) {
      const ux = Math.cos(angle+offset), uy = Math.sin(angle+offset), speed = boss?rule.fanSpeed:rule.speed;
      const x = e.warnX + ux * (e.r + radius + 2), y = e.warnY + uy * (e.r + radius + 2);
      this.projectiles.push({ id:++this._id,type:boss?'water-blade':'reed-bolt',variant:boss?'ravine':null,
        enemyId:e.id, attackSerial:e.attackSerial, x,y,startX:x,startY:y,dirX:ux,dirY:uy,
        vx:ux*speed,vy:uy*speed,r:radius,t:0,life:boss?1.8:rule.projectileLife,
        originX:e.warnX,originY:e.warnY,maxTravel:boss?rule.fanRange:rule.range,
        damage:e.damage,dead:false });
    }
    if (this.projectiles.length>90) this.projectiles.splice(0,this.projectiles.length-90);
    this._effect(boss?'ravine-release':'reed-release',e.warnX,e.warnY,40,.3,this._fanGeometry(e,rule,boss));
  }

  _updateReed(e,dt) {
    const rule = this.rules.reed;
    if (e.spawnT>0) { e.moving=false; return; }
    if (e.mode==='windup') {
      e.moving=false;e.attackT+=dt;
      if (e.attackT+1e-9>=rule.windup) {
        this.effects=this.effects.filter(f=>f.type!=='reed-warning'||f.enemyId!==e.id||f.attackSerial!==e.attackSerial);
        this._emitFan(e,rule);e.mode='recover';e.attackT=0;e.phaseDuration=rule.recover;e.attackCooldown=rule.cooldown;
      }
      return;
    }
    if (e.mode==='recover') {
      e.moving=false;e.attackT+=dt;
      if (e.attackT+1e-9>=rule.recover) {e.mode='chase';e.attackT=0;e.phaseDuration=0;}
      return;
    }
    const dx=this.player.x-e.x,dy=this.player.y-e.y,d=Math.hypot(dx,dy);
    if (e.attackCooldown<=0&&d<rule.range) {
      const length=d||1;e.dirX=dx/length;e.dirY=dy/length;e.warnX=e.x;e.warnY=e.y;
      e.attackSerial++;e.mode='windup';e.attackT=0;e.phaseDuration=rule.windup;e.moving=false;
      this._effect('reed-warning',e.x,e.y,rule.range,rule.windup,this._fanGeometry(e,rule));return;
    }
    // Stop between bursts when already at a readable ranged spacing. If on the
    // other bank, still follow bridge navigation rather than clustering in water.
    if (d<230 && e.attackCooldown>0) {e.moving=false;return;}
    this._chase(e,dt);
  }

  _ogreGeometry(e) {
    const rule = this.rules.guardian, surge = e.attackKind === 'river-surge';
    const offset = surge ? e.r + rule.surgeRadius + 2 : rule.slamStart;
    const reach = surge ? rule.surgeRange : rule.slamLength;
    return { enemyId:e.id, variant:'ravine-ogre', levelId:this.levelId, boss:true,
      attackSerial:e.attackSerial, attackKind:e.attackKind,
      shape:surge?'wave-corridor':'capsule', warnX:e.warnX, warnY:e.warnY,
      startX:e.warnX+e.dirX*offset, startY:e.warnY+e.dirY*offset,
      endX:e.warnX+e.dirX*reach, endY:e.warnY+e.dirY*reach,
      dirX:e.dirX, dirY:e.dirY, angle:Math.atan2(e.dirY,e.dirX),
      attackRadius:surge?rule.surgeRadius:rule.slamRadius,
      projectileRadius:surge?rule.surgeRadius:0, waveHalfWidth:surge?rule.surgeHalfWidth:0,
      launchOffset:offset, range:reach, windup:e.windupDuration,
      recoverDuration:e.recoverDuration };
  }

  _beginRavineAttack(e) {
    const rule=this.rules.guardian, dx=this.player.x-e.x,dy=this.player.y-e.y,d=Math.hypot(dx,dy);
    const kind=e.nextAttackKind||'stone-slam';
    if(d >= (kind==='stone-slam'?rule.slamLength+rule.slamRadius+this.player.r+24:rule.surgeRange+40))return false;
    e.dirX=d>1e-8?dx/d:0;e.dirY=d>1e-8?dy/d:1;
    e.warnX=e.startX=e.x;e.warnY=e.startY=e.y;e.endX=e.x;e.endY=e.y;
    e.attackKind=kind;e.nextAttackKind=kind==='stone-slam'?'river-surge':'stone-slam';
    e.attackSerial++;e.attackHit=false;e.attackT=0;e.mode='windup';e.moving=false;
    e.attackRadius=kind==='stone-slam'?rule.slamRadius:rule.surgeRadius;
    e.windupDuration=kind==='stone-slam'?rule.slamWindup:rule.surgeWindup;
    e.recoverDuration=kind==='stone-slam'?rule.slamRecover:rule.surgeRecover;
    e.phaseDuration=e.windupDuration;
    this._effect('ogre-warning',e.x,e.y,e.attackRadius,e.windupDuration,this._ogreGeometry(e));return true;
  }

  _openOgreCore(e,duration,reason) {
    e.weakpointOpen=true;e.weakpointRemaining=duration;e.weakpointDuration=duration;
    e.armorState='exposed';e.armorBreakSerial++;e.lastBreakReason=reason;
    this._effect('ogre-break',e.x,e.y,e.r+12,.6,{ ...this._ogreGeometry(e),
      armorBreakSerial:e.armorBreakSerial,reason,weakpointDuration:duration });
    this.notice={text:reason==='frost-interrupt'?'清霜破断招 · 岩核显露，趁势反击':'重臂落地 · 岩核显露，贴近反击',t:0,duration:2};
  }

  _emitRiverSurge(e) {
    const rule=this.rules.guardian,offset=e.r+rule.surgeRadius+2;
    const x=e.warnX+e.dirX*offset,y=e.warnY+e.dirY*offset;
    e.surgeCount++;
    this.projectiles.push({id:++this._id,type:'river-surge',variant:'ravine-ogre',
      enemyId:e.id,attackSerial:e.attackSerial,x,y,startX:x,startY:y,
      dirX:e.dirX,dirY:e.dirY,vx:e.dirX*rule.surgeSpeed,vy:e.dirY*rule.surgeSpeed,
      r:rule.surgeRadius,halfWidth:rule.surgeHalfWidth,t:0,
      life:(rule.surgeRange-offset)/rule.surgeSpeed+.1,
      originX:e.warnX,originY:e.warnY,maxTravel:rule.surgeRange,damage:e.damage,dead:false});
    this._effect('ogre-release',e.warnX,e.warnY,rule.surgeRadius,.45,this._ogreGeometry(e));
  }

  _updateRavineGuardian(e,dt) {
    const rule=this.rules.guardian;
    e.weakpointRemaining=Math.max(0,e.weakpointRemaining-dt);
    if(e.weakpointRemaining<=1e-9){e.weakpointRemaining=0;e.weakpointOpen=false;e.armorState='armored';}
    if(e.mode==='windup') {
      e.moving=false;e.attackT+=dt;
      if(e.attackT+1e-9<e.phaseDuration)return;
      this.effects=this.effects.filter(f=>f.type!=='ogre-warning'||f.enemyId!==e.id||f.attackSerial!==e.attackSerial);
      e.attackT=0;
      if(e.attackKind==='stone-slam') {
        const q=this._ogreGeometry(e);e.mode='slam';e.phaseDuration=rule.slamDuration;e.slamCount++;
        this._effect('ogre-slam',e.x,e.y,rule.slamRadius,.48,q);
        if(this._segmentCircle(q.startX,q.startY,q.endX,q.endY,this.player.x,this.player.y,rule.slamRadius+this.player.r))
          e.attackHit=this._damagePlayer(e.damage,e.x,e.y);
        if(e.attackHit)e.slamHits++;
        this._openOgreCore(e,rule.slamDuration+rule.slamRecover,'slam-recovery');
      } else {
        this._emitRiverSurge(e);e.mode='surge';e.phaseDuration=rule.surgeDuration;
      }
      return;
    }
    if(e.mode==='slam'||e.mode==='surge') {
      e.moving=false;e.attackT+=dt;
      if(e.attackT+1e-9>=e.phaseDuration)this._guardianRecover(e);
      return;
    }
    if(e.mode==='recover') {
      e.moving=false;e.attackT+=dt;
      if(e.attackT+1e-9>=e.phaseDuration){e.mode='chase';e.attackT=0;e.phaseDuration=0;
        e.weakpointRemaining=0;e.weakpointOpen=false;e.armorState='armored';}return;
    }
    if(e.attackCooldown<=0&&this._beginRavineAttack(e))return;
    this._chase(e,dt);
  }

  // Minimum distance between two swept centre segments, including crossings.
  // Used for the true wide wave: a moving sideways capsule, not a giant disc.
  _segmentsWithin(ax,ay,bx,by,cx,cy,dx,dy,r) {
    const cross=(ux,uy,vx,vy)=>ux*vy-uy*vx;
    const ux=bx-ax,uy=by-ay,vx=dx-cx,vy=dy-cy,den=cross(ux,uy,vx,vy);
    if(Math.abs(den)>1e-12) {
      const qx=cx-ax,qy=cy-ay,t=cross(qx,qy,vx,vy)/den,u=cross(qx,qy,ux,uy)/den;
      if(t>=0&&t<=1&&u>=0&&u<=1)return true;
    }
    return this._segmentCircle(ax,ay,bx,by,cx,cy,r)||this._segmentCircle(ax,ay,bx,by,dx,dy,r)||
      this._segmentCircle(cx,cy,dx,dy,ax,ay,r)||this._segmentCircle(cx,cy,dx,dy,bx,by,r);
  }

  _segmentCircle(ax,ay,bx,by,cx,cy,r) {
    const dx=bx-ax,dy=by-ay,n=dx*dx+dy*dy,t=n>0?clamp(((cx-ax)*dx+(cy-ay)*dy)/n,0,1):0;
    return (ax+dx*t-cx)**2+(ay+dy*t-cy)**2<=r*r;
  }

  _updateProjectiles(dt) {
    if(!this.projectiles.length)return;
    const p=this.player,sweep=this._playerSweep||p;
    for(const b of this.projectiles) {
      if(b.dead)continue;
      const ox=b.x,oy=b.y,amount=Math.min(dt,Math.max(0,b.life-b.t));b.t+=dt;b.x+=b.vx*amount;b.y+=b.vy*amount;
      const rangeEnd=Math.hypot(b.x-b.originX,b.y-b.originY)>=b.maxTravel;
      if(rangeEnd){b.x=b.originX+b.dirX*b.maxTravel;b.y=b.originY+b.dirY*b.maxTravel;}
      // Water is intentionally traversable to a flying bolt; physical props
      // block it using the same circular collision footprints as player walking.
      const wide=b.type==='river-surge',sideX=-b.dirY*(b.halfWidth||0),sideY=b.dirX*(b.halfWidth||0);
      if(this.obstacles.some(o=>wide?
        this._segmentsWithin(ox-o.x,oy-o.y,b.x-o.x,b.y-o.y,-sideX,-sideY,sideX,sideY,b.r+o.r):
        this._segmentCircle(ox,oy,b.x,b.y,o.x,o.y,b.r+o.r))){b.dead=true;continue;}
      const key=b.enemyId+':'+b.attackSerial;
      if(this._projectileAttackHits.has(key)){b.dead=true;continue;}
      const hitsPlayer=wide?this._segmentsWithin(ox-sweep.x,oy-sweep.y,b.x-p.x,b.y-p.y,
        -sideX,-sideY,sideX,sideY,b.r+p.r):
        this._segmentCircle(ox-sweep.x,oy-sweep.y,b.x-p.x,b.y-p.y,0,0,b.r+p.r);
      if(hitsPlayer){
        if(this._damagePlayer(b.damage,ox,oy)){this._projectileAttackHits.add(key);if(wide){const owner=this.enemies.find(e=>e.id===b.enemyId);if(owner)owner.surgeHits++;}}
        b.dead=true;
        this._effect('water-hit',p.x,p.y,22,.22,{source:b.type,enemyId:b.enemyId,attackSerial:b.attackSerial,variant:b.variant});
      }
      if(rangeEnd||b.t>=b.life||b.x<b.r||b.y<b.r||b.x>WORLD-b.r||b.y>WORLD-b.r)b.dead=true;
    }
    this.projectiles=this.projectiles.filter(b=>!b.dead);
    // All live projectile burst keys fit within this bound; trimming old keys
    // cannot make a still-live burst hit a second time.
    if(this._projectileAttackHits.size>180){const live=new Set(this.projectiles.map(b=>b.enemyId+':'+b.attackSerial));this._projectileAttackHits=new Set([...this._projectileAttackHits].filter(k=>live.has(k)));}
  }

  _updateEnemy(e, dt) {
    e.animT += dt; e.hurtT = Math.max(0, e.hurtT - dt);
    e.hurtAge = Math.min(e.hurtDuration || HIT_REACTION, (e.hurtAge ?? HIT_REACTION) + dt);
    e.spawnT = Math.max(0, e.spawnT - dt);
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    const major = e.type === 'stag' || e.elite;
    if (!major) {
      const staggered = (e.staggerT || 0) > 0;
      e.staggerT = Math.max(0, (e.staggerT || 0) - dt);
      if ((e.knockT || 0) > 0) {
        const amount = Math.min(dt, e.knockT) / MELEE_KNOCK_TIME;
        this._move(e, (e.knockDX || 0) * amount, (e.knockDY || 0) * amount);
        e.knockT = Math.max(0, e.knockT - dt);
        if (e.knockT < .000001) e.knockT = 0;
      }
      if (staggered) { e.moving = false; return; }
      if (e.type === 'reed') { this._updateReed(e,dt); return; }
      this._chase(e, dt);
      if (e.spawnT <= 0 && Math.hypot(e.x - this.player.x, e.y - this.player.y) < e.r + this.player.r + 3)
        this._damagePlayer(e.damage ?? ENEMY[e.type].damage, e.x, e.y);
      return;
    }
    // Neither major enemy inflicts passive body-contact damage. During a tell,
    // its real damaging centre stays exactly where the visible warning began.
    const rule = e.elite ? this.rules.elite : this.rules.guardian;
    if (e.spawnT > 0) { e.moving = false; return; }
    if (e.type === 'stag') { this._updateGuardian(e, dt); return; }
    if (e.mode === 'windup') {
      e.moving = false; e.attackT += dt;
      if (e.attackT >= rule.windup) {
        const x = e.warnX ?? e.x, y = e.warnY ?? e.y;
        this._effect('impact', x, y, rule.attackRadius, .48, { boss: !e.elite, elite: e.elite, enemyId: e.id });
        if (Math.hypot(this.player.x - x, this.player.y - y) <= rule.attackRadius + this.player.r)
          this._damagePlayer(e.damage, x, y);
        e.mode = 'recover'; e.attackT = 0; e.attackCooldown = rule.cooldown;
      }
    } else if (e.mode === 'recover') {
      e.moving = false; e.attackT += dt;
      if (e.attackT >= rule.recover) { e.mode = 'chase'; e.attackT = 0; }
    } else if (e.attackCooldown <= 0 && Math.hypot(e.x - this.player.x, e.y - this.player.y) < rule.attackRadius + 50) {
      e.mode = 'windup'; e.attackT = 0; e.moving = false; e.warnX = e.x; e.warnY = e.y;
      this._effect('warning', e.warnX, e.warnY, rule.attackRadius, rule.windup,
        { boss: !e.elite, elite: e.elite, enemyId: e.id });
    } else this._chase(e, dt);
  }

  _separateEnemies() {
    for (let i = 0; i < this.enemies.length; i++) for (let j = i + 1; j < this.enemies.length; j++) {
      const a = this.enemies[i], b = this.enemies[j];
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = (a.r + b.r) * .83;
      if (d >= min || d < .001) continue;
      const amount = Math.min(1.1, (min - d) * .12), ux = dx / d * amount, uy = dy / d * amount;
      // Preserve the guardian's telegraphed center instead of moving its circle.
      if (a.type !== 'stag' && !a.elite && !(a.type==='reed'&&a.mode==='windup')) this._move(a, -ux, -uy);
      if (b.type !== 'stag' && !b.elite && !(b.type==='reed'&&b.mode==='windup')) this._move(b, ux, uy);
    }
  }

  _choices() {
    const p = this.player, s = this.stats, fmt = n => String(Number(n.toFixed(2)));
    const heal = (n, max = p.maxHp) => fmt(Math.min(n, max - p.hp));
    const options = [
      { id: 'power', title: '锋芒', kind: 'damage', description: `近战 ${s.damage}→${s.damage + 1} · 清霜破 ${s.pulseDamage}→${s.pulseDamage + 1}`,
        preview: { damage: { before: s.damage, after: s.damage + 1 }, pulseDamage: { before: s.pulseDamage, after: s.pulseDamage + 1 } } },
      { id: 'quick', title: '疾刃', kind: 'attack_speed', maxRank: maxQuickRanks(this.weaponId), description: `出剑间隔 ${fmt(s.interval)}→${fmt(Math.max(MIN_ATTACK_INTERVAL, s.interval * .85))}秒 · 最低0.62秒`,
        preview: { interval: { before: s.interval, after: Math.max(MIN_ATTACK_INTERVAL, s.interval * .85) } } },
      { id: 'guard', title: '护身', kind: 'armor', maxRank: 5, description: `减伤 ${s.armor}→${s.gearArmor + Math.min(5, s.guardArmor + 1)} · 本次回血 ${heal(16)} · 修行上限5，护具另计`,
        preview: { armor: { before: s.armor, after: s.gearArmor + Math.min(5, s.guardArmor + 1) } } },
      { id: 'renew', title: '生息', kind: 'recovery', maxRank: 4, description: `每秒恢复 ${fmt(s.regen)}→${fmt(Math.min(1.8, s.regen + .55))} · 本次回血 ${heal(32)}`,
        preview: { regen: { before: s.regen, after: Math.min(1.8, s.regen + .55) } } },
      { id: 'vitality', title: '壮心', kind: 'health', description: `生命上限 ${p.maxHp}→${p.maxHp + 18} · 本次回血 ${heal(30, p.maxHp + 18)}`,
        preview: { maxHp: { before: p.maxHp, after: p.maxHp + 18 } } },
      { id: 'flow', title: '轻步', kind: 'movement', description: `${p.speed >= 270 ? '移速已达270上限' : `移速 ${fmt(p.speed)}→${fmt(Math.min(270, p.speed * 1.1))}`} · 拾取 ${s.magnet}→${s.magnet + 28}`,
        preview: { speed: { before: p.speed, after: Math.min(270, p.speed * 1.1) }, magnet: { before: s.magnet, after: s.magnet + 28 } } }
    ].filter(o => !(o.id === 'quick' && s.interval <= .62000001) &&
      !(o.id === 'guard' && s.guardArmor >= 5) && !(o.id === 'renew' && s.regen >= 1.8));
    for (const o of options) Object.assign(o, { category: 'upgrade', count: this._upgradeCounts[o.id],
      rank: this._upgradeCounts[o.id] + 1, maxRank: o.maxRank ?? null });
    for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(this._random() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; }
    return options.slice(0, 3);
  }

  _openUpgrade(source) {
    const relic = source === 'chest' || source === 'relic-trial';
    if (relic && this.relic) return false;
    if (this.phase === 'upgrade') {
      if (!relic || !this._pendingUpgrades.some(s => s === 'chest' || s === 'relic-trial')) this._pendingUpgrades.push(source);
      return true;
    }
    this.phase = 'upgrade'; this.upgradeSource = source;
    this.upgradeTitle = relic ? '林间遗珍' : '林间赐福';
    this.levelChoices = relic ? RELICS.map(r => ({ ...r, rank: 1, count: 0, maxRank: 1 })) : this._choices();
    this.player.moving = false; return true;
  }

  _checkLevel() {
    const p = this.player;
    if (this.phase !== 'play' || p.xp < p.nextXp) return;
    p.xp -= p.nextXp; p.level++;
    p.nextXp = Math.ceil(p.nextXp * 1.35 + 3);
    this._effect('level', p.x, p.y, 70, .75);
    this._openUpgrade('level');
  }

  choose(id) {
    if (this.phase !== 'upgrade' || !this.levelChoices.some(c => c.id === id)) return false;
    const card = this.levelChoices.find(c => c.id === id);
    if (card.category === 'relic') {
      if (this.relic) return false;
      const relic = RELICS.find(r => r.id === id); if (!relic) return false;
      this.relic = { ...relic };
      if (id === 'wood') {
        this.relicState.shield = 12; this.relicState.shieldCooldown = 10;
        this.relicState.shieldRefreshes++;
        this._effect('relic-shield', this.player.x, this.player.y, 25, .5,
          { gain: 12, shield: 12, reason: 'acquired' });
      }
    } else if (!this._applyChoice(id)) return false;
    const p = this.player;
    this.levelChoices = []; this.upgradeTitle = ''; this.upgradeSource = null;
    this.phase = 'play'; p.invuln = Math.max(p.invuln, .7);
    if (this._pendingUpgrades.length) this._openUpgrade(this._pendingUpgrades.shift());
    if (this.phase === 'play') this._checkLevel();
    return true;
  }

  _applyChoice(id) {
    const p = this.player, s = this.stats;
    if (!UPGRADE_IDS.includes(id)) return false;
    this._upgradeCounts[id]++;
    if (id === 'power') { s.damage++; s.pulseDamage++; }
    if (id === 'quick') s.interval = Math.max(MIN_ATTACK_INTERVAL, s.interval * .85);
    if (id === 'guard') {
      s.guardArmor = Math.min(5, s.guardArmor + 1);
      s.armor = s.gearArmor + s.guardArmor; this._heal(16);
    }
    if (id === 'renew') { s.regen = Math.min(1.8, s.regen + .55); this._heal(32); }
    if (id === 'vitality') { p.maxHp += 18; this._heal(30); }
    if (id === 'flow') { p.speed = Math.min(270, p.speed * 1.1); s.magnet += 28; }
    return true;
  }

  _heal(amount) {
    const p = this.player, gain = Math.min(amount, p.maxHp - p.hp);
    p.hp += gain;
    if (gain > 0) { this._number(p.x, p.y - 28, '+' + Math.round(gain), '#a9ecc3'); this._effect('heal', p.x, p.y, 35, .45); }
  }

  _updateDrops(dt) {
    const p = this.player;
    for (const d of this.drops) {
      d.t += dt;
      const dx = p.x - d.x, dy = p.y - d.y, distance = Math.hypot(dx, dy);
      if (d.type !== 'chest' && d.type !== 'potion' && distance < this.stats.magnet && distance > 1) {
        const amount = Math.min(distance, (d.type === 'xp' ? 360 : 260) * dt);
        this._move(d, dx / distance * amount, dy / distance * amount);
      }
      if (Math.hypot(p.x - d.x, p.y - d.y) > p.r + d.r + 8) continue;
      if (d.type === 'potion' && this.consumables.potionCount >= this.consumables.potionMax) continue;
      d.collected = true;
      if (d.type === 'xp') { p.xp += d.amount; this._checkLevel(); }
      else if (d.type === 'health') this._heal(d.amount);
      else if (d.type === 'potion') {
        this.consumables.potionCount++; this.consumables.potionsPickedUp++;
        this._effect('potion-pickup', d.x, d.y, 22, .55,
          { itemId: POTION.id, source: d.source, count: this.consumables.potionCount });
        this.notice = { text: '拾得回春露 · ' + this.consumables.potionCount + ' / ' + POTION.capacity,
          t: 0, duration: 2.2 };
      }
      else { this.chestOpened = true; this._effect('chest', d.x, d.y, 50, .7); this._openUpgrade('chest'); }
      if (this.phase !== 'play') break;
    }
    this.drops = this.drops.filter(d => !d.collected);
  }

  _finish(phase) {
    const ogre = this.enemies.find(e => e.variant === 'ravine-ogre');
    this.phase = phase; this.player.moving = false;
    this.levelChoices = []; this.upgradeTitle = ''; this.upgradeSource = null;
    this.result = { ...(ogre ? {guardianCombat:{species:ogre.variant,armoredHits:ogre.armoredHits,
      armorMitigated:ogre.armorMitigated,weakpointHits:ogre.weakpointHits,weakpointDamage:ogre.weakpointDamage,
      damageTaken:ogre.damageTaken,frostBreaks:ogre.frostBreaks,armorBreakSerial:ogre.armorBreakSerial,
      slamCount:ogre.slamCount,surgeCount:ogre.surgeCount,slamHits:ogre.slamHits,surgeHits:ogre.surgeHits}} : {}),
      phase, levelId:this.levelId, levelTitle:this.levelDefinition.title, practice:this.practice, guardianDefeatedAt:this.encounters.guardianDefeatedAt, mode: this.mode, weaponId: this.weaponId, weapon: { ...this.weapon },
      armorId: this.armorId, armor: { ...this.armor }, consumables: { ...this.consumables },
      loot: this._lootSnapshot(), trialPreset: [...this.trialPreset], time: this.time, kills: this.kills, level: this.player.level, chestOpened: this.chestOpened, build: this._buildSnapshot(), chapterId: this.rules.id, chapterTitle: this.chapter.title, eliteDefeated: this.eliteDefeated };
    this.enemies = this.enemies.filter(e => !e.dead);
  }

  _tick(dt, input) {
    this.time += dt;
    const p = this.player;
    this.consumables.potionCooldown = Math.max(0, this.consumables.potionCooldown - dt);
    if (this.relic?.id === 'wood') {
      const r = this.relicState; r.shieldCooldown -= dt;
      if (r.shieldCooldown <= 1e-9) {
        r.shieldCooldown += 10;
        const gain = 12 - r.shield; r.shield = 12;
        if (gain > 0) {
          r.shieldRefreshes++;
          this._effect('relic-shield', p.x, p.y, 25, .5,
            { gain, shield: r.shield, reason: 'refresh' });
        }
      }
    }
    for (const e of this.effects) e.t += dt;
    this.effects = this.effects.filter(e => e.t < e.duration);
    for (const n of this.numbers) n.t += dt;
    this.numbers = this.numbers.filter(n => n.t < n.duration);
    if (this.notice) { this.notice.t += dt; if (this.notice.t >= this.notice.duration) this.notice = null; }
    p.invuln = Math.max(0, p.invuln - dt); p.hurtT = Math.max(0, p.hurtT - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.pulseCooldown = Math.max(0, p.pulseCooldown - dt); p.pulseT = Math.max(0, p.pulseT - dt);
    if (this.stats.regen) p.hp = Math.min(p.maxHp, p.hp + this.stats.regen * dt);
    const oldX = p.x, oldY = p.y, speed = p.speed * (p.attackT >= 0 ? .83 : 1);
    this._move(p, input.x * speed * dt, input.y * speed * dt);
    this._playerSweep = { x: oldX, y: oldY };
    for (const e of this.effects) if (e.followPlayer) { e.x = p.x; e.y = p.y; }
    p.moving = Math.hypot(p.x - oldX, p.y - oldY) > .001;
    if (p.moving) { p.walkT += dt; if (p.attackT < 0) { p.dirX = input.x; p.dirY = input.y; } }
    if (p.attackT >= 0) {
      p.attackT += dt;
      p.attackPhase = p.attackT < .15 ? 'windup' : p.attackT < .34 ? 'sweep' : 'recover';
      if (!this._meleeHit && p.attackT >= ATTACK_HIT) { this._meleeHit = true; this._hitMelee(); }
      if (p.attackT >= ATTACK_END) { p.attackT = -1; p.attackPhase = 'idle'; }
      if (this.phase !== 'play') return;
    }
    if (this.mode === 'story' && !this.eliteSpawned && this.time >= this.rules.eliteAt && this._spawn('shroom', { elite: true, ...(this.levelId==='ravine-2'?{position:{x:990,y:1100}}:{}) })) {
      this.eliteSpawned = true; this.encounters.eliteSpawnedAt = this.time;
    }
    if (this.mode === 'story' && !this.bossSpawned && this.eliteDefeated && this.time >= this.rules.guardianAt && this._spawn('stag',this.levelId==='ravine-2'?{position:RAVINE_GUARDIAN}:{})) {
      this.bossSpawned = true; this.encounters.guardianSpawnedAt = this.time;
    }
    this._updateChapter();
    if (this.mode === 'story' && !this.bossSpawned && this.time < this.rules.finalWaveEndsAt) {
      this._spawnIn -= dt;
      if (this._spawnIn <= 0) {
        const eliteActive = this.eliteSpawned && !this.eliteDefeated;
        this._spawnIn = eliteActive ? 3.6 : this.time < 30 ? 2.1 : this.time < 65 ? 1.65 : this.time < 120 ? 1.2 : .95;
        const r = this._random();
        this._spawn(this.levelId === 'ravine-2' ? this.time < 12 ? 'reed' : r < .36 ? 'reed' : r < .67 ? 'seed' : r < .85 ? 'moth' : 'shroom' : eliteActive ? r < .72 ? 'seed' : 'moth' : this.time < 15 ? 'seed'
          : r < (this.time < 30 ? .62 : .43) ? 'seed' : r < .76 ? 'moth' : 'shroom');
        if (!eliteActive && this.time > 45 && this._random() < (this.time > 120 ? .4 : .22))
          this._spawn(this._random() < .55 ? 'seed' : 'moth');
      }
    }

    for (const e of this.enemies) { if (!e.dead) this._updateEnemy(e, dt); if (this.phase !== 'play') break; }
    this.enemies = this.enemies.filter(e => !e.dead);
    if (this.phase !== 'play') return;
    this._updateProjectiles(dt);
    if (this.phase !== 'play') return;
    this._separateEnemies(); this._updateDrops(dt);
    if (this.phase !== 'play') return;
    const near = this._nearest();
    if (near.target && near.distance <= this.stats.range + near.target.r + 8) this.attack();
  }

  step(dt, input = {}) {
    if (this.phase !== 'play') return this._ui();
    let x = finite(input.x), y = finite(input.y), length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    let remaining = clamp(finite(dt), 0, .15);
    while (remaining > .000001 && this.phase === 'play') {
      const h = Math.min(remaining, 1 / 60); this._tick(h, { x, y }); remaining -= h;
    }
    return this._ui();
  }

  _buildSnapshot() {
    const r = this.relicState;
    return { upgradeCounts: { ...this._upgradeCounts }, activeRelic: this.relic ? { ...this.relic } : null,
      counters: { effectiveMelee: r.effectiveMelee, windStrikes: r.windStrikes, windProcs: r.windProcs,
        frostProcs: r.frostProcs, frostSecondsSaved: r.frostSecondsSaved,
        shieldRefreshes: r.shieldRefreshes, shieldAbsorbed: r.shieldAbsorbed },
      shield: { current: r.shield, max: 12 }, cooldown: { shield: r.shieldCooldown } };
  }

  _ui() {
    const boss = this.enemies.find(e => !e.dead && (e.type === 'stag' || e.elite));
    return { levelId:this.levelId, levelTitle:this.levelDefinition.title, practice:this.practice, mode: this.mode, weaponId: this.weaponId, weapon: { ...this.weapon },
      armorId: this.armorId, armor: { ...this.armor }, consumables: { ...this.consumables },
      loot: this._lootSnapshot(), trialRelicChoice: this.trialRelicChoice, build: this._buildSnapshot(), trialPreset: [...this.trialPreset],
      trialConfig: this.mode === 'guardian-trial' ? { title: '首领试炼 · 固定修行', preset: [...this.trialPreset], startLevel: 7, relicSelection: this.trialRelicChoice ? 'choose-one' : 'none' } : null,
      chapter: this.chapter, encounters: { ...this.encounters }, stageHistory: this.stageHistory.map(s => ({ ...s })), phase: this.phase, time: this.time, kills: this.kills, level: this.player.level,
      player: { ...this.player }, bossSpawned: this.bossSpawned,
      boss: boss ? { ...boss, isElite: boss.elite } : null,
      levelChoices: this.levelChoices.map(c => ({ ...c })), upgradeTitle: this.upgradeTitle,
      upgradeSource: this.upgradeSource, chestOpened: this.chestOpened,
      cooldowns: { attack: this.player.attackCooldown, pulse: this.player.pulseCooldown, pulseMax: this.stats.pulseInterval,
        potion: this.consumables.potionCooldown, potionMax: this.consumables.potionCooldownMax },
      notice: this.notice ? { ...this.notice } : null,
      result: this.result ? { ...this.result, weapon: { ...this.result.weapon }, armor: { ...this.result.armor },
        consumables: { ...this.result.consumables }, loot: this.result.loot.map(item => ({ ...item })) } : null };
  }

  snapshot() {
    // JSON round-trip prevents a QA consumer from mutating live state.
    return JSON.parse(JSON.stringify({ ...this._ui(), seed: this.seed, rngState: this._rng,
      rules:this.rules,world: { width: WORLD, height: WORLD }, stats: this.stats, chestSpawned: this.chestSpawned,
      enemies: this.enemies, projectiles: this.projectiles, drops: this.drops,
      effects: this.effects, numbers: this.numbers, obstacles: this.obstacles }));
  }
}
