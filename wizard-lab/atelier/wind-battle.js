import { ChapterBattle } from './chapter-battle.js?v=w081';
import { windFormFor, windProfile } from './wind-forms.js?v=w071';

const newAreas = new Set(['frost-front', 'gale-lance', 'storm-cloud', 'ember-stream']);

// Travelling spells keep their bearing at release. A curved wing or a wide
// strip can brush the side of a pot, but cannot deal damage through its centre.
function clearLine(obstacles, from, target) {
  const dx = target.x - from.x, dy = target.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  return obstacles.every(rock => {
    const t = Math.max(0, Math.min(1, ((rock.x - from.x) * dx + (rock.y - from.y) * dy) / (lengthSquared || 1)));
    const ox = from.x + t * dx - rock.x, oy = from.y + t * dy - rock.y;
    return ox * ox + oy * oy >= rock.r * rock.r;
  });
}

export class WindChapterBattle extends ChapterBattle {
  constructor(options = {}) {
    super(options);
    this.rules = { ...this.rules, version: 'W.07.1' };
  }

  _payload(spell = this.spell, castId = null) {
    const p = super._payload(spell, castId);
    const windForm = windFormFor(p.chain);
    return windForm ? { ...p, windForm } : p;
  }

  _payloadFrom(p) {
    const fields = super._payloadFrom(p);
    if (p.windForm) fields.windForm = p.windForm;
    if (p.windAreaId !== undefined) {
      fields.areaId = p.windAreaId;
      fields.pulseIndex = p.pulseIndex;
    }
    return fields;
  }

  _spawnArea(kind, payload, rule, target, index, count, origin = this.player) {
    if (!newAreas.has(payload.windForm)) return super._spawnArea(kind, payload, rule, target, index, count, origin);
    if (this.areas.length >= this.rules.maxAreas) return;
    const profile = windProfile(payload.chain, this.progress.ranks, this.rules.carriers);
    const cloud = profile.form === 'storm-cloud';
    const id = ++this._id;
    const a = { ...payload, ...profile, id, windAreaId: id, kind: profile.form,
      x: cloud ? target.x : origin.x, y: cloud ? target.y : origin.y,
      fromX: origin.x, fromY: origin.y, dirX: origin.dirX, dirY: origin.dirY,
      age: 0, life: cloud ? profile.life : profile.reach / profile.speed,
      r: profile.radius ?? profile.halfWidth ?? profile.baseWidth, speed: profile.speed ?? 0,
      halfWidth: profile.halfWidth ?? profile.baseWidth, trailLength: 0,
      rotation: 0, blades: [], bladeCount: 0, lastHit: new Map(), contacts: 0,
      pulseIndex: -1, nextPulse: .24, sideEffectStamp: -1, lastArcX: origin.x, lastArcY: origin.y };
    this.areas.push(a);
    this.stats.maxAreas = Math.max(this.stats.maxAreas, this.areas.length);
    if (a.kind === 'gale-lance') this.stats.chainCasts++;
    this._event('spellArea', { ...this._payloadFrom(a), x: a.x, y: a.y, areaKind: a.kind, r: a.r, life: a.life }, .4);
    return a;
  }

  _explode(origin, sourceId, payload, level, damage) {
    if (payload.windAreaId !== undefined) {
      const owner = this.areas.find(a => a.id === payload.windAreaId);
      if (!owner || (owner.trialBursts || 0) >= owner.fireLimit) return;
      owner.trialBursts = (owner.trialBursts || 0) + 1;
    }
    super._explode(origin, sourceId, payload, level, damage);
  }

  _updateAreas(dt) {
    // Re-equipping clears every area. The remaining simultaneous areas always
    // belong to the same elemental form, including its delayed mirror casts.
    if (!newAreas.has(this.areas[0]?.kind)) return super._updateAreas(dt);
    for (const area of this.areas) {
      area.age += dt;
      if (area.configVersion !== this.configVersion || area.age >= area.life) {
        area.dead = true;
        continue;
      }
      if (area.kind === 'storm-cloud') {
        this._stormPulse(area);
      } else {
        this._advanceWindFront(area, dt);
      }
      if (this.phase !== 'play') break;
    }
    this.areas = this.areas.filter(a => !a.dead);
  }

