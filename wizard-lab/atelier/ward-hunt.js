import { forecastFoot } from './encounter-aim.js?v=w17';
import { guardianClearance, WardNavigation } from './ward-navigation.js?v=w16';
import { WizardBattle } from './simulation.js?v=w13';
import { createWardChests, openWardChest, withWardRelics } from './ward-relics.js?v=w15';

const chapters = {
  1: { kind:'garden', altar:'花冠祭台', boss:'花园守卫', wards:[
    ['horn','角冠结界', 12.4,14.3, [['角冠菇卫','rush',22]]],
    ['spore','孢灯结界', -13,9.3, [['晶冠菇卫','pulse',26,0]]],
    ['briar','绯棘结界', -12.2,-14.4, [['绯棘卫','rush',25]]],
    ['pollen','花粉结界', 13.8,-9.8, [['金伞卫','pulse',26]]],
  ]},
  2: { kind:'corridor', altar:'潮镜祭台', boss:'镜翅蛾后', wards:[
    ['sluice','东闸结界', 13.2,12.8, [['唤潮铜铃','summon',31,0]]],
    ['foundry','西炉结界', -13,10.4, [['棱角晶羊','rush',35,1]]],
    ['belfry','北钟结界', 12,-10.9, [['巡桥槌卫','pulse',28],['铜铃侍','summon',20]]],
    ['glass','碎镜结界', -12.8,-16.4, [['棱镜角卫','rush',38]]],
  ]},
  3: { kind:'tower', altar:'定音钟座', boss:'失拍钟王', wards:[
    ['clapper','钟舌结界', 10.9,16.9, [['晨钟守卫','chime',38]]],
    ['balance','天平结界', -13.4,9.8, [['双面司钟','chime',48,0],['报时矛卫','rush',28]]],
    ['dial','时盘结界', -14.1,-14.9, [['铜槌重卫','pulse',45]]],
    ['gear','分针结界', 11.8,-10.6, [['逆拍钟侍','chime',36],['长针角卫','rush',31]]],
  ]},
};
const engageRadius = 5.8;
const retreatRadius = 7.0;
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
function withinArc(origin, player, angle, halfAngle) {
  const bearing = Math.atan2(player.y-origin.y,player.x-origin.x);
  return Math.cos(bearing-angle) >= Math.cos(halfAngle);
}

function createSeals(battle, layout) {
  return layout.wards.map(([id,name,x,y,guards]) => {
    const baseRadius=battle.chapter===2?.88:.80;
    const pos=battle._legalPoint(x,y,baseRadius);
    battle.obstacles.push({id:'ward-'+id,...pos,r:baseRadius});
    const guardians = guards.map(([guardName,move,hp,study],index) => {
      // Stand beside the plinth on the camera-facing side. The lone sentry
      // takes the inside lane, while a pair occupies two separate flanks.
      const side=guards.length===1 ? -Math.sign(pos.x) : index===0 ? -1 : 1;
      const start=battle._legalPoint(pos.x+side*1.90,pos.y+.95,guardianClearance);
      // Reserve all ward bodies while the map is empty. Normal spawners then see
      // their real cost against the shared actor cap, even during dense waves.
      const guard = WizardBattle.prototype._spawnMob.call(battle,start,move === 'rush' ? 'mote' : 'sprout');
      Object.assign(guard, {wardId:id,wardMove:move,wardX:start.x,wardY:start.y,wardMode:'idle',wardActive:false,wardTell:null,
        study, combatRank:'elite', combatName:guardName, chapterRole:guardName === '双面司钟' ? 'bell-keeper' : 'ward-'+move,
        hp,maxHp:hp, r:.35, speed:move === 'rush' ? 1.28 : 1.04, damage:3 + battle.chapter,
        wardReady:0, solo:guards.length===1, rallied:false, bellReply:false});
      return guard;
    });
    return {id,name,...pos,baseRadius,guardians,engaged:false,destroyed:false,destroyedAt:null,lastHitAt:null,nextTellAt:0};
  });
}

function sealView(seal) {
  const guardians = seal.guardians.map(g => ({id:g.id,name:g.combatName,hp:g.hp,maxHp:g.maxHp,dead:g.dead}));
  return {id:seal.id,name:seal.name,x:seal.x,y:seal.y,baseRadius:seal.baseRadius,destroyed:seal.destroyed,destroyedAt:seal.destroyedAt,
    lastHitAt:seal.lastHitAt,engaged:seal.engaged,guardians,guardNames:guardians.map(g=>g.name),
    guardsLeft:guardians.filter(g=>!g.dead).length,guardTotal:guardians.length,
    hp:guardians.reduce((total,g)=>total+g.hp,0),maxHp:guardians.reduce((total,g)=>total+g.maxHp,0)};
}

