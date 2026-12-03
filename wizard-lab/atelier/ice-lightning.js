import { clearSpellPath } from './corridor-optics.js?v=w11';

export const frostNames = Object.freeze({'ice>lightning': '伏雷冰壳', 'lightning>ice': '霜锁雷链'});

export const frostRules = Object.freeze({
  shellRadius: 1.15, burstRadius: 2.05, burstDamage: 2.6, maxBurstTargets: 8,
  lockRadius: .82, lockTime: 1.8, shellLife: 4, armDelay: .28,
  maxShells: 4, maxLocks: 6, shellRecharge: 3.8,
});
const {shellRadius, burstRadius, burstDamage, lockRadius, lockTime} = frostRules;

export function frostOrder(nodes) {
  if (!nodes || nodes.length < 2) return null;
  const elements = nodes.filter(id => id !== 'mirror');
  if (elements.length !== 2) return null;
  if (elements[0] === 'ice' && elements[1] === 'lightning') return 'ice>lightning';
  if (elements[0] === 'lightning' && elements[1] === 'ice') return 'lightning>ice';
  return null;
}

function distanceSq(a, b) {
  const x = a.x - b.x, y = a.y - b.y;
  return x * x + y * y;
}

function within(point, enemy, radius) {
  return distanceSq(point, enemy) <= (radius + enemy.r) ** 2;
}

