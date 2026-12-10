// A few of the back rank carry launchers. They occupy ordinary creature slots
// and share the same freeze, lure, damage and reward rules as the rest of a pack.
const chapters = {
  1: {name:'绒灯孢手', first:10, recruit:13, cap:1, hp:6, aim:1.00, speed:5.8, damage:6, cooldown:4.8, lead:.78},
  2: {name:'棱镜弩蛾', first:7, recruit:10, cap:2, hp:7, aim:.88, speed:6.4, damage:7, cooldown:4.4, lead:.96},
  3: {name:'发条针手', first:6, recruit:9, cap:2, hp:8, aim:.80, speed:7.0, damage:8, cooldown:4.0, lead:1},
};
const shotRadius = .11;
const maxSight = 6.15;

// Return the exact first collision along the shot path, including on a grazing
// shot. The visible guide terminates at the very same point as the projectile.
function clearLength(battle, from, dx, dy, range) {
  const {minX,maxX,minY,maxY} = battle.bounds;
  const edgeX = dx >= 0 ? maxX-shotRadius : minX+shotRadius;
  const edgeY = dy >= 0 ? maxY-shotRadius : minY+shotRadius;
  if (dx) range = Math.min(range, (edgeX-from.x)/dx);
  if (dy) range = Math.min(range, (edgeY-from.y)/dy);
  for (const prop of battle.obstacles) {
    const ox = prop.x-from.x, oy = prop.y-from.y, r = prop.r+shotRadius;
    const along = ox*dx + oy*dy, across = ox*dy - oy*dx;
    if (along+r <= 0 || along-r >= range || Math.abs(across) >= r) continue;
    range = Math.min(range, along-Math.sqrt(r*r-across*across));
  }
  return Math.max(0,range);
}

function recruit(battle, rules) {
  let living = 0, candidate, best = -Infinity;
  for (const enemy of battle.enemies) {
    if (enemy.dead) continue;
    if (enemy.rangedCaster) { if (++living >= rules.cap) return false; continue; }
    if (!enemy.packMember || enemy.bossEscort || enemy.combatRank || enemy.chapterRole || enemy.hp < enemy.maxHp) continue;
    const range = Math.hypot(enemy.x-battle.player.x, enemy.y-battle.player.y);
    if (range < 3.2 || range > maxSight+.4 || enemy.frozenT > 0) continue;
    // Prefer a fresh arrival and the rear of its rank, clear of the melee.
    const score = 10*enemy.spawnT + range;
    if (score > best) { best=score; candidate=enemy; }
  }
  if (!candidate) return false;
  armRangedCaster(battle,candidate);
  return true;
}

export function armRangedCaster(battle,enemy) {
  const rules=chapters[battle.chapter];
  Object.assign(enemy,{rangedCaster:true, combatName:rules.name,hp:rules.hp,maxHp:rules.hp,
    rangedReady:battle.time+.42,rangedSightAt:0,rangedBlocked:false,rangedAiming:false});
  battle.stats.casterRecruits++;
  battle._event('casterSpawn',{enemyId:enemy.id,x:enemy.x,y:enemy.y,combatName:rules.name});
}

function warn(battle, enemy, rules, vx, vy) {
  const p = battle.player, tx = p.x-enemy.x, ty = p.y-enemy.y, distance = Math.hypot(tx,ty);
  if (distance < .7 || distance > maxSight || clearLength(battle,enemy,tx/distance,ty/distance,distance) < distance-.01) return false;
  // Later chapters lead a straight runner by windup plus travel time. A turn
  // after the cue still beats the shot because the guide never follows them.
  const wx=tx+vx*rules.aim, wy=ty+vy*rules.aim;
  const closing=rules.speed**2-vx**2-vy**2, dot=wx*vx+wy*vy;
  const travel=closing>0 ? (dot+Math.sqrt(dot*dot+closing*(wx*wx+wy*wy)))/closing : distance/rules.speed;
  const lead = rules.lead*(rules.aim+travel);
  const ax = tx+vx*lead, ay = ty+vy*lead, ahead = Math.hypot(ax,ay);
  if (ahead < .25) return false;
  const dx = ax/ahead, dy = ay/ahead;
  const length = clearLength(battle,enemy,dx,dy,7.35);
  if (length < ahead-.18) return false;
  const shot = { id:++battle._id, ownerId:enemy.id, fromX:enemy.x, fromY:enemy.y, toX:enemy.x+dx*length, toY:enemy.y+dy*length,
    x:enemy.x, y:enemy.y, dx, dy, radius:shotRadius, length, phase:'aim', duration:rules.aim, remaining:rules.aim };
  battle.rangedShots.push(shot);
  enemy.rangedAiming = true;
  battle._event('casterAim',{enemyId:enemy.id,shotId:shot.id,fromX:shot.fromX,fromY:shot.fromY,toX:shot.toX,toY:shot.toY},rules.aim);
  return true;
}