function startTell(battle, guard) {
  const move = guard.wardMove, p = battle.player, dist = distance(p,guard);
  if (dist > 6.15) return;
  if (move === 'chime') {
    const mark=forecastFoot(battle,.7);
    const dx=mark.x-guard.x, dy=mark.y-guard.y, length=Math.hypot(dx,dy);
    // The bell stays on the guard in melee. At range, throw it into the
    // approach lane; the ground ring marks its new center for a full beat.
    const shift=Math.min(1.85,Math.max(0,dist-1.6)*.55)/Math.max(.01,length);
    const center=battle._legalPoint(guard.x+dx*shift,guard.y+dy*shift,.12);
    battle._scheduleChime(guard.id,center,4.85,8);
    guard.wardReady = battle.time + 5.15;
    const ring=battle.rings.at(-1);
    return ring.strikeAt+(ring.maxRadius-ring.minRadius)/ring.speed;
  }
  let toX = guard.x, toY = guard.y;
  const duration = move === 'rush' ? .95 : move === 'pulse' ? 1.05 : 1.15;
  if (move === 'rush') {
    if (dist < .1) return;
    const mark=forecastFoot(battle,.90);
    const dx=mark.x-guard.x,dy=mark.y-guard.y,aimDistance=Math.hypot(dx,dy);
    if(aimDistance<.1)return;
    const ux=dx/aimDistance,uy=dy/aimDistance;
    if(!battle.wardPaths.get(guard.wardId).canTravel(guard,p))return;
    for(let step=.12;step <= Math.min(6.1,aimDistance+.65);step+=.12) {
      const x = guard.x + ux*step, y = guard.y + uy*step;
      if (!battle.terrainLegal(x,y,guardianClearance)) break;
      toX=x;toY=y;
    }
    if (Math.hypot(toX-guard.x,toY-guard.y)<.45) return;
  }
  if(move==='pulse' && dist>2.55) {
    setEruption(battle,guard,'seed-burst',1.24,1.07);
    return battle.time+1.07;
  }
  if(move==='summon' && guard.bellReply) {
    setEruption(battle,guard,'bell-reply',1.32,1.06);
    return battle.time+1.06;
  }
  guard.wardTell = {phase:'warning',fromX:guard.x,fromY:guard.y,toX,toY,
    radius:move === 'rush' ? .48 : move === 'pulse' ? 2.08 : .9, duration,remaining:duration,hit:false};
  if (guard.combatName === '金伞卫') {
    // Lock a gap just off the current bearing; either a short sidestep or
    // leaving the disk clears the pollen, even after the petals are released.
    guard.wardTell.gapAngle = Math.atan2(p.y-guard.y,p.x-guard.x) + .72;
    guard.wardTell.gapHalfAngle = .53;
  }
  battle._event('wardWarn',{enemyId:guard.id,wardId:guard.wardId,move,x:guard.x,y:guard.y},duration);
  return battle.time+duration+(move==='rush' ? Math.max(.22,distance(guard,{x:toX,y:toY})/7.2) : .32);
}

function setEruption(battle, enemy, pattern, radius, duration) {
  const mark=forecastFoot(battle,duration*.85);
  enemy.wardTell={pattern,phase:'warning',fromX:mark.x,fromY:mark.y,toX:mark.x,toY:mark.y,
    radius,duration,remaining:duration,hit:false};
  battle._event('wardWarn',{enemyId:enemy.id,wardId:enemy.wardId,move:enemy.wardMove,
    pattern,x:mark.x,y:mark.y},duration);
}

