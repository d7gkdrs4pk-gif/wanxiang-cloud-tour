import { WizardBattle } from './simulation.js?v=w13';
import { BATTLE_RULES } from './rules.js?v=w05';
import { SPELLS, SPELL_ORDER, compileSpellChain } from './spells.js?v=w057a';

const waves = [
  { at: 0, label: '温室初醒', interval: 1.45, cap: 10, hp: 0, speed: 0, schools: 3 },
  { at: 75, label: '花影围拢', interval: 1.10, cap: 15, hp: 1, speed: .12, schools: 3 },
  { at: 155, label: '晶庭骚动', interval: .88, cap: 19, hp: 2, speed: .23, schools: 4 },
  { at: 225, label: '守卫将至', interval: .77, cap: 23, hp: 3, speed: .33, schools: 5 },
];
const bossAt = 255;
const boss = { ...BATTLE_RULES.elite, at: bossAt, hp: 100, speed: 1.08, radius: 1.3 };
const maxRank = 3;
function requiredXp(level) {
  const levelsGained = level - 1;
  return 19 + 5 * levelsGained + Math.floor(levelsGained ** 2 / 2);
}
const maxPassiveRank = 5;
const strideBonus = count => .08 * Math.min(maxPassiveRank, count);
const tempoBonus = count => .04 * Math.min(maxPassiveRank, count);
const utilityTitles = { vitality: '补帽花蜜', stride: '弹簧鞋跟', tempo: '节奏齿轮', focus: '杖芯磨砺' };