function stepShot(battle, shot, rules, dt) {
  shot.remaining = Math.max(0,shot.remaining-dt);
  if (shot.phase === 'aim') {
    const owner = battle.enemies.find(enemy=>enemy.id===shot.ownerId);
    if (!owner || owner.dead || owner.frozenT>0 || battle.clockworkLure?.active?.targets.includes(owner)) {
      if (owner) { owner.rangedAiming=false; owner.rangedReady=battle.time+1.1; }
      battle.stats.casterInterrupts++;
      return false;
    }
    if (shot.remaining > 1e-7) return true;
    owner.rangedAiming = false;
    owner.rangedReady = battle.time + rules.cooldown;
    shot.phase='flight';
    shot.duration=shot.remaining=shot.length/rules.speed;
    battle.stats.casterShots++;
    battle._event('casterShot',{enemyId:owner.id,shotId:shot.id,x:shot.x,y:shot.y,toX:shot.toX,toY:shot.toY},shot.duration);
    return true;
  }
  const distance = shot.length*(1-shot.remaining/shot.duration);
  const px = battle.player.x-shot.x, py = battle.player.y-shot.y;
  const before = (shot.x-shot.fromX)*shot.dx+(shot.y-shot.fromY)*shot.dy;
  const along = Math.min(distance-before, Math.max(0,px*shot.dx+py*shot.dy));
  if (Math.hypot(px-along*shot.dx,py-along*shot.dy) <= battle.player.r+shot.radius) {
    const previousHp=battle.player.hp;
    battle._hurtPlayer(rules.damage,{x:shot.fromX,y:shot.fromY},'caster-bolt',shot.ownerId);
    if (battle.player.hp<previousHp) battle.stats.casterHits++;
    return false;
  }
  shot.x=shot.fromX+distance*shot.dx; shot.y=shot.fromY+distance*shot.dy;
  return shot.remaining>1e-7;
}

export function withRangedPressure(Base) {
  return class extends Base {
    constructor(options={}) {
      super(options);
      this.rangedShots=[];
      this.rangedClock={recruitAt:chapters[this.chapter].first, aimAt:0, prevX:this.player.x, prevY:this.player.y};
      Object.assign(this.stats,{casterRecruits:0,casterShots:0,casterHits:0,casterInterrupts:0});
    }

    _enemyChaseTarget(enemy) {
      const target=super._enemyChaseTarget(enemy);
      if (!enemy.rangedCaster || target!==this.player) return target;
      if (enemy.rangedAiming) return enemy;
      const dx=target.x-enemy.x, dy=target.y-enemy.y, range=Math.hypot(dx,dy);
      if (range>5.4 || range<.001) return target;
      if (range<2.2) return {x:enemy.x-dx,y:enemy.y-dy};
      if (this.time>=enemy.rangedSightAt) {
        enemy.rangedSightAt=this.time+.22;
        enemy.rangedBlocked=clearLength(this,enemy,dx/range,dy/range,range)<range-.015;
      }
      if (enemy.rangedBlocked) {
        const side=enemy.id%2 ? 1 : -1;
        return {x:enemy.x+dx*.35-dy*side, y:enemy.y+dy*.35+dx*side};
      }
      return enemy;
    }

    _move(entity,dx,dy) {
      if (entity.rangedAiming) return 0;
      return super._move(entity,dx,dy);
    }

    _damageEnemy(enemy,...args) {
      const hit=super._damageEnemy(enemy,...args);
      if (hit.killed && enemy.rangedAiming) {
        this.rangedShots=this.rangedShots.filter(shot=>shot.ownerId!==enemy.id || shot.phase!=='aim');
        enemy.rangedAiming=false;
        this.stats.casterInterrupts++;
      }
      return hit;
    }

    _hurtPlayer(amount,origin,source,sourceId) {
      if (source==='contact' && origin.rangedCaster) return false;
      return super._hurtPlayer(amount,origin,source,sourceId);
    }

    _updateEnemies(dt) {
      const rules=chapters[this.chapter], clock=this.rangedClock;
      if (this.time>=clock.recruitAt && !this.elite.spawned) {
        clock.recruitAt=this.time+(recruit(this,rules) ? rules.recruit : .36);
      }
      super._updateEnemies(dt);
      if (this.phase!=='play') return;
      for (let i=this.rangedShots.length-1;i>=0;i--) {
        if (!stepShot(this,this.rangedShots[i],rules,dt)) this.rangedShots.splice(i,1);
        if (this.phase!=='play') return;
      }
      const speed=this.player.speed;
      const vx=dt ? Math.max(-speed,Math.min(speed,(this.player.x-clock.prevX)/dt)) : 0;
      const vy=dt ? Math.max(-speed,Math.min(speed,(this.player.y-clock.prevY)/dt)) : 0;
      clock.prevX=this.player.x; clock.prevY=this.player.y;
      if (this.time<clock.aimAt) return;
      clock.aimAt=this.time+.16;
      // One distinct cue at a time when a boss or a major floor attack is active.
      if (this.rangedShots.length>=(this.elite.spawned ? 1 : rules.cap) || this.rays?.length || this.rings?.length) return;
      if (this.elite.spawned && this.enemies.some(enemy=>enemy.elite && (enemy.wardTell || enemy.mode==='windup'))) return;
      const frog=this.clockworkLure?.active;
      for (const enemy of this.enemies) {
        if (!enemy.rangedCaster || enemy.dead || enemy.rangedAiming || enemy.spawnT>0 ||
            enemy.frozenT>0 || enemy.rangedReady>this.time || frog?.targets.includes(enemy)) continue;
        if (warn(this,enemy,rules,vx,vy)) { clock.aimAt=this.time+1.36; break; }
      }
    }

    _finish(phase) {
      super._finish(phase);
      this.rangedShots.length=0;
    }

    snapshot() {
      return {...super.snapshot(),rangedShots:this.rangedShots.map(shot=>({...shot}))};
    }
  };
}