function advanceTell(battle,guard,dt) {
  const tell=guard.wardTell, move=guard.wardMove;
  tell.remaining=Math.max(0,tell.remaining-dt);
  if(tell.phase==='warning') {
    if(tell.remaining>0)return;
    tell.phase='strike';
    tell.duration=tell.remaining=move==='rush' ? Math.max(.22,Math.hypot(tell.toX-tell.fromX,tell.toY-tell.fromY)/7.2) : .32;
    const origin={x:tell.fromX,y:tell.fromY};
    battle._event('wardStrike',{enemyId:guard.id,wardId:guard.wardId,move,pattern:tell.pattern,x:origin.x,y:origin.y},tell.duration);
    if(tell.pattern) {
      if(distance(origin,battle.player)<=tell.radius+battle.player.r) {
        const root=move==='sweep';
        tell.hit=battle._hurtPlayer(root?guard.damage:7+battle.chapter,origin,root?'garden-root-bloom':move==='summon'?'ward-resonance':'ward-seed-burst',guard.id);
      }
      return;
    }
    if(move==='pulse' && distance(guard,battle.player)<=tell.radius+battle.player.r &&
       (tell.gapAngle===undefined || !withinArc(guard,battle.player,tell.gapAngle,tell.gapHalfAngle)))
      battle._hurtPlayer(7+battle.chapter,guard,'ward-pulse',guard.id);
    if(move==='sweep' && distance(guard,battle.player)<=tell.radius+battle.player.r &&
       withinArc(guard,battle.player,tell.angle,tell.halfAngle)) {
      tell.hit=battle._hurtPlayer(guard.damage,guard,'garden-root-sweep',guard.id);
    }
    if(move==='summon')battle._growNeighbors(guard,false);
    return;
  }
  if(move==='rush') {
    const k=1-tell.remaining/tell.duration;
    const dx=tell.fromX+(tell.toX-tell.fromX)*k-guard.x, dy=tell.fromY+(tell.toY-tell.fromY)*k-guard.y;
    // This is the physically travelled dash, sampled in at most 1/60 s steps.
    battle._moveGuardian(guard,dx,dy);
    if(!tell.hit && distance(guard,battle.player)<=tell.radius+battle.player.r)
      tell.hit=battle._hurtPlayer(7+battle.chapter,guard,'ward-rush',guard.id);
  }
  if(tell.remaining===0) {
    guard.wardTell=null;
    if(move==='sweep') {
      guard.wardReady=battle.time+(guard.rootEcho ? .16 : 2.35);
    } else if(move==='summon') {
      // No additional reinforcements on the reply: it strikes a locked spot.
      guard.bellReply=!guard.bellReply;
      guard.wardReady=battle.time+(guard.bellReply ? .7 : 3.52);
    } else {
      const rally=guard.solo && !guard.rallied && guard.hp<=guard.maxHp*.5;
      if(rally)guard.rallied=true;
      guard.wardReady=battle.time+(rally ? .62 : 3.08);
    }
  }
}

function updateRootSweep(battle, boss, dt) {
  if(boss.wardTell) {
    advanceTell(battle,boss,dt);
    return;
  }
  const p=battle.player, radius=2.65;
  if(battle.time<boss.wardReady)return;
  if(boss.rootEcho) {
    boss.rootEcho=false;
    setEruption(battle,boss,'root-echo',1.40,.96);
    return;
  }
  const range=distance(boss,p);
  if(range>7.8)return;
  // Once the crown opens, either the sweep or the bloom leads into a fresh
  // root at the player's next step. The follow-up has its own complete tell.
  boss.rootEcho=boss.hp<=boss.maxHp*2/3;
  if(range>radius+p.r) {
    setEruption(battle,boss,'root-bloom',1.54,1.12);
    return;
  }
  const side=boss.sweepSide;
  const angle=Math.atan2(p.y-boss.y,p.x-boss.x)+side*.26;
  const duration=.98;
  boss.sweepSide=-side;
  boss.wardTell={phase:'warning',fromX:boss.x,fromY:boss.y,toX:boss.x+radius*Math.cos(angle),
    toY:boss.y+radius*Math.sin(angle),angle,halfAngle:1.15,radius,side,duration,remaining:duration,hit:false};
  battle._event('wardWarn',{enemyId:boss.id,move:'sweep',x:boss.x,y:boss.y,side},duration);
}