// Prospective rewards have their own seeded stream so reading the cards never
// changes the positions or order of upcoming monsters.
function rewardRandom(seed) {
  let state = (seed ^ 0x96e65407) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Each equipped rune contributes one rank's damage budget. At rank two that
// budget is shared between two real casters, even with only one mirror rune.
const mirrorStrength = [0, .40, .52, .64];
function mirrorCast(rank, runeCount) {
  const echoCount = runeCount > 0 ? Math.min(rank, 2) : 0;
  return { echoCount, echoShare: echoCount ? mirrorStrength[rank] * runeCount / echoCount : 0 };
}

function trainText(spellId, rank, slots = 3) {
  if (spellId === 'mirror') {
    const single = Math.round(mirrorCast(rank, 1).echoShare * 100);
    const double = Math.round(mirrorCast(rank, 2).echoShare * 100);
    return '装一枚镜像就有两位分身，各继承 ' + single + '% 伤害。装两枚时，每位继承 ' + double + '%。';
  }
  const special = {
    wind: '旋风转得更久，覆盖更宽。',
    fire: rank === 3 ? '火风每次施放最多可触发两次爆燃。' : '',
  };
  return '作主体时提高威力，作辅咒时也增强命中。' + (special[spellId] || '') + '当前可接入 ' + Math.min(rank, slots) + ' 枚。';
}

const learnText = {
  ice: '飞剑能冻结目标；接在其他法术后可给命中附冰。',
  fire: '发射爆裂火球；接在其他法术后可给命中附火。',
  wind: '放出追敌旋风；接在冰剑后形成剑轮，接在火球后形成火风。',
  lightning: '放出跳跃闪电；接在其他法术后让命中接出雷弧。',
  mirror: '召出一位分身，稍后复放组合，继承 40% 伤害。',
};

export class TrialBattle extends WizardBattle {
  constructor({ starter = 'ice', ...options } = {}) {
    super(options);
    this.starter = starter === 'fire' ? 'fire' : 'ice';
    this.ownedSpells = [this.starter];
    this.spellChain = [this.starter];
    this.spell = compileSpellChain(this.spellChain);
    this.route = this.starter;
    this.progress = {
      level: 1, xp: 0, nextXp: requiredXp(1), totalXp: 0, waveLabel: waves[0].label, championDefeated: false,
      ranks: Object.fromEntries(SPELL_ORDER.map(id => [id, Number(id === this.starter)])),
      choices: [], upgrades: [], usedChains: [], utility: { vitality: 0, stride: 0, tempo: 0, focus: 0 },
    };
    this.rewardRandom = rewardRandom(this.seed);
    this.castKeys = new Set();
    this.waveIndex = 0;
    this.championSpawned = false;
    this.rules = { ...BATTLE_RULES, version: 'W.06.2', elite: boss };
    this._applyWaveRules();
    this._updateWindRules();
    this._refreshCombo();
  }

  _applyWaveRules() {
    const wave = waves[this.waveIndex];
    this.progress.waveLabel = wave.label;
    this.rules.mobs = { ...BATTLE_RULES.mobs, initialCap: wave.cap + 1,
      initialInterval: wave.interval, finalInterval: wave.interval };
  }

  _updateWindRules() {
    const rank = Math.max(1, this.progress.ranks.wind);
    const wind = BATTLE_RULES.carriers.wind;
    this.rules.carriers = { ...BATTLE_RULES.carriers,
      wind: { ...wind, r: wind.r * (.76 + .08 * rank), life: wind.life * (.61 + .13 * rank) } };
  }

  _spawnMob(position, type) {
    // In a ward hunt, the pack director places the entire escort on a readable
    // flank. Timed battles keep their original small reinforcement trickle.
    if (this.elite?.spawned) {
      if (this.wardPaths) {
        if (!position) return false;
      } else if (this.enemies.filter(e => !e.elite && !e.dead).length >= 5) return false;
    }
    // The second wave increases the population cap from 10 to 15. Use its
    // first successful growth slot so an existing enemy never gains HP mid-hit.
    const spawnChampion = !this.elite?.spawned && this.waveIndex >= 1 && !this.championSpawned;
    const enemy = super._spawnMob(position, spawnChampion ? 'sprout' : type);
    if (enemy) {
      // The base constructor also creates three initial visitors through this method.
      const wave = waves[this.waveIndex ?? 0];
      enemy.hp = enemy.maxHp = (enemy.type === 'sprout' ? 5 : 4) + wave.hp;
      enemy.speed = (enemy.type === 'sprout' ? .64 : .76) + wave.speed;
      if (spawnChampion) {
        this.championSpawned = true;
        enemy.combatRank = 'elite';
        enemy.combatName = '晶冠菇卫';
        enemy.hp = enemy.maxHp = 24;
      }
    }
    return enemy;
  }

  _spawnElite() {
    if (!super._spawnElite()) return false;
    const guardian = this.enemies.find(enemy => enemy.id === this.elite.id);
    guardian.combatRank = 'boss';
    guardian.combatName = '花园守卫';
    return true;
  }

  maxCopies(id) {
    return Math.min(this.progress.ranks[id] || 0, id === 'mirror' ? 2 : maxRank);
  }

  _targets(origin, range) {
    const targets = super._targets(origin, range);
    if (targets[0]?.elite && this._focusEquippedIce()) {
      return [targets[0]];
    }
    return targets;
  }

  _focusEquippedIce() {
    return this.spell?.carrier === 'ice' && this.spell.counts.ice === this.spell.nodes.length &&
      this.progress?.ranks.ice >= 2;
  }

  setSpellChain(nodes) {
    if (this.phase !== 'play') return false;
    const compiled = compileSpellChain(nodes);
    if (!compiled || SPELL_ORDER.some(id => compiled.counts[id] > this.maxCopies(id))) {
      this.lastRejectReason = 'unearned-rune';
      return false;
    }
    return super.setSpellChain(nodes);
  }

  castInterval(nodes, tempoRank = this.progress.utility.tempo) {
    const carrier = nodes.find(id => id !== 'mirror') || 'mirror';
    const interval = (this.rules.carriers[carrier].interval + .30 * (nodes.length - 1)) * (1 - tempoBonus(tempoRank));
    // Even at maximum tempo, give the second echo its .65s release tick.
    return this.progress.ranks.mirror >= 2 && nodes.includes('mirror') ? Math.max(.65 + this.rules.maxStep, interval) : interval;
  }

  castModifiers(spell) {
    const carrier = spell.echo?.baseCarrier || spell.carrier;
    const ranks = this.progress.ranks;
    let power = 1 + .29 * (ranks[carrier] - 1);
    for (const id of SPELL_ORDER) {
      if (id !== carrier && id !== 'mirror' && spell.counts[id]) power += .1 * (ranks[id] - 1);
    }
    return { trialPower: power * (1 + .08 * this.progress.utility.focus), ...mirrorCast(ranks.mirror, spell.counts.mirror),
      fireLimit: ranks.fire === 3 ? 2 : 1 };
  }

  _payload(spell = this.spell, castId = null) {
    return { ...super._payload(spell, castId), ...this.castModifiers(spell) };
  }

  _payloadFrom(payload) {
    return { ...super._payloadFrom(payload), trialPower: payload.trialPower,
      echoShare: payload.echoShare, fireLimit: payload.fireLimit };
  }

  _scheduleMirrorEchoes(payload, runeCount, aimX, aimY) {
    if (payload.echoCount === 2) {
      // Free a finished caster's fade tail if a fast new pair needs its slot.
      this.mirrorEchoes = this.mirrorEchoes.filter(echo => !echo.released);
    }
    super._scheduleMirrorEchoes(payload, payload.echoCount, aimX, aimY);
  }

  _damageEnemy(enemy, amount, source, sourceId, origin, specialType, fields = {}) {
    const scale = (fields.trialPower ?? 1) * (fields.mirrorEchoId === undefined ? 1 : fields.echoShare ?? .4);
    // A lethal hit can remove the enemy before the next rendered snapshot.
    if (enemy?.combatRank) fields = { ...fields, combatRank: enemy.combatRank, combatName: enemy.combatName, maxHp: enemy.maxHp };
    const hit = super._damageEnemy(enemy, amount * scale, source, sourceId, origin, specialType, fields);
    if (hit.damage > 0 && hit.killed) {
      if (enemy.combatRank === 'elite') this.progress.championDefeated = true;
      const xp = enemy.elite ? 10 : enemy.type === 'sprout' ? 2 : 1;
      this.progress.totalXp += xp;
      this.progress.xp += xp;
    }
    return hit;
  }

  _explode(origin, sourceId, payload, level, damage) {
    if (payload.kind === 'tornado' || payload.kind === 'orbit') {
      const used = payload.trialBursts || 0;
      if (used >= payload.fireLimit) return;
      payload.trialBursts = used + 1;
    }
    super._explode(origin, sourceId, payload, level, damage);
  }

  _releaseAuto(auto, origin = this.player, isEcho = false) {
    const released = super._releaseAuto(auto, origin, isEcho);
    if (!released || isEcho) return released;
    const nodes = auto.payload.chain;
    const key = nodes.join('>');
    if (!this.castKeys.has(key)) {
      this.castKeys.add(key);
      this.progress.usedChains.push([...nodes]);
    }
    this._autoCooldown = this.castInterval(nodes) - this.rules.auto.windup;
    return released;
  }

  _hurtPlayer(amount, origin, source, sourceId) {
    const hurt = super._hurtPlayer(amount, origin, source, sourceId);
    if (hurt && this.phase === 'lost') this.result.cause = source;
    return hurt;
  }

  learningLimit() {
    const waveLimit = waves[this.waveIndex].schools;
    return this.progress.championDefeated ? Math.max(4, waveLimit) : waveLimit;
  }

  learningHint() {
    const limit = this.learningLimit();
    if (this.ownedSpells.length < limit) return '';
    if (limit === 3) return '击败晶冠菇卫或坚持到 2:35，升级可选第四种法术。';
    if (limit === 4) return '坚持到 3:45，升级可选第五种法术。';
    return '';
  }

  _utilityCard(key) {
    const p = this.progress, rank = p.utility[key] + 1;
    let title = utilityTitles[key], description;
    if (key === 'vitality') {
      description = '生命上限 ' + this.player.maxHp + ' → ' + (this.player.maxHp + 8) + '。立即回复至多 14 点生命。';
    } else if (key === 'focus') {
      description = '本局杖芯提供的法术威力加成从 ' + ((rank - 1) * 8) + '% 提高到 ' + (rank * 8) + '%。';
    } else {
      title += ' · ' + rank + '/' + maxPassiveRank;
      if (key === 'stride') {
        const speed = this.rules.player.speed * (1 + strideBonus(rank));
        description = '移动速度 ' + this.player.speed.toFixed(2) + ' → ' + speed.toFixed(2) + ' 米/秒。';
      } else {
        description = '当前组合的施法间隔 ' + this.castInterval(this.spellChain).toFixed(2)
          + ' → ' + this.castInterval(this.spellChain, rank).toFixed(2) + ' 秒。';
      }
    }
    return { id: p.level + ':utility:' + key, kind: 'utility', key, title, description };
  }

  _applyUtility(key) {
    const utility = this.progress.utility;
    utility[key]++;
    if (key === 'stride') this.player.speed = this.rules.player.speed * (1 + strideBonus(utility.stride));
    if (key === 'vitality') {
      this.player.maxHp += 8;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 14);
    }
  }

  passiveTreasureLabel(passive) {
    const rank = this.progress.utility[passive];
    if (rank >= maxPassiveRank) return utilityTitles[passive] + '已满 · 杖芯磨砺 · 法术威力 +8%';
    return utilityTitles[passive] + ' · ' + (rank + 1) + '/' + maxPassiveRank;
  }

  grantPassiveTreasure(passive) {
    const p = this.progress;
    const reward = this.passiveTreasureLabel(passive);
    const key = p.utility[passive] < maxPassiveRank ? passive : 'focus';
    this._applyUtility(key);
    // Pickups can coincide with a level. Update that choice without rerolling the player's other cards.
    const card = p.choices.findIndex(choice => choice.kind === 'utility' && choice.key === key);
    if (card !== -1) {
      if (key === passive && p.utility[key] === maxPassiveRank) {
        if (p.choices.some(choice => choice.key === 'focus')) p.choices.splice(card, 1);
        else p.choices[card] = this._utilityCard('focus');
      } else p.choices[card] = this._utilityCard(key);
    }
    return reward;
  }

  grantTempoTreasure() {
    return this.grantPassiveTreasure('tempo');
  }

  _offerChoices({ rankCap = maxRank, openingSchool, preferredTraining } = {}) {
    const p = this.progress;
    const newSpells = this.ownedSpells.length < this.learningLimit()
      ? SPELL_ORDER.filter(id => p.ranks[id] === 0)
      : [];
    const trainable = this.ownedSpells.filter(id => p.ranks[id] < rankCap);
    const availableUtilities = ['vitality'];
    if (p.utility.stride < maxPassiveRank) availableUtilities.push('stride');
    if (p.utility.tempo < maxPassiveRank) availableUtilities.push('tempo');
    if (availableUtilities.length < 3) availableUtilities.push('focus');
    const choices = [];
    const offerSpell = (pool, kind, preferred) => {
      if (!pool.length) return;
      const preferredIndex = pool.indexOf(preferred);
      const index = preferredIndex >= 0 ? preferredIndex : Math.floor(this.rewardRandom() * pool.length);
      const [spellId] = pool.splice(index, 1);
      const rank = p.ranks[spellId] + 1;
      choices.push({ id: p.level + ':' + kind + ':' + spellId, kind, spellId,
        title: kind === 'learn' ? '习得' + SPELLS[spellId].name : SPELLS[spellId].name + ' · ' + rank + ' 阶',
        description: kind === 'learn' ? learnText[spellId] : trainText(spellId, rank, this.spellSlots) });
    };
    const offerUtility = () => {
      const index = Math.floor(this.rewardRandom() * availableUtilities.length);
      choices.push(this._utilityCard(availableUtilities.splice(index, 1)[0]));
    };
    offerSpell(newSpells, 'learn', openingSchool);
    if (openingSchool) offerSpell(newSpells, 'learn');
    const active = trainable.filter(id => this.spellChain.includes(id));
    if (active.length && !trainable.includes(preferredTraining)) {
      offerSpell(active, 'train');
      trainable.splice(trainable.indexOf(choices.at(-1).spellId), 1);
    } else offerSpell(trainable, 'train', preferredTraining);
    if (choices.length < 3) offerUtility();
    while (choices.length < 3) {
      if (newSpells.length) offerSpell(newSpells, 'learn');
      else if (trainable.length) offerSpell(trainable, 'train');
      else if (availableUtilities.length) offerUtility();
      else break;
    }
    p.choices = choices;
    this.phase = 'upgrade';
    this.player.moving = false;
    this._refreshCombo();
  }

  _checkLevel() {
    const p = this.progress;
    if (this.phase !== 'play' || p.xp < p.nextXp) return;
    p.xp -= p.nextXp;
    p.level++;
    p.nextXp = requiredXp(p.level);
    this._offerChoices();
  }

  chooseUpgrade(id) {
    if (this.phase !== 'upgrade') return false;
    const p = this.progress;
    const choice = p.choices.find(option => option.id === id);
    if (!choice) return false;
    if (choice.kind === 'utility') {
      this._applyUtility(choice.key);
    } else {
      p.ranks[choice.spellId]++;
      if (choice.spellId === 'mirror' && this._pendingAuto?.spell.counts.mirror) {
        // A paused windup releases with the new rank. Echoes of an already
        // released spell keep their captured share and original cast IDs.
        Object.assign(this._pendingAuto.payload, this.castModifiers(this._pendingAuto.spell));
      }
      if (choice.kind === 'learn') this.ownedSpells.push(choice.spellId);
      if (choice.spellId === 'wind') this._updateWindRules();
    }
    p.upgrades.push({ ...choice, level: p.level, time: this.time });
    p.choices = [];
    this.phase = 'play';
    this._refreshCombo();
    this._checkLevel();
    return true;
  }

  _tick(dt, input) {
    if (this.phase === 'upgrade') return;
    if (this.phase === 'play' && this.waveIndex + 1 < waves.length && this.time + dt >= waves[this.waveIndex + 1].at) {
      this.waveIndex++;
      this._applyWaveRules();
    }
    super._tick(dt, input);
    this._checkLevel();
  }

  retire() {
    if (this.phase !== 'play') return false;
    this._finish('retired');
    return true;
  }

  restart({ seed = this.seed, starter = this.starter } = {}) {
    const fresh = new TrialBattle({ seed, starter, obstacles: this.obstacles });
    Object.assign(this, fresh);
    return this.snapshot();
  }

  snapshot() {
    return { ...super.snapshot(), progress: structuredClone(this.progress), starter: this.starter };
  }
}