  _stormPulse(a) {
    if (a.age < a.nextPulse) return;
    a.nextPulse += a.cadence;
    a.pulseIndex++;
    const within = this.enemies.filter(e => !e.dead && Math.hypot(e.x - a.x, e.y - a.y) <= a.r + e.r);
    within.sort((u, v) => Math.hypot(u.x - a.x, u.y - a.y) - Math.hypot(v.x - a.x, v.y - a.y) || u.id - v.id);
    if (within.length) this._startChain(within[0], a, a.maxContacts, a.baseDamage, false, false, a);
    this.stats.areaPulses++;
  }

  _advanceWindFront(a, dt) {
    const advance = a.speed * dt;
    const x = a.x + a.dirX * advance, y = a.y + a.dirY * advance;
    if (!this.terrainLegal(x, y, .07)) { a.dead = true; return; }
    a.x = x; a.y = y;
    const travel = Math.hypot(x - a.fromX, y - a.fromY);
    if (a.kind === 'frost-front') {
      a.halfWidth = a.baseWidth + (a.fullWidth - a.baseWidth) * Math.min(1, travel / 4);
      a.r = a.halfWidth;
    } else if (a.kind === 'ember-stream') {
      a.trailLength = Math.min(a.maxTrail, travel);
    }
    const hits = [];
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const prior = a.lastHit.get(enemy.id);
      if (prior && (a.kind !== 'ember-stream' || prior.count >= 2 || this.time < prior.time + a.cadence)) continue;
      const dx = enemy.x - x, dy = enemy.y - y;
      const along = dx * a.dirX + dy * a.dirY;
      const across = Math.abs(dx * a.dirY - dy * a.dirX);
      if (across > a.halfWidth + enemy.r) continue;
      let back = -advance, front = 0;
      if (a.kind === 'frost-front') {
        const curve = a.bend * Math.min(1, across / a.halfWidth) ** 2;
        back -= a.halfDepth + curve;
        front = a.halfDepth - curve;
      } else if (a.kind === 'ember-stream') {
        back = -a.trailLength;
      }
      if (along < back - enemy.r || along > front + enemy.r) continue;
      if (!clearLine(this.obstacles, { x: a.fromX, y: a.fromY }, enemy)) continue;
      hits.push({ enemy, along });
    }
    if (!hits.length) return;
    hits.sort((u, v) => u.along - v.along || u.enemy.id - v.enemy.id);
    a.pulseIndex++;
    for (const { enemy } of hits) {
      if (enemy.dead) continue;
      const previous = a.lastHit.get(enemy.id);
      a.lastHit.set(enemy.id, { time: this.time, count: (previous?.count || 0) + 1 });
      if (a.kind === 'gale-lance') {
        this._pierceWithLightning(a, enemy);
      } else {
        // A third rune can proc its elemental secondary once per advancing
        // contact group; the fire budget is shared by the whole physical cast.
        const first = a.sideEffectStamp !== a.pulseIndex;
        a.sideEffectStamp = a.pulseIndex;
        this._resolveHit(enemy, a.kind, a.id, a, a, a.baseDamage,
          { areaId: a.id, pulseIndex: a.pulseIndex }, first, first);
      }
      if (a.dead || this.phase !== 'play') break;
    }
    this.stats.areaPulses++;
  }

  _pierceWithLightning(a, target) {
    const from = { x: a.lastArcX, y: a.lastArcY };
    const fields = { ...this._payloadFrom(a), index: a.contacts, fromCaster: a.contacts === 0, fromX: from.x, fromY: from.y };
    const hit = this._damageEnemy(target, a.baseDamage, 'lightning', a.id, from, 'chainHit', fields);
    if (!hit.damage) return;
    a.contacts++;
    this.stats.chainHits++;
    a.lastArcX = target.x; a.lastArcY = target.y;
    this._freeze(target, a);
    if (a.mods.fire) this._explode(target, a.id, a, a.mods.fire, a.baseDamage);
    if (this.chapter === 2) this._setExperiment(a.contacts);
    if (a.contacts >= a.maxContacts) a.dead = true;
  }

  restart({ seed = this.seed, ...changes } = {}) {
    const fresh = new WindChapterBattle({ ...this.chapterOptions, ...changes, seed, obstacles: this.obstacles });
    Object.assign(this, fresh);
    return this.snapshot();
  }
}