export function withWardHunt(Base) {
  return class extends withWardRelics(Base) {
    constructor(options={}) {
      super(options);
      this.wardOptions={...options};
      const layout=chapters[this.chapter], seals=createSeals(this,layout), shards=createWardChests(this);
      this.exploration={kind:layout.kind, seals, shards, destroyed:0, required:seals.length,
        collected:0,total:shards.length,pickupRadius:.85,bossName:layout.boss,
        altar:{id:'altar',name:layout.altar,...this._legalPoint(0,-.4,this.player.r),r:1.55},
        summoned:false,summonedAt:null};
      this.wardPaths=new Map(seals.map(seal=>[seal.id,new WardNavigation(this,seal)]));
      this.guardAims=new WeakMap();
      this.championSpawned=true;
      this.regentPressure=true;
      this.rules.elite={...this.rules.elite,at:Infinity,hp:[154,this.rules.elite.hp,226][this.chapter-1]};
      if(this.chapter===2)this.nextRayAt=7;
      this._applyWaveRules();
    }

    // Study champions are now anchored to a particular ward.
    _spawnChief() {}
    _spawnKeeper() {}
    _spawnElite() { return false; } // Only summonBoss can enter the boss encounter.

    _enemyChaseTarget(enemy) {
      if(!enemy.wardId)return super._enemyChaseTarget(enemy);
      const home={x:enemy.wardX,y:enemy.wardY};
      if(enemy.wardMode==='idle' && distance(enemy,home)<.015)return enemy;
      const goal=enemy.wardMode==='pursue'?this.player:home;
      const aim=this.wardPaths.get(enemy.wardId).towards(enemy,goal);
      this.guardAims.set(enemy,aim);
      return aim;
    }

    _moveGuardian(guard,dx,dy) {
      const body={x:guard.x,y:guard.y,r:guardianClearance};
      const moved=WizardBattle.prototype._move.call(this,body,dx,dy);
      guard.x=body.x;guard.y=body.y;
      return moved;
    }

    _move(entity,dx,dy) {
      if(entity.wardTell)return 0;
      if(entity.wardId) {
        const aim=this.guardAims.get(entity);
        // Stop exactly on the final step home or to a navigation corner;
        // the generic chase integrator otherwise overshoots each tick.
        if(aim) {
          const ax=aim.x-entity.x, ay=aim.y-entity.y;
          if(ax*dx+ay*dy>0 && Math.abs(ax*dy-ay*dx)<1e-9 && Math.hypot(ax,ay)<Math.hypot(dx,dy)){
            dx=ax;dy=ay;
          }
        }
        return this._moveGuardian(entity,dx,dy);
      }
      return super._move(entity,dx,dy);
    }

    _targets(origin=this.player,range=this.rules.auto.range) {
      const enemies=super._targets(origin,range);
      if(enemies[0]?.elite)return enemies;
      const live=enemies.filter(e=>!e.wardId||e.wardActive);
      const i=live.findIndex(e=>e.wardActive && distance(origin,e)<=3.8);
      if(i>0)live.unshift(live.splice(i,1)[0]);
      return live;
    }

    _freeze(enemy,payload) {
      if(enemy.wardId && !enemy.wardActive)return;
      super._freeze(enemy,payload);
      if(!enemy.wardId || enemy.frozenT<=.48)return;
      // A lone rank-one ice sword can slow a sentinel, but cannot suppress
      // its visible attack pattern for the entire fight.
      enemy.frozenT=.48;
      const freeze=this.events.at(-1);
      if(freeze?.type==='freeze' && freeze.enemyId===enemy.id)freeze.frozenT=enemy.frozenT;
    }

    _damageEnemy(enemy,...args) {
      if(enemy?.wardId && !enemy.wardActive)return {damage:0,killed:false};
      const hit=super._damageEnemy(enemy,...args);
      if(!enemy?.wardId || hit.damage<=0)return hit;
      const hunt=this.exploration, seal=hunt.seals.find(s=>s.id===enemy.wardId);
      seal.lastHitAt=this.time;
      if(hit.killed) {
        enemy.wardTell=null;
        if(this.rings)this.rings=this.rings.filter(r=>r.ownerId!==enemy.id);
        if(!seal.destroyed && seal.guardians.every(g=>g.dead)) {
          seal.destroyed=true; seal.destroyedAt=this.time; hunt.destroyed++;
          this._applyWaveRules();
          this._event('wardBroken',{wardId:seal.id,name:seal.name,x:seal.x,y:seal.y,destroyed:hunt.destroyed,required:hunt.required},1.5);
        }
      }
      return hit;
    }

    _hurtPlayer(amount,origin,source,sourceId) {
      if(source==='contact' && origin.wardId && (!origin.wardActive || origin.wardTell))return false;
      return super._hurtPlayer(amount,origin,source,sourceId);
    }

    _updateEnemies(dt) {
      const hunt=this.exploration;
      for(const seal of hunt.seals) {
        if(seal.destroyed)continue;
        const playerDistance=distance(this.player,seal);
        if(!seal.engaged && playerDistance<=engageRadius) {
          seal.engaged=true;
          this._event('wardEngaged',{wardId:seal.id,name:seal.name,x:seal.x,y:seal.y},1.2);
          for(const [index,g] of seal.guardians.entries()) {
            g.wardActive=true;g.wardMode='pursue'; g.wardReady=this.time+.55+index*1.2;
            if(g.study!==undefined)this._markChampion(g.study,g);
          }
        }
        if(!seal.engaged)continue;
        for(const g of seal.guardians) {
          if(g.dead)continue;
          if(playerDistance<=engageRadius) {
            if(!g.wardActive)g.wardReady=this.time+.55;
            g.wardActive=true;
            g.wardMode='pursue';
          } else if(playerDistance>=retreatRadius && g.wardMode==='pursue')g.wardMode='return';
          if(g.wardMode==='return' && !g.wardTell && Math.hypot(g.x-g.wardX,g.y-g.wardY)<.015) {
            g.wardMode='idle';
            g.wardActive=false;
          }
          if(g.wardTell)advanceTell(this,g,dt);
          else if(this.time>=g.wardReady && this.time>=seal.nextTellAt && g.frozenT<=0 && g.wardMode==='pursue') {
            const endsAt=startTell(this,g);
            // Partners can approach together. Only one gets to commit the lane
            // or ring at a time, and the next one gives its own full warning.
            if(endsAt && !g.solo)seal.nextTellAt=endsAt+.12;
          }
          if(this.phase!=='play')return;
        }
      }
      if(this.chapter===1 && this.elite.spawned) {
        const boss=this.enemies.find(e=>e.id===this.elite.id && !e.dead);
        if(boss)updateRootSweep(this,boss,dt);
        if(this.phase!=='play')return;
      }
      super._updateEnemies(dt);
    }

    _tick(dt,input) {
      super._tick(dt,input);
      if(this.phase!=='play')return;
      const hunt=this.exploration;
      for(const chest of hunt.shards) {
        if(chest.collected || distance(this.player,chest)>hunt.pickupRadius || !openWardChest(this,chest))continue;
        chest.collected=true; chest.collectedAt=this.time; hunt.collected++;
        this._event('wardTreasure',{shardId:chest.id,name:chest.name,x:chest.x,y:chest.y,reward:chest.reward,collected:hunt.collected,total:hunt.total},1.3);
        break;
      }
    }

    _canSummon() {
      const hunt=this.exploration;
      return this.phase==='play' && !hunt.summoned && hunt.destroyed===hunt.required && distance(this.player,hunt.altar)<=hunt.altar.r;
    }

    summonBoss() {
      return this._canSummon() && this._beginWardBoss();
    }

    _beginWardBoss() {
      if(!super._spawnElite())return false;
      const hunt=this.exploration;
      hunt.summoned=true;hunt.summonedAt=this.time;
      if(this.chapter===1) {
        Object.assign(this.enemies.find(e=>e.id===this.elite.id),{chapterRole:'garden-sovereign',
          wardMove:'sweep',wardReady:this.time+1,wardTell:null,sweepSide:1,attackCooldown:Number.MAX_SAFE_INTEGER});
      }
      this._event('wardSummoned',{name:hunt.bossName,enemyId:this.elite.id,x:hunt.altar.x,y:hunt.altar.y},1.4);
      return true;
    }

    summonGuardian(){return this.summonBoss();}
    summonQueen(){return this.summonBoss();}

    restart(options={}) {
      Object.assign(this,new this.constructor({...this.wardOptions,...options}));
      return this.snapshot();
    }

    snapshot() {
      const snap=super.snapshot(),hunt=this.exploration;
      if(!hunt)return snap;
      snap.chapterInfo.exploration={...hunt,seals:hunt.seals.map(sealView),shards:hunt.shards.map(s=>({...s})),
        altar:{...hunt.altar},nearAltar:distance(this.player,hunt.altar)<=hunt.altar.r,canSummon:this._canSummon()};
      if(this.chapter===1 && !hunt.summoned && this.waveIndex===3)snap.progress.waveLabel='温室怪潮';
      if(this.wardOptions.wardPractice)snap.practice=true;
      return snap;
    }
  };
}
