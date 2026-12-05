import {forecastFoot} from './encounter-aim.js?v=w17';
import { WindChapterBattle } from './wind-battle.js?v=w192';
import { compileSpellChain } from './spells.js?v=w057a';

const relics = [
  { id: 'prism', title: '回声棱镜', description: '本局分身的复放伤害提高 35%。每一位分身都会受益。' },
  { id: 'pendulum', title: '护心钟摆', description: '分身命中时为你套上一层护盾，抵挡一次伤害。破盾 10 秒后，分身再次命中可补盾。' },
];
// Applies to ordinary tower packs, reinforcements and their population cap.
const towerMobShare = .81;
const waves = [
  { at: 0, label: '初声试钟', cap: 24, interval: 1.33 },
  { at: 75, label: '铜面列阵', cap: 28, interval: 1.13 },
  { at: 155, label: '司钟出巡', cap: 33, interval: 1.02 },
  { at: 225, label: '镜廊合奏', cap: 36, interval: .92 },
  { at: 380, label: '暮钟追影', cap: 38, interval: .87 },
];
const openingChimes = [8, 45];
const schoolIds = ['ice', 'wind', 'fire', 'lightning', 'mirror'];
const midbossAt = 180, kingAt = 490;
const innerRadius = .85;
const EPS = 1e-7;

export class MirrorChapterBattle extends WindChapterBattle {
  constructor({ seed, obstacles, comboAwakened = false, campaignStudy = false } = {}) {
    super({ seed, obstacles, starter: 'ice', mirrorUnlocked: true, comboAwakened, campaignStudy });
    this.chapter = 3;
    this.rules = { ...this.rules, version: 'W.08',
      elite: { ...this.rules.elite, at: kingAt, hp: 152, speed: 1.12 } };
    this.availableSchools = [...schoolIds];
    this.ownedSpells = campaignStudy && this.spellSlots === 3 ? ['ice', 'mirror', 'lightning'] : ['ice', 'mirror'];
    for (const id of this.ownedSpells) this.progress.ranks[id] = 1;
    this.spellChain = [...this.ownedSpells];
    this.spell = compileSpellChain(this.spellChain);
    this.champions = [{ kind: 'bell-keeper', name: '双面司钟', id: null, spawned: false, defeated: false }];
    this.championSpawned = true; // The bell-keeper has a reserved growth slot.
    this.experiment = { id: 'echo-strike', label: '让分身的三次复放各自命中敌人', target: 3, current: 0, done: false };
    this.echoSources = new Set();
    this.rings = [];
    this.chimeIndex = 0;
    this.nextMidbossAttempt = midbossAt;
    this.pendingRelic = false;
    this.relic = null;
    this.shield = false;
    this.rearmAt = 0;
    this.wave = 0;
    this._applyWaveRules();
    this._refreshCombo();
  }

  _applyWaveRules() {
    if (this.chapter !== 3) return super._applyWaveRules();
    const wave = waves[this.wave];
    this.progress.waveLabel = wave.label;
    const share = this.exploration ? towerMobShare : 1;
    const cap = this.exploration ? 31 + Math.round(1.5 * this.exploration.destroyed) : wave.cap;
    const interval = wave.interval / share;
    this.rules.mobs = { ...this.rules.mobs, initialCap: Math.round(cap * share) + 2,
      rankShare: share, initialInterval: interval, finalInterval: interval };
  }

  _spawnMob(position, type) {
    if (this.chapter !== 3) return super._spawnMob(position, type);
    // Leave most of a rank for fragile mirror motes. Dense armored escorts
    // can pin a caster against the rim during the keeper's moving rings.
    if (!position && !this.elite.spawned) {
      const guards = this.enemies.filter(e => !e.dead && !e.packMember && !e.combatRank).length;
      if (guards >= [6, 7, 8, 9, 10][this.wave]) return false;
    }
    const escortLimit = this.exploration ? this.rules.mobs.initialCap - 2 :
      this.champions[0].spawned && !this.champions[0].defeated ? 6 : waves[this.wave].cap;
    if (this.enemies.filter(e => !e.dead && !e.elite).length >= escortLimit) return false;
    return super._spawnMob(position, type);
  }

  _spawnKeeper() {
    if (this.champions[0].spawned || this.time + EPS < this.nextMidbossAttempt) return;
    this.nextMidbossAttempt = this.time + .4;
    const keeper = super._spawnMob(null, 'sprout');
    if (!keeper) return;
    Object.assign(keeper, { combatRank: 'elite', combatName: '双面司钟', chapterRole: 'bell-keeper',
      hp: 58, maxHp: 58, speed: 1.05, nextChime: this.time + .8 });
    this._markChampion(0, keeper);
  }

