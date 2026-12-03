import assert from 'node:assert/strict';
import test from 'node:test';
import {withRangedPressure} from '../atelier/ranged-pressure.js';
import {withWardHunt} from '../atelier/ward-hunt.js';
import {withClockworkLure} from '../atelier/clockwork-lure.js';
import {WindChapterBattle} from '../atelier/wind-battle.js';
import {MirrorChapterBattle} from '../atelier/mirror-chapter.js';

const Garden=withRangedPressure(withWardHunt(withClockworkLure(WindChapterBattle)));
const Tower=withRangedPressure(withWardHunt(MirrorChapterBattle));
const step=1/60;

// Keep the authored map, player, collision, shield and projectile tick. These
// isolated shots do not depend on which of sixty moving bodies the ice sword hits.
function chamber(chapter=1,obstacles=[]) {
  const Battle=chapter===3 ? Tower : Garden;
  const b=new Battle({chapter,obstacles,seed:191});
  b.enemies=b.enemies.filter(e=>e.wardId);
  b._autoCooldown=Infinity;
  b._spawnClock=Infinity;
  b.packClock.nextAt=Infinity;
  b.nextRayAt=Infinity;
  b.time=12;
  return b;
}
function addShooter(b,x=-4,y=b.player.y) {
  const e=b._spawnMob({x,y},'mote');
  assert.ok(e);
  e.packMember=true;
  b.rangedClock.recruitAt=b.time;
  b.step(step);
  return e;
}
function until(b,check,seconds=6,input={}) {
  for(let t=0;t<seconds && !check();t+=step) b.step(step,input);
  return check();
}
function tickFor(b,time,input={}) {
  for(let i=0;i<Math.ceil(time/step);i++) b.step(step,input);
}

test('mobile sidestep clears a fixed guide; staying on it takes exactly one physical hit',()=>{
  for(const move of [false,true]) {
    const b=chamber(), e=addShooter(b);
    assert.ok(e.rangedCaster);
    assert.ok(until(b,()=>b.rangedShots[0]?.phase==='aim'));
    const shot={...b.rangedShots[0]}, hp=b.player.hp;
    assert.equal(shot.duration,1);
    const input=move ? {y:1} : {};
    assert.ok(until(b,()=>b.rangedShots[0]?.phase==='flight',1.25,input));
    assert.equal(b.player.hp,hp,'the warning itself cannot deal damage');
    assert.equal(b.rangedShots[0].toX,shot.toX);
    assert.equal(b.rangedShots[0].toY,shot.toY);
    tickFor(b,1.5,input);
    assert.equal(b.player.hp,hp-(move?0:6));
    assert.equal(b.stats.casterHits,Number(!move));
    assert.equal(b.stats.casterShots,1);
  }
});

test('freezing or killing the source during the tell interrupts; a released projectile remains physical',()=>{
  for(const reaction of ['freeze','kill','kill-after-release','lure']) {
    const b=chamber(), e=addShooter(b,3.4);
    assert.ok(until(b,()=>b.rangedShots[0]?.phase==='aim'));
    const fired=reaction==='kill-after-release';
    if(fired) assert.ok(until(b,()=>b.rangedShots[0]?.phase==='flight'));
    const hp=b.player.hp;
    if(reaction==='freeze') e.frozenT=2.8;
    else if(reaction==='lure') assert.ok(b.deployLure());
    else b._damageEnemy(e,99,'ice',0,b.player);
    b.step(step);
    assert.equal(b.rangedShots.length,Number(fired),reaction);
    tickFor(b,1.7);
    assert.equal(b.player.hp,hp-(fired?6:0),reaction);
    assert.equal(b.stats.casterInterrupts,Number(!fired),reaction);
  }
});

test('solid cover blocks shots before they start and the warning ends at the first solid beyond the player',()=>{
  const covered=chamber(1,[{x:-2,y:2.3,r:1}]);
  const e=addShooter(covered);
  e.speed=0;
  tickFor(covered,1.8);
  assert.equal(covered.rangedShots.length,0);
  const b=chamber(1,[{x:1.2,y:2.3,r:.45}]);
  addShooter(b);
  assert.ok(until(b,()=>b.rangedShots[0]?.phase==='aim'));
  const shot=b.rangedShots[0];
  assert.ok(Math.abs(shot.toX-(1.2-.45-shot.radius))<.002);
  const snapshot=b.snapshot();
  snapshot.rangedShots[0].x=200;
  assert.notEqual(shot.x,200);
});

test('ranged back ranks have chapter-specific population limits, stagger and restart cleanly',()=>{
  for(const [chapter,name,cap] of [[1,'绒灯孢手',1],[2,'棱镜弩蛾',2],[3,'发条针手',2]]) {
    const b=chamber(chapter);
    b.chimeIndex=2;
    b.nextRayAt=Infinity;
    for(const [x,y] of [[-4,1.8],[3.5,2.1],[3.5,3.3],[-3.3,.1]]) addShooter(b,x,y);
    const casters=b.enemies.filter(e=>e.rangedCaster);
    assert.equal(casters.length,cap);
    assert.ok(casters.every(e=>e.combatName===name));
    let peak=0;
    const times=[];
    let last=0;
    for(let i=0;i<480;i++) {
      b.step(step);
      peak=Math.max(peak,b.rangedShots.length);
      if(b.stats.casterShots>last) {times.push(b.time); last=b.stats.casterShots;}
    }
    assert.ok(peak>0 && peak<=cap);
    assert.ok(times.length>=cap);
    assert.ok(times.slice(1).every((t,i)=>t-times[i]>=1.35));
    assert.equal(b.restart().rangedShots.length,0);
    assert.equal(b.stats.casterRecruits,0);
  }
});

test('corridor shooters can intercept a straight runner; reversing after the guide appears evades it',()=>{
  for(const turn of [false,true]) {
    const b=chamber(2);
    addShooter(b);
    const hp=b.player.hp, forward={y:1};
    assert.ok(until(b,()=>b.rangedShots[0]?.phase==='aim',2,forward));
    const warning=b.rangedShots[0];
    assert.ok(warning.dy>.5, 'the heading is ahead of a moving target');
    tickFor(b,2.3,turn?{y:-1}:forward);
    assert.equal(b.player.hp,hp-(turn?0:7));
  }
});
