import { bridgePiers } from './corridor-bridges.js?v=w11';
import { BATTLE_OBSTACLES } from './rules.js?v=w05';
import { advanceChapterPacks } from './chapter-packs.js?v=w191';
import { corridorPaths, insideCorridorRay } from './corridor-optics.js?v=w18';
import { WizardBattle } from './simulation.js?v=w13';
import { TrialBattle } from './trial-battle.js?v=w17';
import { compileSpellChain } from './spells.js?v=w057a';

const chapters = {
  1: { title: '万色温室', objective: '击败花园守卫，取回雷电书页', bossName: '花园守卫',
    experiment: { id: 'wind-order', label: '把冰剑和旋风换序，两种组合各施放一次', target: 2 } },
  2: { title: '琉璃回廊', objective: '击败镜翅蛾后，取回镜像书页', bossName: '镜翅蛾后',
    experiment: { id: 'triple-arc', label: '让同一次雷链击中三只不同的怪', target: 3 } },
};
const corridorWaves = [
  { label: '裂镜初鸣', cap: 23, interval: 1.35 },
  { label: '潮铃回声', cap: 28, interval: 1.18 },
  { label: '角影过廊', cap: 32, interval: 1.03 },
  { label: '双廊汇流', cap: 36, interval: .94 },
  { label: '蛾后展翼', cap: 38, interval: .9 },
];
const chiefPlans = [
  { at: 68, kind: 'summoner', name: '唤潮铜铃', hp: 25, type: 'sprout' },
  { at: 190, kind: 'charger', name: '棱角晶羊', hp: 33, type: 'mote' },
];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class ChapterBattle extends TrialBattle {
  constructor({ chapter = 1, starter = 'ice', lightningUnlocked = false, mirrorUnlocked = false, startWithMirror = false, corridorHazards = true, comboAwakened = false, campaignStudy = false, ...options } = {}) {
    const floor = options.obstacles ?? BATTLE_OBSTACLES;
    const obstacles = chapter === 2 && floor === BATTLE_OBSTACLES ? [...floor, ...bridgePiers] : floor;
    super({ ...options, obstacles, starter });
    this.chapter = chapter === 2 ? 2 : 1;
    this.chapterOptions = { chapter: this.chapter, starter, lightningUnlocked, mirrorUnlocked, startWithMirror, corridorHazards, comboAwakened, campaignStudy };
    this.spellSlots = comboAwakened === true ? 3 : 2;
    this.availableSchools = ['ice', 'wind', 'fire'];
    if (this.chapter === 2 || lightningUnlocked || mirrorUnlocked) this.availableSchools.push('lightning');
    if (mirrorUnlocked) this.availableSchools.push('mirror');
    this.starter = this.chapter === 2 ? 'lightning' : this.starter;
    const withMirror = this.chapter === 2 && mirrorUnlocked && startWithMirror;
    this.ownedSpells = withMirror ? [this.starter, 'mirror'] : [this.starter];
    this.spellChain = [...this.ownedSpells];
    this.spell = compileSpellChain(this.spellChain);
    this.route = this.starter;
    // The shared reward pool offers rank zero schools. Unresearched pages have
    // no rank entry and therefore cannot be offered or equipped.
    this.progress.ranks = Object.fromEntries(this.availableSchools.map(id => [id, Number(this.ownedSpells.includes(id))]));
    this.experiment = { ...chapters[this.chapter].experiment, current: 0, done: false };
    this.champions = (this.chapter === 2 ? chiefPlans : [{ kind: 'garden', name: '晶冠菇卫' }])
      .map(({kind, name}) => ({ kind, name, id: null, spawned: false, defeated: false }));
    this.charge = null;
    this.corridorHazards = this.chapter === 2 && corridorHazards;
    this.packClock = { nextAt: 2.6, beat: 0, cycle: 0 };
    this.rays = [];
    this.rayVolley = 0;
    this.nextRayAt = 11;
    this.nextChampion = 0;
    this.nextSpecialCheck = 0;
    this.growthCount = 0;
    this.splitCount = 0;
    this.finalSurge = false;
    this.rules = { ...this.rules, version: 'W.07' };
    this._applyWaveRules();
    if (this.chapter === 2) {
      this.championSpawned = true; // The two corridor chiefs have their own clock.
      this.rules.elite = { ...this.rules.elite, at: 390, hp: 172, radius: 1.45, cooldown: 2.65 };
      // Seed initial contacts using the same legal growth and damage rules as later packs.
      this.enemies = [];
      this.events = [];
      const first = this._corridorMob(this._laneEntrance(-1), 'sprout');
      if (first) this._growNeighbors(first, false, [1]);
      this._corridorMob(this._laneEntrance(1), 'mote');
    }
    this._refreshCombo();
  }

  studyProgress() {
    const firstElite = this.champions[0];
    // Comparison rooms keep their original learning curve. The campaign
    // factory lets players build a separate library regardless of socket count.
    const campaign = this.chapterOptions.campaignStudy;
    const openingLimit = campaign && this.chapter !== 1 ? 3 : 2;
    const maxSchools = this.chapter === 1 ? 2 : campaign && this.chapter === 3 ? 4 : 3;
    return { schools: this.ownedSpells.length, limit: firstElite.defeated ? maxSchools : openingLimit,
      openingLimit, maxSchools, maxRank: firstElite.defeated ? 3 : 2, champion: firstElite.name, advanced: firstElite.defeated };
  }

  learningLimit() {
    return this.studyProgress().limit;
  }

  _targets(origin = this.player, range = this.rules.auto.range) {
    const targets = super._targets(origin, range);
    const elite = this.champions?.[0];
    if (!elite?.spawned || elite.defeated || targets[0]?.elite) return targets;
    const index = targets.findIndex(enemy => enemy.id === elite.id);
    if (index > 0 && distance(origin, targets[index]) <= 3.6) {
      const [focus] = targets.splice(index, 1);
      targets.unshift(focus);
    }
    return targets;
  }

  setSpellChain(nodes) {
    if (Array.isArray(nodes) && nodes.length > this.spellSlots) {
      this.lastRejectReason = 'locked-slot';
      return false;
    }
    return super.setSpellChain(nodes);
  }

  learningHint() {
    const study = this.studyProgress();
    const library = '本局可修 ' + study.limit + ' 系，组合可装 ' + this.spellSlots + ' 格。';
    if (study.advanced) return library + '已开放三阶精修。';
    const reward = study.maxSchools > study.limit
      ? '开放第' + study.maxSchools + '系与三阶精修' : '开放三阶精修';
    return library + '击败' + study.champion + '，' + reward + '。';
  }

  _offerChoices() {
    const study = this.studyProgress();
    const opening = this.progress.level === 2;
    const ranks = this.progress.ranks;
    const preferredTraining = this.chapter === 3 && opening ? 'mirror' :
      study.advanced && this.spellChain.find(id => ranks[id] === 2);
    super._offerChoices({ rankCap: study.maxRank, preferredTraining,
      openingSchool: opening && this.chapter !== 3 ? (this.chapter === 1 ? 'wind' : 'ice') : undefined });
  }

  _applyWaveRules() {
    if (this.chapter !== 2) {
      super._applyWaveRules();
      if (this.chapter === 1) {
        const extra = this.exploration ? 33 + 2 * this.exploration.destroyed : 0;
        this.rules.mobs.initialCap = Math.max([20, 25, 30, 34][this.waveIndex], extra) + 1;
      }
      return;
    }
    const wave = corridorWaves[this.finalSurge ? 4 : this.waveIndex];
    this.progress.waveLabel = wave.label;
    const seals = this.exploration?.destroyed;
    const cap = seals == null ? wave.cap : Math.max(wave.cap, [32, 38, 40, 42, 44][seals]);
    const interval = seals == null ? wave.interval : Math.min(wave.interval, 1.02 - seals * .08);
    // Two reserved places allow the normal enemy pool to also carry boss reflections.
    this.rules.mobs = { ...this.rules.mobs, initialCap: cap + 3,
      initialInterval: interval, finalInterval: interval };
  }

  _laneEntrance(side) {
    // Parallel flowerbeds feed the same aisle. Two close arrivals can already
    // conduct; the opposite lane must approach before a three-target chain fits.
    const p = this.player;
    for (const [across, ahead] of [[3.55, 3], [3.1, -3.7], [4.3, 2.4], [2.2, 4.8]]) {
      const point = this._legalPoint(p.x + side * across, p.y - ahead, .24);
      if (distance(p, point) >= 3.9 && this.terrainLegal(point.x, point.y, .24) &&
          this.enemies.every(e => e.dead || distance(point, e) > e.r + .36)) return point;
    }
    return null;
  }

  _growNeighbors(origin, reflection, sides = [-1, 1]) {
    const children = [];
    const angle = Math.atan2(this.player.y - origin.y, this.player.x - origin.x) + Math.PI / 2;
    for (const side of sides) {
      for (const offset of [0, .45, -.6, 1]) {
        const x = origin.x + Math.cos(angle + offset) * side * .95;
        const y = origin.y + Math.sin(angle + offset) * side * .95;
        const point = this._legalPoint(x, y, .23);
        if (!this.terrainLegal(point.x, point.y, .23) || distance(point, this.player) < 1.15 ||
            this.enemies.some(e => !e.dead && distance(e, point) < e.r + .28)) continue;
        // Page fragments are a boss attack and use two reserved enemy slots
        // even when the ordinary post-boss reinforcement throttle is closed.
        const enemy = reflection ? WizardBattle.prototype._spawnMob.call(this, point, 'mote') : this._corridorMob(point, 'mote');
        if (!enemy) break;
        if (reflection) {
          enemy.chapterRole = 'reflection';
          enemy.combatName = '镜翅残影';
          enemy.hp = enemy.maxHp = 4;
          enemy.speed = .92;
        }
        children.push(enemy.id);
        break;
      }
    }
    return children;
  }

  _spawnMob(position, type) {
    if (this.chapter !== 2) {
      if (this.chapter === 1 && !position && !this.elite.spawned && (this.waveIndex === 0 || this.championSpawned)) {
        const guards = this.enemies.filter(e => !e.dead && !e.packMember && !e.combatRank).length;
        if (guards >= [7, 9, 10, 12][this.waveIndex]) return false;
      }
      const enemy = super._spawnMob(position, type);
      if (this.chapter === 1 && enemy?.combatRank === 'elite') this._markChampion(0, enemy);
      return enemy;
    }
    const cap = this.rules.mobs.initialCap - 3;
    if (this.enemies.filter(e => !e.dead && !e.elite).length >= cap) return false;
    const corridorGrowth = !position && !this.elite.spawned;
    // Reserve the remaining places for the incoming ranks. Slow stragglers
    // behind bridge piers otherwise occupy the pool throughout a crossing.
    if (corridorGrowth && this.wardPaths) {
      const stragglers = this.enemies.filter(e => !e.dead && !e.packMember && !e.combatRank && !e.bridgeGroup);
      if (stragglers.length >= 6 + this.exploration.destroyed) return false;
    }
    const next = this.growthCount + 1;
    const point = corridorGrowth && next % 3 !== 0 ? this._laneEntrance(next % 2 ? -1 : 1) : position;
    const enemy = this._corridorMob(point, type);
    if (enemy && corridorGrowth) {
      this.growthCount = next;
      if (next % 5 === 0 && this.enemies.filter(e => !e.dead && !e.elite).length + 2 <= cap)
        this._growNeighbors(enemy, false);
    }
    return enemy;
  }

  _corridorMob(position, type) {
    const enemy = super._spawnMob(position, type);
    if (!enemy) return enemy;
    enemy.combatName = enemy.type === 'mote' ? '碎镜飞蛾' : '铜螯爬虫';
    if (this.corridorHazards) {
      if (enemy.type === 'mote') enemy.speed *= this.waveIndex > 0 ? 1.18 : 1.04;
      else if (this.waveIndex > 0) {
        enemy.maxHp += 1;
        enemy.hp = enemy.maxHp;
        enemy.damage += 1;
      }
    }
    return enemy;
  }

  _markChampion(index, enemy) {
    const record = this.champions[index];
    Object.assign(record, { id: enemy.id, spawned: true });
    this._event('chapterChampion', { enemyId: enemy.id, chapterRole: record.kind, combatName: record.name, x: enemy.x, y: enemy.y });
  }

  _spawnChief() {
    const plan = chiefPlans[this.nextChampion];
    if (!plan || this.time < plan.at || this.time < this.nextSpecialCheck) return;
    if (this.exploration && (this.elite.spawned || (plan.kind === 'charger' && this.rays.length))) return;
    this.nextSpecialCheck = this.time + .6;
    const chief = super._spawnMob(null, plan.type);
    if (!chief) return;
    Object.assign(chief, { combatRank: 'elite', combatName: plan.name, chapterRole: plan.kind,
      hp: plan.hp, maxHp: plan.hp, nextAction: this.time + .45, speed: plan.kind === 'charger' ? .96 : .53 });
    this._markChampion(this.nextChampion++, chief);
  }

  _spawnElite() {
    if (!super._spawnElite()) return false;
    if (this.chapter === 2) {
      const boss = this.enemies.find(e => e.id === this.elite.id);
      Object.assign(boss, { chapterRole: 'warden', combatName: chapters[2].bossName });
      if (this.corridorHazards) {
        boss.attackCooldown = Number.MAX_SAFE_INTEGER;
        if (this.exploration) this.charge = null;
        this.rays = [];
        this.nextRayAt = this.time + 1.1;
      }
    }
    return true;
  }

  _setExperiment(value) {
    if (this.experiment.done || value <= this.experiment.current) return;
    this.experiment.current = Math.min(value, this.experiment.target);
    if (this.experiment.current === this.experiment.target) {
      this.experiment.done = true;
      this._event('chapterExperiment', { experimentId: this.experiment.id, current: this.experiment.current });
    }
  }

  _releaseAuto(auto, origin = this.player, isEcho = false) {
    const released = super._releaseAuto(auto, origin, isEcho);
    if (released && !isEcho && this.chapter === 1 && !this.experiment.done) {
      const used = this.progress.usedChains.filter(chain => chain.join('>') === 'ice>wind' || chain.join('>') === 'wind>ice');
      this._setExperiment(used.length);
    }
    return released;
  }

  _chainHit(chain) {
    // visited is local to one physical chain. For an attached arc the first,
    // already-visited body was struck by the carrier rather than by lightning.
    const previousId = this._eventId;
    super._chainHit(chain);
    if (this.chapter !== 2 || this.experiment.done || !this.events.length) return;
    for (let i = this.events.length - 1; i >= 0 && this.events[i].id > previousId; i--) {
      const event = this.events[i];
      if (event.type === 'enemyHurt' && event.source === 'lightning' && event.sourceId === chain.id && event.damage > 0) {
        this._setExperiment(chain.index - (chain.sceneryHits || 0));
        return;
      }
    }
  }

  _damageEnemy(enemy, amount, source, sourceId, origin, specialType, fields) {
    const hit = super._damageEnemy(enemy, amount, source, sourceId, origin, specialType, fields);
    if (hit.killed && enemy?.combatRank === 'elite') {
      const record = this.champions.find(c => c.id === enemy.id);
      if (record) {
        record.defeated = true;
        // The garden and corridor award an immediate study choice. The tower
        // already grants a distinct relic choice for defeating its keeper.
        if (record === this.champions[0] && this.chapter !== 3) {
          const bonus = Math.max(0, this.progress.nextXp - this.progress.xp);
          this.progress.xp += bonus;
          this.progress.totalXp += bonus;
        }
      }
      if (this.charge?.enemyId === enemy.id) this.charge = null;
    }
    return hit;
  }

  _startCharge(enemy) {
    const dist = distance(enemy, this.player);
    if (dist < .2 || dist > 7) return false;
    const dx = (this.player.x - enemy.x) / dist;
    const dy = (this.player.y - enemy.y) / dist;
    let length = 0;
    for (let step = .1; step <= Math.min(7.4, dist + 1); step += .1) {
      if (!this.terrainLegal(enemy.x + dx * step, enemy.y + dy * step, enemy.r)) break;
      length = step;
    }
    if (length < Math.min(1, dist)) return false;
    this.charge = { enemyId: enemy.id, fromX: enemy.x, fromY: enemy.y, toX: enemy.x + dx * length,
      toY: enemy.y + dy * length, radius: enemy.r + .08, phase: 'warning', remaining: 1, duration: 1, hit: false };
    this._event('chapterCharge', { ...this.charge }, 1);
    return true;
  }

  _move(entity, dx, dy) {
    // Keep the warning and its physical path locked while other agents separate.
    if (this.charge && this.charge.enemyId === entity.id) return 0;
    if (entity.chapterRole === 'warden' && this.corridorHazards) {
      if (this.rays.length) return 0;
      const distance = Math.hypot(this.player.x - entity.x, this.player.y - entity.y);
      const step = Math.hypot(dx, dy) || entity.speed * this.rules.maxStep;
      const aim = distance > .0001 ? Math.atan2(this.player.y - entity.y, this.player.x - entity.x) : 0;
      if (entity.flankUntil > this.time) {
        // A solid column blocked the light. Move laterally to reopen sight.
        const sx = -Math.sin(aim) * step, sy = Math.cos(aim) * step;
        if (!this.terrainLegal(entity.x + sx * entity.flankSide * 2, entity.y + sy * entity.flankSide * 2, entity.r))
          entity.flankSide *= -1;
        return super._move(entity, sx * entity.flankSide, sy * entity.flankSide);
      }
      // Maintain bow range so standing on the caster cannot shut down her attacks.
      if (distance < 1.95) return super._move(entity, -Math.cos(aim) * step, -Math.sin(aim) * step);
      if (distance <= 2.5) return 0;
    }
    return super._move(entity, dx, dy);
  }

  _hurtPlayer(amount, origin, source, sourceId) {
    if (source === 'contact' && this.charge?.enemyId === sourceId) return false;
    return super._hurtPlayer(amount, origin, source, sourceId);
  }

  _advanceCharge(dt, enemy) {
    const c = this.charge;
    c.remaining = Math.max(0, c.remaining - dt);
    if (c.phase === 'warning') {
      if (c.remaining > 0) return;
      c.phase = 'dash';
      c.duration = Math.max(.25, Math.hypot(c.toX - c.fromX, c.toY - c.fromY) / 7);
      c.remaining = c.duration;
      return;
    }
    const k = 1 - c.remaining / c.duration;
    const before = { x: enemy.x, y: enemy.y };
    super._move(enemy, c.fromX + (c.toX - c.fromX) * k - enemy.x, c.fromY + (c.toY - c.fromY) * k - enemy.y);
    // Sweep this tick's actual motion, including near misses at the two caps.
    const dx = enemy.x - before.x, dy = enemy.y - before.y;
    const along = ((this.player.x - before.x) * dx + (this.player.y - before.y) * dy) / (dx * dx + dy * dy || 1);
    const segment = Math.max(0, Math.min(1, along));
    if (!c.hit && Math.hypot(this.player.x - before.x - segment * dx, this.player.y - before.y - segment * dy) <= c.radius + this.player.r)
      c.hit = this._hurtPlayer(9, enemy, 'corridor-charge', enemy.id);
    if (c.remaining <= 0) {
      this.charge = null;
      enemy.nextAction = this.time + 5;
    }
  }

  _updateCorridorRays(dt) {
    if (!this.corridorHazards) return;
    let retortOwner = null;
    for (const ray of this.rays) {
      ray.remaining -= dt;
      if (ray.phase === 'warning' && ray.remaining <= 1e-8) {
        ray.phase = 'flash';
        ray.duration = .32;
        ray.remaining = ray.duration;
        this._event('corridorRayFire', { rayId: ray.id, ownerId: ray.ownerId }, ray.duration);
        if (ray.relockOnFire) retortOwner = ray.ownerId;
        if (insideCorridorRay(this.player, ray)) {
          this._hurtPlayer(ray.damage, { x: ray.fromX, y: ray.fromY }, 'corridor-ray', ray.id);
          if (this.phase !== 'play') return;
        }
      }
    }
    this.rays = this.rays.filter(ray => ray.remaining > 0);
    if (retortOwner !== null) {
      const source = this.enemies.find(e => e.id === retortOwner && !e.dead);
      // Take a new reading after the first shot. Hard cover can break this
      // second lock as well. Once painted on the ground, the path never turns.
      const warning = 1.04;
      const cross = source && corridorPaths(this,source,true,false,true,warning)[1];
      if (cross) {
        this.rays.push({...cross,id:++this._id,ownerId:source.id,relocked:true,
          phase:'warning',remaining:warning,duration:warning,damage:12});
        this._event('corridorRayWarn',{volley:this.rayVolley,twin:true,staggered:true,
          relocked:true,originKind:'queen',ownerId:source.id},warning);
      }
    }
    if (this.rays.length || this.time < this.nextRayAt) return;
    // The sheep's moving charge gets the floor to itself.
    const charger = this.enemies.find(e => !e.dead && e.chapterRole === 'charger');
    if (charger && (!this.exploration || (!this.elite.spawned && this.charge))) return;
    const queen = this.enemies.find(e => !e.dead && e.chapterRole === 'warden');
    const seals = !queen && this.exploration ? this.exploration.destroyed : null;
    const stagger = seals != null && this.rayVolley > 0 && (seals >= 2 || this.rayVolley % 2 === 1);
    const twin = queen ? queen.hp <= queen.maxHp * 2 / 3 : stagger;
    const counter = queen && this.regentPressure;
    const relock = counter && queen.hp <= queen.maxHp * .40;
    const paths = corridorPaths(this, queen, twin && !relock, this.rayVolley % 2, counter);
    if (!paths.length) {
      const range = queen && distance(queen, this.player);
      if (range >= 1.55 && range <= 7.6) {
        queen.flankSide ??= 1;
        queen.flankUntil = this.time + .62;
      }
      this.nextRayAt = this.time + .6;
      return;
    }
    const duration = counter ? 1.02 : queen ? (twin ? 1.32 : 1.05) : this.rayVolley ? 1.25 : 1.55;
    const damage = queen ? 11 : this.rayVolley ? 7 : 5;
    this.rays = paths.map((path, index) => {
      const delay = counter ? .82 : stagger ? .9 : 0;
      const warning = duration + (index === 1 ? delay : 0);
      return { ...path, id: ++this._id, ownerId: queen?.id ?? null,
        phase: 'warning', remaining: warning, duration: warning, damage, relockOnFire:Boolean(relock) };
    });
    this._event('corridorRayWarn', { volley: ++this.rayVolley, twin: this.rays.length > 1,
      staggered: (stagger || Boolean(counter)) && this.rays.length > 1, originKind: queen ? 'queen' : 'gate', ownerId: queen?.id ?? null }, duration);
    const interval = seals == null ? (this.finalSurge ? 17 : this.waveIndex ? 23 : 29) : [13.5, 11, 9.5, 8.2, 8.2][seals];
    this.nextRayAt = this.time + (counter ? (twin ? 4.25 : 3.85) : queen ? 5.1 : interval);
  }

  _updateEnemies(dt) {
    if (this.chapter !== 2) return super._updateEnemies(dt);
    this._spawnChief();
    super._updateEnemies(dt);
    if (this.phase !== 'play') return;
    for (const enemy of this.enemies) {
      if (enemy.dead || !enemy.chapterRole) continue;
      if (enemy.chapterRole === 'charger' && this.charge?.enemyId === enemy.id) {
        this._advanceCharge(dt, enemy);
      } else if (enemy.chapterRole === 'charger' && enemy.nextAction <= this.time && enemy.frozenT <= 0 &&
                 !(this.exploration && (this.elite.spawned || this.rays.length))) {
        if (!this._startCharge(enemy)) enemy.nextAction = this.time + .4;
      } else if (enemy.chapterRole === 'summoner' && enemy.nextAction <= this.time) {
        const spawnedIds = this._growNeighbors(enemy, false);
        if (spawnedIds.length) this._event('chapterSummon', { enemyId: enemy.id, x: enemy.x, y: enemy.y, spawnedIds });
        enemy.nextAction = this.time + (spawnedIds.length ? 9 : 1);
      } else if (enemy.chapterRole === 'warden' && this.splitCount < 2 && enemy.hp <= enemy.maxHp * (2 - this.splitCount) / 3) {
        const spawnedIds = this._growNeighbors(enemy, true);
        if (spawnedIds.length) {
          this.splitCount++;
          this._event('chapterSplit', { enemyId: enemy.id, x: enemy.x, y: enemy.y, spawnedIds, split: this.splitCount });
        }
      }
      if (this.phase !== 'play') return;
    }
    this._updateCorridorRays(dt);
  }

  _tick(dt, input) {
    this.strideX = this.player.x;
    this.strideY = this.player.y;
    this.strideSeconds = dt;
    advanceChapterPacks(this, input);
    if (this.chapter === 2 && this.phase === 'play' && !this.finalSurge && this.time + dt >= 310) {
      this.finalSurge = true;
      this._applyWaveRules();
    }
    super._tick(dt, input);
  }

  _finish(phase) {
    this.rays = [];
    this.charge = null;
    super._finish(phase);
  }

  restart({ seed = this.seed, ...changes } = {}) {
    const fresh = new ChapterBattle({ ...this.chapterOptions, ...changes, seed, obstacles: this.obstacles });
    Object.assign(this, fresh);
    return this.snapshot();
  }

  chapterInfo() {
    const { title, objective, bossName } = chapters[this.chapter];
    return { number: this.chapter, title, objective, bossName,
      availableSchools: [...this.availableSchools], study: this.studyProgress(), experiment: { ...this.experiment },
      champions: this.champions.map(c => ({ ...c })), rays: this.rays.map(ray => ({ ...ray })), charge: this.charge && { ...this.charge } };
  }
  snapshot() {
    return { ...super.snapshot(), spellSlots: this.spellSlots, comboAwakened: this.spellSlots === 3, chapterInfo:this.chapterInfo() };
  }
}