  _spawnElite() {
    if (!this.relic || !super._spawnElite()) return false;
    const king = this.enemies.find(enemy => enemy.id === this.elite.id);
    Object.assign(king, { combatName: '失拍钟王', chapterRole: 'bell-king', nextChime: this.time + .8,
      // The king uses concentric waves in place of the garden guardian's stomp.
      attackCooldown: Number.MAX_SAFE_INTEGER });
    return true;
  }

  _offerChoices() {
    super._offerChoices();
    if (this.relic === 'prism') {
      const train = this.progress.choices.find(choice => choice.kind === 'train' && choice.spellId === 'mirror');
      if (train) train.description += '回声棱镜额外提高这些基础伤害的 35%。';
    }
  }

  _checkLevel() {
    if (this.pendingRelic && this.phase === 'play') {
      this.pendingRelic = false;
      this.phase = 'upgrade';
      this.player.moving = false;
      this.progress.choices = relics.map(relic => ({ ...relic, key: relic.id, kind: 'relic' }));
      this._refreshCombo();
      return;
    }
    super._checkLevel();
  }

  chooseUpgrade(id) {
    if (this.phase !== 'upgrade' || this.progress.choices[0]?.kind !== 'relic') return super.chooseUpgrade(id);
    const relic = this.progress.choices.find(choice => choice.id === id);
    if (!relic || this.relic) return false;
    this.relic = relic.id;
    this.progress.choices = [];
    this.progress.upgrades.push({ ...relic, time: this.time, level: this.progress.level });
    this.phase = 'play';
    this._event('relicChosen', { relic: relic.id, title: relic.title });
    this._refreshCombo();
    this._checkLevel(); // A simultaneous XP level-up is still earned.
    return true;
  }

  castModifiers(spell) {
    const values = super.castModifiers(spell);
    if (this.relic === 'prism') values.echoShare *= 1.35;
    return values;
  }

  _damageEnemy(enemy, amount, source, sourceId, origin, specialType, fields = {}) {
    const hit = super._damageEnemy(enemy, amount, source, sourceId, origin, specialType, fields);
    if (hit.damage > 0 && fields.mirrorEchoId !== undefined) {
      if (!this.experiment.done) {
        this.echoSources.add(fields.mirrorEchoId);
        this._setExperiment(this.echoSources.size);
      }
      if (this.phase === 'play' && this.relic === 'pendulum' && !this.shield && this.time >= this.rearmAt) {
        this.shield = true;
        this._event('bellGuard', { x: this.player.x, y: this.player.y, mirrorEchoId: fields.mirrorEchoId });
      }
    }
    if (hit.killed && enemy.chapterRole === 'bell-keeper') {
      this.pendingRelic = true;
      this.rings = this.rings.filter(ring => ring.ownerId !== enemy.id);
    }
    return hit;
  }

  _hurtPlayer(amount, origin, source, sourceId) {
    if (this.shield && this.phase === 'play' && amount > 0 && this.player.invulnT <= EPS) {
      this.shield = false;
      this.rearmAt = this.time + 10;
      this.player.invulnT = this.rules.player.iframe;
      this._event('bellBlock', { x: this.player.x, y: this.player.y, source, sourceId, absorbed: amount });
      return true;
    }
    return super._hurtPlayer(amount, origin, source, sourceId);
  }

  _scheduleChime(ownerId, center, maxRadius, damage, beat = 1, delay = 0, recenterOnWarning = false) {
    this.rings.push({ recenterOnWarning, id: ++this._id, ownerId, x: center.x, y: center.y, maxRadius, halfWidth: .17,
      minRadius: innerRadius, radius: innerRadius, damage, beat, phase: 'queued', progress: 0, hit: false,
      warnAt: this.time + delay, strikeAt: this.time + delay + 1.1, speed: ownerId === 0 ? 2.5 : 3.1 });
  }

