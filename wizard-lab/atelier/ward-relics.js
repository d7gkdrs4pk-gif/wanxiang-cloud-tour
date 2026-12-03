import { WizardBattle } from './simulation.js?v=w13';

const COFFER = 'field-coffer';
const BELL = 'escape-bell';
const SHOES = 'fuse-shoes';
const chargeGoal = 16;
const trailLife = 2.35;
const trailSpacing = .38;
const trailRadius = .29;
const trailDamage = .95;
const trailCooldown = .68;

const choices = [
  {id:BELL, title:'逃生铃', tag:'近身防护', description:'抵消一次伤害，震退身边的小怪。走满 16 米后，铃盾重新亮起。'},
  {id:SHOES, title:'引线鞋', tag:'移动布陷', description:'脚后留下短暂带电的引线。追兵踩上线会持续受伤，停步后引线逐渐熄灭。'},
];

const lootSites = {
  1:[{id:COFFER, name:'萤藤遗物匣', x:3.8, y:-1.2}],
  2:[
    {id:'prism', name:'沉晶池', x:8.8, y:-3.6, reward:'生命上限 +4，回复至多 8'},
    {id:'wheel', name:'旧水轮', x:-10.5, y:13, reward:'补给一枚发条蛙'},
    {id:COFFER, name:'潮钟遗物匣', x:9.8, y:-13.8},
  ],
  3:[{id:COFFER, name:'星轮遗物匣', x:-5.7, y:-7.6}],
};

export function createWardChests(battle) {
  return lootSites[battle.chapter].map(site => ({
    reward:'自选逃生铃或引线鞋', ...site, ...battle._legalPoint(site.x,site.y,battle.player.r),
    collected:false, collectedAt:null,
  }));
}

export function openWardChest(battle, site) {
  if (!site || site.collected || battle.phase !== 'play') return false;
  if (site.id === COFFER) {
    if (battle.fieldRelic.id || battle.fieldRelic.cofferName) return false;
    battle.fieldRelic.cofferName = site.name;
    battle.progress.choices = choices.map(choice => ({...choice, key:choice.id, kind:'fieldRelic'}));
    battle.phase = 'upgrade';
    battle.player.moving = false;
    battle._refreshCombo();
  } else if (site.id === 'prism') {
    battle.player.maxHp += 4;
    battle.player.hp = Math.min(battle.player.maxHp,battle.player.hp + 8);
  } else if (site.id === 'wheel' && battle.clockworkLure) {
    battle.clockworkLure.enabled = true;
    battle.clockworkLure.charges++;
  } else {
    return false;
  }
  return true;
}

function onWire(enemy, wire) {
  const dx = wire.x2-wire.x, dy = wire.y2-wire.y;
  const t = Math.max(0, Math.min(1, ((enemy.x-wire.x)*dx + (enemy.y-wire.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(enemy.x-wire.x-t*dx,enemy.y-wire.y-t*dy) <= enemy.r+trailRadius;
}

export function withWardRelics(Base) {
  return class extends Base {
    constructor(...args) {
      super(...args);
      this.fieldRelic = {id:null, title:null, cofferName:null, charged:false, chargeDistance:0, chargeGoal,
        blocks:0, trailHits:0, trailDamage:0, segments:[]};
      this.wireAnchor = null;
      this.wireCheckAt = 0;
    }

    chooseUpgrade(id) {
      if (this.phase !== 'upgrade' || this.progress.choices[0]?.kind !== 'fieldRelic') return super.chooseUpgrade(id);
      const pick = this.progress.choices.find(choice => choice.id === id);
      if (!pick || this.fieldRelic.id) return false;
      const relic = this.fieldRelic;
      Object.assign(relic,{id:pick.id,title:pick.title,charged:pick.id === BELL,
        chargeDistance:pick.id === BELL ? chargeGoal : 0});
      const chest = this.exploration.shards.find(site => site.id === COFFER);
      chest.reward = '已带上' + pick.title;
      this.wireAnchor = {x:this.player.x,y:this.player.y};
      this.progress.choices = [];
      this.phase = 'play';
      this._event('fieldRelicChosen',{relic:pick.id,title:pick.title,x:this.player.x,y:this.player.y});
      this._refreshCombo();
      this._checkLevel();
      return true;
    }

    _hurtPlayer(amount, origin, source, sourceId) {
      const relic = this.fieldRelic;
      // A charged tower pendulum gets first use. A charging ram has no contact hit.
      if (!relic?.charged || this.shield || this.phase !== 'play' || amount <= 0 || this.player.invulnT > 1e-9 ||
        (source === 'contact' && this.charge?.enemyId === sourceId)) return super._hurtPlayer(amount,origin,source,sourceId);
      relic.charged = false;
      relic.chargeDistance = 0;
      relic.blocks++;
      this.player.invulnT = this.rules.player.iframe;
      const {x,y} = this.player;
      let repelled = 0;
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.elite || enemy.combatRank === 'elite') continue;
        const dx = enemy.x-x, dy = enemy.y-y, dist = Math.hypot(dx,dy);
        if (dist > 2.2+enemy.r) continue;
        const length = Math.max(dist,.001);
        // A shockwave moves the physical body, including an archer holding a firing position.
        if (WizardBattle.prototype._move.call(this,enemy,dist ? 1.35*dx/length : 1.35,1.35*dy/length) > .02) repelled++;
      }
      this._event('fieldBellBlock',{x,y,absorbed:amount,source,sourceId,repelled},.65);
      return true;
    }

    _advanceWire() {
      const relic = this.fieldRelic, now = this.time;
      const wires = relic.segments, p = this.player;
      while (wires.length && wires[0].expiresAt <= now) wires.shift();
      if (Math.hypot(p.x-this.wireAnchor.x,p.y-this.wireAnchor.y) >= trailSpacing) {
        wires.push({id:++this._id, ...this.wireAnchor,x2:p.x,y2:p.y,expiresAt:now+trailLife});
        this.wireAnchor = {x:p.x,y:p.y};
      }
      if (now < this.wireCheckAt || !wires.length) return;
      this.wireCheckAt = now + .10;
      for (const enemy of this.enemies) {
        if (this.phase !== 'play') break;
        if (enemy.dead || (enemy.wireImmuneUntil ?? 0) > now || enemy.spawnT > 0) continue;
        const wire = wires.find(segment => onWire(enemy,segment));
        if (!wire) continue;
        const hit = this._damageEnemy(enemy,trailDamage,'fuse-wire',wire.id,wire,'fieldWireHit');
        if (hit.damage > 0) {
          enemy.wireImmuneUntil = now + trailCooldown;
          relic.trailHits++;
          relic.trailDamage = Math.round((relic.trailDamage+hit.damage)*1000)/1000;
        }
      }
    }

    _tick(dt,input) {
      const active = this.phase === 'play', x = this.player.x, y = this.player.y;
      super._tick(dt,input);
      if (!active || this.phase !== 'play' || !this.fieldRelic?.id) return;
      const relic = this.fieldRelic;
      if (relic.id === SHOES) {
        this._advanceWire();
      } else if (!relic.charged) {
        relic.chargeDistance = Math.min(chargeGoal,relic.chargeDistance+Math.hypot(this.player.x-x,this.player.y-y));
        if (relic.chargeDistance >= chargeGoal) {
          relic.charged = true;
          this._event('fieldBellReady',{x:this.player.x,y:this.player.y});
        }
      }
    }

    snapshot() {
      const snap = super.snapshot(), relic = this.fieldRelic;
      if (relic) snap.fieldRelic = {...relic,segments:relic.segments.map(segment => ({...segment}))};
      return snap;
    }
  };
}
