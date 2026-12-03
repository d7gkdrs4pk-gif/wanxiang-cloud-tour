// A shooter drops its ammunition where it fell. Carry one burst and choose
// when to spend it. A charged player leaves further bottles for later.
import { WizardBattle } from './simulation.js?v=w13';

const life = 18;
const radius = 2.8;
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

export function withCounterFlasks(Base) {
  return class extends Base {
    constructor(...args) {
      super(...args);
      this.flask = {charged:false, drops:[], picked:0, used:0, cleared:0, lastBurst:null};
    }

    _damageEnemy(enemy,...args) {
      const hit = super._damageEnemy(enemy,...args);
      if (hit.killed && enemy.rangedCaster && this.phase === 'play') {
        const drops = this.flask.drops;
        const site = this._legalPoint(enemy.x,enemy.y,this.player.r);
        if (drops.length >= 2) drops.shift();
        drops.push({id:enemy.id,...site,expires:this.time+life});
        if (!this.flask.picked) this._event('flaskDrop',site,.8);
      }
      return hit;
    }

    _tick(dt,input) {
      super._tick(dt,input);
      if (this.phase !== 'play') return;
      const flask = this.flask;
      for (let i=flask.drops.length-1; i>=0; i--) {
        const drop = flask.drops[i];
        if (this.time >= drop.expires) flask.drops.splice(i,1);
        else if (!flask.charged && distance(this.player,drop) < 1.0) {
          flask.drops.splice(i,1);
          flask.charged = true;
          flask.picked++;
          this._event('flaskCaught',{x:drop.x,y:drop.y},.7);
        }
      }
    }

    releaseFlask() {
      if (this.phase !== 'play' || !this.flask.charged) return false;
      const p = this.player, flask = this.flask;
      flask.charged = false;
      flask.used++;
      flask.lastBurst = {x:p.x,y:p.y,at:this.time,radius};
      for (let i=this.rangedShots.length-1; i>=0; i--) {
        const shot=this.rangedShots[i];
        if (shot.phase==='flight' && distance(p,shot)<=radius+shot.radius) {
          this.rangedShots.splice(i,1);
          flask.cleared++;
        }
      }
      const id=++this._id;
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.elite || enemy.combatRank || enemy.chapterRole || enemy.spawnT>0) continue;
        const d=distance(p,enemy);
        if (d>radius+enemy.r) continue;
        const hit=this._damageEnemy(enemy,2.4,'counter-flask',id,p);
        if (hit.killed) continue;
        if (enemy.rangedAiming) {
          // The barrel is displaced. Its anchored warning is no longer valid.
          const index=this.rangedShots.findIndex(s=>s.phase==='aim' && s.ownerId===enemy.id);
          if (index >= 0) this.rangedShots.splice(index,1);
          enemy.rangedAiming=false;
          enemy.rangedReady=this.time+1.1;
          this.stats.casterInterrupts++;
        }
        const dx=d ? (enemy.x-p.x)/d : p.dirX, dy=d ? (enemy.y-p.y)/d : p.dirY;
        // Short legal steps keep knockback on the near side of a wall.
        for (let j=0;j<6;j++) WizardBattle.prototype._move.call(this,enemy,dx*.19,dy*.19);
      }
      this._event('flaskBurst',{x:p.x,y:p.y,radius},.45);
      return true;
    }

    snapshot() {
      const s=super.snapshot();
      const flask=this.flask;
      s.flask={...flask,drops:flask.drops.map(d=>({...d})),lastBurst:flask.lastBurst && {...flask.lastBurst}};
      return s;
    }
  };
}