  _updateChimes() {
    for (const ring of this.rings) {
      if (this.time + EPS < ring.warnAt) continue;
      if (ring.phase === 'queued') {
        if (ring.recenterOnWarning) {
          // Read the escape from beat two, then commit to the new clock face.
          const king = this.enemies.find(e=>e.id===ring.ownerId && !e.dead);
          if (king) {
            const mark = forecastFoot(this,.78);
            const center = this._legalPoint(king.x+(mark.x-king.x)*.62,king.y+(mark.y-king.y)*.62,.15);
            ring.x=center.x; ring.y=center.y; ring.relocked=true;
          }
        }
        ring.phase = 'warning';
        this._event('bellWarning', { ringId: ring.id, ownerId: ring.ownerId, x: ring.x, y: ring.y,
          beat: ring.beat, relocked:Boolean(ring.relocked), maxRadius: ring.maxRadius, releaseAt: ring.strikeAt }, ring.strikeAt - ring.warnAt);
      }
      if (this.time + EPS < ring.strikeAt) {
        ring.progress = (this.time - ring.warnAt) / (ring.strikeAt - ring.warnAt);
        continue;
      }
      if (ring.phase === 'warning') {
        ring.phase = 'expanding';
        this._event('bellStrike', { ringId: ring.id, ownerId: ring.ownerId, x: ring.x, y: ring.y, beat: ring.beat });
      }
      const prior = ring.radius;
      ring.radius = Math.min(ring.maxRadius, innerRadius + (this.time - ring.strikeAt) * ring.speed);
      ring.progress = (ring.radius - innerRadius) / (ring.maxRadius - innerRadius);
      const distance = Math.hypot(this.player.x - ring.x, this.player.y - ring.y);
      const margin = ring.halfWidth + this.player.r;
      if (!ring.hit && distance >= prior - margin && distance <= ring.radius + margin) {
        ring.hit = this._hurtPlayer(ring.damage, ring, 'bell-wave', ring.id);
        if (this.phase !== 'play') return;
      }
    }
    this.rings = this.rings.filter(ring => ring.radius < ring.maxRadius);
  }

  _updateEnemies(dt) {
    this._spawnKeeper();
    super._updateEnemies(dt);
    if (this.phase !== 'play') return;
    if (this.time + EPS >= openingChimes[this.chimeIndex]) {
      const side = this.chimeIndex++ === 0 ? 1 : -1;
      // Mark the ground once. Moving after the cue leaves the mark behind.
      const center = this._legalPoint(this.player.x + side * 1.75, this.player.y, .12);
      this._scheduleChime(0, center, 3.4, 4);
    }
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.nextChime === undefined || this.time < enemy.nextChime) continue;
      const isKing = enemy.chapterRole === 'bell-king';
      if (Math.hypot(this.player.x - enemy.x, this.player.y - enemy.y) > (isKing && this.regentPressure ? 8 : 6.8)) continue;
      if (isKing && this.regentPressure) {
        const downbeat=enemy.hp<=enemy.maxHp*.55;
        this._scheduleChime(enemy.id,enemy,5.75,13);
        const mark=forecastFoot(this,1.25);
        const dx=this.player.x-enemy.x,dy=this.player.y-enemy.y;
        const bearing=Math.atan2(dy,dx),side=enemy.echoSide ?? 1;
        // Leave the first eye and its echo at different points. A stationary
        // player on the king is struck by the echo; either eye is still safe.
        const echo=this._legalPoint(mark.x+1.65*Math.cos(bearing+side*.55),mark.y+1.65*Math.sin(bearing+side*.55),.15);
        enemy.echoSide=-side;
        this._scheduleChime(enemy.id,echo,3.6,10,2,.88);
        if(downbeat)this._scheduleChime(enemy.id,enemy,5.4,13,3,2.06,true);
        enemy.nextChime=this.time+(downbeat?6.0:5.35);
        continue;
      }
      this._scheduleChime(enemy.id, enemy, isKing ? 5.5 : 4.5, isKing ? 11 : 7);
      if (isKing) this._scheduleChime(enemy.id, enemy, 5.5, 11, 2, 1.15);
      enemy.nextChime = this.time + (isKing ? 6.6 : 7.5);
    }
    this._updateChimes();
  }

  _tick(dt, input) {
    if (this.phase === 'play' && this.wave + 1 < waves.length && this.time + dt >= waves[this.wave + 1].at) {
      this.wave++;
      this._applyWaveRules();
    }
    super._tick(dt, input);
  }

  _finish(phase) {
    this.rings = [];
    this.shield = false;
    super._finish(phase);
  }

  restart({ seed = this.seed } = {}) {
    Object.assign(this, new MirrorChapterBattle({ ...this.chapterOptions, seed, obstacles: this.obstacles }));
    return this.snapshot();
  }

  chapterInfo() {
    return {
      number: 3, title: '倒影钟楼', bossName: '失拍钟王', objective: '击败失拍钟王，让钟楼重新合拍',
      availableSchools: [...this.availableSchools], study: this.studyProgress(), experiment: { ...this.experiment },
      champions: this.champions.map(chief => ({ ...chief })), charge: null,
      tower: { relic: this.relic, shield: this.shield, echoHits: this.experiment.current,
        rings: this.rings.filter(ring => ring.phase !== 'queued').map(ring => ({ ...ring })) },
    };
  }
}