export function withFrostCircuit(Base) {
  return class extends Base {
    constructor(options = {}) {
      super(options);
      this.frostShells = [];
      this.shellReadyAt = [0, 0, 0]; // the wizard and the two echo positions recharge independently
      this.frostLocks = [];
      this.frostTotals = {shellsPlanted:0, shellBursts:0, shellHits:0, bestShellHits:0,
        frostLocks:0, blockedEnemies:0, bestBlocked:0};
    }

    _payload(spell = this.spell, castId = null) {
      const payload = super._payload(spell, castId);
      const order = frostOrder(payload.chain);
      if (order) payload.frostOrder = order;
      return payload;
    }

    _resolveHit(target, source, sourceId, origin, payload, damage, extra, allowChain, allowFire) {
      if (source !== 'sword' || payload.frostOrder !== 'ice>lightning')
        return super._resolveHit(target, source, sourceId, origin, payload, damage, extra, allowChain, allowFire);
      const hp = target?.hp;
      super._resolveHit(target, source, sourceId, origin, payload, damage, extra, false, allowFire);
      if (!target || target.hp >= hp || this.phase !== 'play' || payload.shellPlaced) return;
      // The two physical blades share one shell. Delayed mirror releases have their own cast ID.
      payload.shellPlaced = true;
      for (const blade of this.projectiles) if (blade.castId === payload.castId) blade.shellPlaced = true;
      const slot = payload.mirrorEchoId === undefined ? 0 : 1 + payload.echoIndex;
      if (this.time < this.shellReadyAt[slot]) return;
      this.shellReadyAt[slot] = this.time + frostRules.shellRecharge;
      const shell = {id:++this._id, hostId:target.id, x:target.x, y:target.y, r:shellRadius, burstRadius,
        castId:payload.castId, plantedAt:this.time, armedAt:this.time+frostRules.armDelay, expiresAt:this.time+frostRules.shellLife,
        payload:this._payloadFrom(payload), excluded:new Set()};
      for (const enemy of this.enemies)
        if (!enemy.dead && within(shell, enemy, shell.r)) shell.excluded.add(enemy.id);
      if (this.frostShells.length >= frostRules.maxShells) this.frostShells.shift();
      this.frostShells.push(shell);
      this.frostTotals.shellsPlanted++;
      this._event('frostShellPlant', {...shell.payload, shellId:shell.id, hostId:shell.hostId,
        x:shell.x, y:shell.y, r:shell.r, expiresAt:shell.expiresAt}, .4);
    }

    _freeze(target, payload) {
      if (payload.frostOrder !== 'lightning>ice' || !(payload.visited instanceof Set)) return super._freeze(target, payload);
      // A moving or dying next target can shorten the arc. Keep the last actual contact
      // so only the true terminal hit (including a lethal hit) plants the barricade.
      payload.lockEnd = {enemy:target, x:target.x, y:target.y, dx:target.x-payload.fromX, dy:target.y-payload.fromY};
    }

    _chainHit(chain) {
      super._chainHit(chain);
      if (!chain.done || !chain.lockEnd || this.phase !== 'play' || chain.configVersion !== this.configVersion) return;
      const {enemy, x, y, dx, dy} = chain.lockEnd;
      chain.lockEnd = null;
      super._freeze(enemy, chain);
      if (!enemy.dead && !enemy.elite && !enemy.combatRank && !enemy.chapterRole)
        enemy.frozenT = Math.max(enemy.frozenT, lockTime);
      const length = Math.hypot(dx, dy) || 1;
      const lock = {id:++this._id, x, y, dx:dx/length, dy:dy/length, r:lockRadius,
        castId:chain.castId, plantedAt:this.time, expiresAt:this.time+lockTime, blocked:new Set()};
      if (this.frostLocks.length >= frostRules.maxLocks) this.frostLocks.shift();
      this.frostLocks.push(lock);
      this.frostTotals.frostLocks++;
      this._event('frostLock', {...this._payloadFrom(chain), lockId:lock.id, enemyId:enemy.id,
        x, y, r:lock.r, dx:lock.dx, dy:lock.dy, expiresAt:lock.expiresAt}, .4);
    }

    _move(entity, dx, dy) {
      if (this.frostLocks?.length && entity !== this.player && !entity.elite && !entity.combatRank && !entity.chapterRole) {
        for (const lock of this.frostLocks) {
          const ox = entity.x-lock.x, oy = entity.y-lock.y;
          const xx = ox*ox+oy*oy, projection = dx*ox+dy*oy;
          if (projection >= 0 || xx < 1e-9 || (ox+dx)**2+(oy+dy)**2 >= (lock.r+entity.r)**2) continue;
          // Remove only inward motion. The same monster can slide past the flanks or escape.
          dx -= ox * projection / xx;
          dy -= oy * projection / xx;
          if (!lock.blocked.has(entity.id)) {
            lock.blocked.add(entity.id);
            this.frostTotals.blockedEnemies++;
            this.frostTotals.bestBlocked = Math.max(this.frostTotals.bestBlocked, lock.blocked.size);
            this._event('frostBlock', {x:entity.x, y:entity.y, lockId:lock.id, enemyId:entity.id,
              castId:lock.castId}, .2);
          }
        }
      }
      return super._move(entity, dx, dy);
    }

    _updateEnemies(dt) {
      if (this.frostLocks.length) this.frostLocks = this.frostLocks.filter(lock => lock.expiresAt > this.time);
      super._updateEnemies(dt);
      for (let i = this.frostShells.length-1; i >= 0 && this.phase === 'play'; i--) {
        const shell = this.frostShells[i];
        if (this.time >= shell.expiresAt) {this.frostShells.splice(i,1);continue;}
        let trigger = null;
        for (const enemy of this.enemies) {
          if (enemy.dead || enemy.id === shell.hostId) continue;
          if (!within(shell,enemy,shell.r)) {shell.excluded.delete(enemy.id);continue;}
          if (trigger || this.time < shell.armedAt || shell.excluded.has(enemy.id)) continue;
          if (clearSpellPath(this.obstacles,shell,enemy)) trigger = enemy;
        }
        if (trigger) {
          this.frostShells.splice(i,1);
          this._dischargeShell(shell,trigger);
        }
      }
    }

    _dischargeShell(shell, trigger) {
      const nearby = this._spellBodies().filter(e => !e.dead && within(shell,e,shell.burstRadius) &&
        clearSpellPath(this.obstacles,shell,e));
      nearby.sort((a,b) => Number(b === trigger)-Number(a === trigger) ||
        distanceSq(a,shell)-distanceSq(b,shell) || a.id-b.id);
      const targets = [];
      for (const enemy of nearby.slice(0,frostRules.maxBurstTargets)) {
        const hit = this._damageEnemy(enemy,burstDamage,'lightning',shell.id,shell,null,shell.payload);
        if (hit.damage > 0) targets.push({enemyId:enemy.id, x:enemy.x, y:enemy.y, damage:hit.damage});
        if (this.phase !== 'play') break;
      }
      if (!targets.length) return;
      this.frostTotals.shellBursts++;
      this.frostTotals.shellHits += targets.length;
      this.frostTotals.bestShellHits = Math.max(this.frostTotals.bestShellHits,targets.length);
      this._event('frostShellBurst',{...shell.payload, x:shell.x, y:shell.y, shellId:shell.id,
        r:shell.burstRadius, triggerId:trigger.id, targets, hitIds:targets.map(target => target.enemyId)},.52);
    }

    setSpellChain(nodes) {
      const accepted = super.setSpellChain(nodes);
      if (accepted && this.frostShells) {
        this.frostShells.length = 0;
        this.frostLocks.length = 0;
      }
      return accepted;
    }

    _finish(phase) {
      super._finish(phase);
      this.frostShells.length = 0;
      this.frostLocks.length = 0;
    }

    snapshot() {
      const state = super.snapshot();
      state.frostCircuit = {
        shells:this.frostShells.map(({excluded,payload,...shell})=>shell),
        locks:this.frostLocks.map(({blocked,...lock})=>lock),
        shellReadyAt:this.shellReadyAt[0], totals:{...this.frostTotals},
      };
      return state;
    }
  };
}
