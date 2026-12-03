const forkDamageShare = .85;
const forkTargetLimit = normalTargetLimit => normalTargetLimit - 1;
const minAngleCosine = Math.cos(Math.PI / 3);

function secondProngTarget(candidates, first, origin) {
  const ax = first.x - origin.x, ay = first.y - origin.y;
  const length = Math.hypot(ax, ay);
  let alternate = null;
  for (const enemy of candidates) {
    if (enemy.id === first.id || Math.hypot(enemy.x - first.x, enemy.y - first.y) < 1.15) continue;
    const bx = enemy.x - origin.x, by = enemy.y - origin.y;
    const lengths = length * Math.hypot(bx, by);
    if (lengths < 1e-6 || ax * bx + ay * by > minAngleCosine * lengths) continue;
    // Prefer a group across the screen. When enemies approach from above and
    // below, two sufficiently different bearings can still use both prongs.
    if (ax * bx <= 0) return enemy;
    alternate ??= enemy;
  }
  return alternate;
}

function emptyForkStats() {
  return { casts: 0, splitCasts: 0, branchHits: 0 };
}

export function withForkedTip(Base) {
  return class extends Base {
    constructor({ staffTip = 'plain', ...options } = {}) {
      super(options);
      this.staffTip = staffTip === 'fork' ? 'fork' : 'plain';
      this.equipmentFork = emptyForkStats();
    }

    forkProfile(spell = this.spell) {
      const carrier = spell.echo?.baseCarrier ?? spell.carrier;
      if (this.staffTip !== 'fork' || carrier !== 'lightning' || spell.counts.wind) return null;
      const normalTargetLimit = 3 + spell.counts.lightning - 1;
      return { damageScale: forkDamageShare, maxTargetsPerBranch: forkTargetLimit(normalTargetLimit) };
    }

    _startChain(target, payload, maxTargets, damage, skipFirst = false, suppressFire = false, caster = this.player) {
      if (this.staffTip !== 'fork' || payload.carrier !== 'lightning' || payload.windForm || skipFirst) {
        return super._startChain(target, payload, maxTargets, damage, skipFirst, suppressFire, caster);
      }
      // One contact set per physical caster. An echo gets its own release,
      // damage share, origin and targets through the ordinary mirror pipeline.
      const contacts = new Set();
      const discharge = (enemy, branch) => super._startChain(enemy,
        { ...payload, forkBranch: branch, forkContacts: contacts }, forkTargetLimit(maxTargets),
        damage * forkDamageShare, false, suppressFire, caster);
      const first = discharge(target, 0);
      if (!first) return;
      this.equipmentFork.casts++;
      if (this.phase === 'play') {
        const second = secondProngTarget(this._targets(caster), target, caster);
        if (second && discharge(second, 1)) this.equipmentFork.splitCasts++;
      }
      return first;
    }

    _chainHit(chain) {
      if (!chain.forkContacts) return super._chainHit(chain);
      // Both first contacts can originate outside jump range. Later hops
      // exclude everyone either prong has already hit, even if targets move.
      if (chain.index > 0) {
        for (const id of chain.forkContacts) chain.visited.add(id);
      }
      const before = this.stats.chainHits;
      super._chainHit(chain);
      if (this.stats.chainHits === before) return;
      for (const id of chain.visited) chain.forkContacts.add(id);
      this.equipmentFork.branchHits++;
      if (this.chapter === 2) {
        const sealHits = this.exploration?.seals.filter(seal => chain.forkContacts.has(seal.id)).length || 0;
        this._setExperiment(chain.forkContacts.size - sealHits);
      }
    }

    _payloadFrom(payload) {
      const fields = super._payloadFrom(payload);
      if (payload.forkBranch === undefined) return fields;
      return { ...fields, forkTip: true, forkBranch: payload.forkBranch, fromCaster: payload.index === 0 };
    }

    restart({ staffTip = this.staffTip, ...options } = {}) {
      super.restart(options);
      this.staffTip = staffTip === 'fork' ? 'fork' : 'plain';
      this.equipmentFork = emptyForkStats();
      return this.snapshot();
    }

    snapshot() {
      return { ...super.snapshot(), staffTip: this.staffTip, equipmentFork: { ...this.equipmentFork } };
    }
  };
}
