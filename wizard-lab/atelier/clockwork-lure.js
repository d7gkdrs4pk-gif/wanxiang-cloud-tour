const duration = 5;
const radius = 5.5;
const throwDistance = 1.55;

function freshLure(enabled) {
  return {enabled, charges: enabled ? 1 : 0, active: null, deployed: 0, attracted: new Set()};
}

function landingPoint(battle) {
  const p = battle.player;
  let x = p.x, y = p.y;
  // Stop on the near side of a solid prop, even when casting up against it.
  for (let step = 1; step <= 16; step++) {
    const distance = throwDistance * step / 16;
    const nx = p.x + distance * p.dirX, ny = p.y + distance * p.dirY;
    if (!battle.terrainLegal(nx, ny, p.r)) break;
    x = nx;
    y = ny;
  }
  return {x, y};
}

function canApproach(enemy, frog, obstacles) {
  const dx = frog.x - enemy.x, dy = frog.y - enemy.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq > radius * radius) return false;
  // The ground creatures can approach along this segment with their full body.
  // Do not keep one steering into the back of a closed sluice for five seconds.
  return obstacles.every(o => {
    const along = lengthSq ? ((o.x - enemy.x) * dx + (o.y - enemy.y) * dy) / lengthSq : 0;
    const t = Math.max(0, Math.min(1, along));
    const ox = enemy.x + dx * t - o.x, oy = enemy.y + dy * t - o.y;
    return ox * ox + oy * oy >= (enemy.r + o.r) ** 2;
  });
}

export function withClockworkLure(Base) {
  return class extends Base {
    constructor(options = {}) {
      super(options);
      this.clockworkLure = freshLure(options.lureEnabled !== false);
    }

    deployLure() {
      const lure = this.clockworkLure;
      if (this.phase !== 'play' || !lure.enabled || !lure.charges || lure.active) return false;
      const point = landingPoint(this);
      const frog = {id: ++this._id, ...point, bornAt: this.time, targets: []};
      lure.charges--;
      lure.deployed++;
      lure.active = frog;
      this._event('lurePlaced', {lureId: frog.id, ...point, radius, life: duration,
        fromX: this.player.x, fromY: this.player.y}, .5);
      return true;
    }

    _enemyChaseTarget(enemy) {
      const lure = this.clockworkLure;
      const frog = lure?.active;
      if (frog && !enemy.elite && !enemy.combatRank && !enemy.chapterRole &&
          enemy.frozenT <= 0 && canApproach(enemy, frog, this.obstacles)) {
        frog.targets.push(enemy);
        if (!lure.attracted.has(enemy.id)) {
          lure.attracted.add(enemy.id);
          this._event('lureAttracted', {lureId: frog.id, enemyId: enemy.id,
            x: frog.x, y: frog.y, enemyX: enemy.x, enemyY: enemy.y}, .55);
        }
        return frog;
      }
      return super._enemyChaseTarget(enemy);
    }

    _updateEnemies(dt) {
      const frog = this.clockworkLure?.active;
      if (frog) {
        frog.targets.length = 0;
        if (this.time + 1e-8 >= frog.bornAt + duration) {
          this._event('lureExpired', {lureId: frog.id, x: frog.x, y: frog.y}, .4);
          this.clockworkLure.active = null;
        }
      }
      super._updateEnemies(dt);
    }

    _finish(phase) {
      super._finish(phase);
      this.clockworkLure.active = null;
    }

    restart(options = {}) {
      this.clockworkLure = freshLure(options.lureEnabled ?? this.clockworkLure.enabled);
      super.restart(options);
      return this.snapshot();
    }

    snapshot() {
      const snapshot = super.snapshot(), lure = this.clockworkLure;
      const frog = lure.active;
      const age = frog ? this.time - frog.bornAt : 0;
      snapshot.lure = {enabled: lure.enabled, charges: lure.charges, deployed: lure.deployed, attractedCount: lure.attracted.size,
        active: frog && {id: frog.id, x: frog.x, y: frog.y, age, remaining: Math.max(0, duration - age),
          duration, radius, targetIds: frog.targets.filter(e => !e.dead).map(e => e.id)}};
      return snapshot;
    }
  };
}
